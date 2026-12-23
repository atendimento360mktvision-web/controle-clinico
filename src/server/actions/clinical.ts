"use server";

import { and, eq, inArray } from "drizzle-orm";
import { db, schema, sql } from "@/db";
import { can } from "@/lib/permissions";
import { onlyDigits, parseClinicDateTime, parseMoneyToCents, todayISO, toIsoDate, zonedParts } from "@/lib/format";
import {
  absenceIssues,
  baixaIssues,
  conclusionIssues,
  conclusionWarnings,
  contractDateIssues,
  intervalsOverlap,
  isGenericProcedureName,
  isValidBrPhone,
  patientIssues,
  regionIssues,
  withinWorkingHours,
  type PatientInput,
} from "@/lib/rules";
import { coarseType } from "@/lib/visit-kinds";
import { addMonthsISO, splitInstallments } from "@/lib/installments";
import { writeAudit } from "../audit";
import { guard, patientInClinic, refresh, type ActionResult } from "../guard";

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function patientInput(formData: FormData): PatientInput {
  return {
    fullName: str(formData, "fullName"),
    cpf: str(formData, "cpf"),
    birthDate: toIsoDate(str(formData, "birthDate")),
    phone: str(formData, "phone"),
    email: str(formData, "email"),
    origin: str(formData, "origin"),
    originDetail: str(formData, "originDetail"),
    guardianName: str(formData, "guardianName"),
    guardianPhone: str(formData, "guardianPhone"),
    phoneOwner: str(formData, "phoneOwner") || "paciente",
    lgpdConsent: formData.get("lgpdConsent") === "on",
  };
}

async function assertSlot(input: {
  clinicId: string;
  professionalId: string;
  roomId: string | null;
  start: Date;
  end: Date;
  type: string;
  ignoreId?: string;
  skipAvailability?: boolean;
  allowLong?: boolean;
}) {
  if (input.end <= input.start) return "O horário final precisa ser depois do início.";
  if (input.skipAvailability) return null;
  if (!input.allowLong && input.end.getTime() - input.start.getTime() > 4 * 60 * 60 * 1000) {
    return "Um atendimento não pode passar de 4 horas.";
  }
  const hours = await db
    .select()
    .from(schema.professionalHours)
    .where(eq(schema.professionalHours.professionalId, input.professionalId));
  if (
    input.type !== "encaixe" &&
    input.type !== "compromisso" &&
    !withinWorkingHours(
      hours.map((hour) => ({ weekday: hour.weekday, startMin: hour.startMin, endMin: hour.endMin })),
      input.start,
      input.end,
    )
  ) {
    return "Fora do expediente deste profissional. Use o tipo encaixe apenas quando for intencional.";
  }
  const rows = await db
    .select()
    .from(schema.appointments)
    .where(eq(schema.appointments.clinicId, input.clinicId));
  const active = rows.filter(
    (row) => row.id !== input.ignoreId && !["cancelado", "faltou"].includes(row.status),
  );
  const professionalHit = active.find(
    (row) =>
      row.professionalId === input.professionalId &&
      intervalsOverlap(input.start, input.end, row.startAt, row.endAt),
  );
  if (professionalHit) return "Este profissional já tem atendimento neste horário.";
  if (input.roomId) {
    const roomHit = active.find(
      (row) => row.roomId === input.roomId && intervalsOverlap(input.start, input.end, row.startAt, row.endAt),
    );
    if (roomHit) return "Este consultório já está ocupado neste horário.";
  }
  const blocks = await db.select().from(schema.agendaBlocks).where(eq(schema.agendaBlocks.clinicId, input.clinicId));
  const blockHit = blocks.find(
    (row) =>
      row.id !== input.ignoreId &&
      row.professionalId === input.professionalId &&
      intervalsOverlap(input.start, input.end, row.startAt, row.endAt),
  );
  if (blockHit) return "Este horário está reservado para um compromisso.";
  const day = zonedParts(input.start).isoDate;
  const holidays = await db
    .select()
    .from(schema.clinicLists)
    .where(and(eq(schema.clinicLists.clinicId, input.clinicId), eq(schema.clinicLists.kind, "feriado"), eq(schema.clinicLists.active, true)));
  if (holidays.some((item) => item.detail === day)) return "A clínica está fechada neste feriado.";
  return null;
}

async function nextChartNumber() {
  const rows = await sql`select nextval('patients_chart_seq')::text as n`;
  return String(rows[0].n);
}

function isUniqueViolation(error: unknown) {
  const seen = new Set<unknown>();
  let current: unknown = error;
  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    if ((current as { code?: string }).code === "23505") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/** Grava com o próximo número livre; repete se outro cadastro pegou o mesmo número. */
async function withNextNumber<T>(next: () => Promise<number>, write: (number: number) => Promise<T>) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const number = (await next()) + attempt;
    try {
      return { number, result: await write(number) };
    } catch (error) {
      if (!isUniqueViolation(error) || attempt === 5) throw error;
    }
  }
  throw new Error("Não foi possível reservar o número.");
}

/** Preço do procedimento na tabela do convênio do paciente, se houver. */
async function insurancePriceFor(clinicId: string, insuranceName: string | null | undefined, catalogId: string | null | undefined) {
  if (!catalogId || !insuranceName || insuranceName === "Particular") return null;
  const rows = await db
    .select({ priceCents: schema.insurancePrices.priceCents })
    .from(schema.insurancePrices)
    .innerJoin(schema.clinicLists, eq(schema.clinicLists.id, schema.insurancePrices.insuranceId))
    .where(and(
      eq(schema.insurancePrices.clinicId, clinicId),
      eq(schema.insurancePrices.catalogId, catalogId),
      eq(schema.clinicLists.kind, "convenio"),
      eq(schema.clinicLists.name, insuranceName),
    ))
    .limit(1);
  return rows[0]?.priceCents ?? null;
}

export async function savePatient(formData: FormData): Promise<ActionResult> {
  const access = await guard("pacientes");
  if (!access.ctx) return { ok: false, error: access.error };
  const input = patientInput(formData);
  const curto = formData.get("cadastroCurto") === "1";
  const issues = patientIssues(input).filter((issue) => !curto || !/Origem|origem|consentimento/i.test(issue));
  if (issues.length) return { ok: false, error: issues.join(" ") };
  const id = str(formData, "id");
  const now = new Date();
  const values = {
    fullName: input.fullName,
    cpf: input.cpf.replace(/\D/g, ""),
    birthDate: input.birthDate,
    phone: input.phone.replace(/\D/g, ""),
    phoneOwner: input.phoneOwner || "paciente",
    email: input.email || null,
    sex: str(formData, "sex") || null,
    origin: input.origin,
    originDetail: input.originDetail || null,
    guardianName: input.guardianName || null,
    guardianPhone: input.guardianPhone?.replace(/\D/g, "") || null,
    city: str(formData, "city") || null,
    notes: str(formData, "notes") || null,
    nickname: str(formData, "nickname") || null,
    socialName: str(formData, "socialName") || null,
    lgpdConsent: true,
    updatedAt: now,
    ...(formData.has("insurance") ? { insurance: str(formData, "insurance") || "Particular" } : {}),
  };
  if (id) {
    const current = await patientInClinic(access.ctx.clinic!.id, id);
    if (!current) return { ok: false, error: "Paciente não encontrado nesta clínica." };
    await db.update(schema.patients).set(values).where(eq(schema.patients.id, id));
    await writeAudit({
      organizationId: access.ctx.clinic!.organizationId,
      clinicId: access.ctx.clinic!.id,
      userId: access.ctx.user.id,
      action: "paciente.atualizar",
      entity: "paciente",
      entityId: id,
      summary: `Cadastro de ${values.fullName} atualizado.`,
    });
    refresh();
    return { ok: true, id };
  }
  const created = crypto.randomUUID();
  const chartNumber = await nextChartNumber();
  await db.insert(schema.patients).values({
    id: created,
    clinicId: access.ctx.clinic!.id,
    chartNumber,
    ...values,
    createdAt: now,
  });
  await writeAudit({
    organizationId: access.ctx.clinic!.organizationId,
    clinicId: access.ctx.clinic!.id,
    userId: access.ctx.user.id,
    action: "paciente.criar",
    entity: "paciente",
    entityId: created,
    summary: `Paciente ${values.fullName} cadastrado.`,
  });
  refresh();
  return { ok: true, id: created };
}

export async function findDuplicatePatients(formData: FormData) {
  const access = await guard("pacientes");
  if (!access.ctx?.clinic) return [];
  const q = str(formData, "q").toLowerCase();
  if (q.length < 2) return [];
  const rows = await db.select().from(schema.patients).where(eq(schema.patients.clinicId, access.ctx.clinic.id));
  return rows
    .filter((patient) => `${patient.fullName} ${patient.cpf ?? ""} ${patient.phone ?? ""}`.toLowerCase().includes(q))
    .slice(0, 8)
    .map((patient) => ({ id: patient.id, fullName: patient.fullName, cpf: patient.cpf, phone: patient.phone }));
}

export async function saveNote(formData: FormData): Promise<ActionResult> {
  const access = await guard("clinico");
  const ctx = access.ctx;
  if (!ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const patient = await patientInClinic(ctx.clinic.id, str(formData, "patientId"));
  if (!patient) return { ok: false, error: "Paciente não encontrado nesta clínica." };
  const body = str(formData, "body");
  if (body.length < 5) return { ok: false, error: "Escreva a evolução clínica." };
  const id = crypto.randomUUID();
  await db.insert(schema.clinicalNotes).values({
    id,
    clinicId: ctx.clinic.id,
    patientId: patient.id,
    authorName: ctx.user.name,
    body,
  });
  await writeAudit({
    organizationId: ctx.clinic.organizationId,
    clinicId: ctx.clinic.id,
    userId: ctx.user.id,
    action: "prontuario.nota",
    entity: "paciente",
    entityId: patient.id,
    summary: `Evolução registrada para ${patient.fullName}.`,
  });
  refresh();
  return { ok: true, id };
}

export async function saveQuestionnaire(formData: FormData): Promise<ActionResult> {
  const access = await guard("clinico");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const patient = await patientInClinic(access.ctx.clinic.id, str(formData, "patientId"));
  if (!patient) return { ok: false, error: "Paciente não encontrado nesta clínica." };
  const answers = {
    alergia: str(formData, "alergia"),
    cronica: str(formData, "cronica"),
    medicacao: str(formData, "medicacao"),
    gestante: str(formData, "gestante"),
    queixa: str(formData, "queixa"),
    sangramento: str(formData, "sangramento"),
  };
  if (Object.entries(answers).some(([key, value]) => key !== "sangramento" && !value)) {
    return { ok: false, error: "Preencha o questionário antes de salvar." };
  }
  const id = crypto.randomUUID();
  await db.insert(schema.questionnaires).values({
    id,
    clinicId: access.ctx.clinic.id,
    patientId: patient.id,
    kind: access.ctx.clinic.odontogramEnabled ? "anamnese_odonto" : "anamnese_geral",
    answers,
    authorUserId: access.ctx.user.id,
  });
  refresh();
  return { ok: true, id };
}

export async function setAppointmentStatus(formData: FormData): Promise<ActionResult> {
  const access = await guard("agenda");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const id = str(formData, "id");
  const status = str(formData, "status");
  if (!["agendado", "confirmado", "cancelado"].includes(status)) return { ok: false, error: "Situação não permitida por este atalho." };
  const [current] = await db
    .select()
    .from(schema.appointments)
    .where(and(eq(schema.appointments.id, id), eq(schema.appointments.clinicId, access.ctx.clinic.id)))
    .limit(1);
  if (!current) return { ok: false, error: "Agendamento não encontrado." };
  await db.update(schema.appointments).set({ status, updatedAt: new Date() }).where(eq(schema.appointments.id, id));
  refresh();
  return { ok: true, message: status === "confirmado" ? "Confirmado." : status === "cancelado" ? "Desmarcado." : "Atualizado." };
}

export async function deleteAppointment(formData: FormData): Promise<ActionResult> {
  const access = await guard("agenda");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const id = str(formData, "id");
  const [current] = await db
    .select()
    .from(schema.appointments)
    .where(and(eq(schema.appointments.id, id), eq(schema.appointments.clinicId, access.ctx.clinic.id)))
    .limit(1);
  if (!current) return { ok: false, error: "Agendamento não encontrado." };
  await db.delete(schema.appointmentProcedures).where(eq(schema.appointmentProcedures.appointmentId, id));
  await db.delete(schema.appointments).where(eq(schema.appointments.id, id));
  refresh();
  return { ok: true, message: "Excluído." };
}

export async function saveAppointment(formData: FormData): Promise<ActionResult> {
  const access = await guard("agenda");
  if (!access.ctx?.clinic || !access.ctx.role) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const patient = await patientInClinic(clinic.id, str(formData, "patientId"));
  if (!patient) return { ok: false, error: "Escolha um paciente desta clínica." };
  const typedPhone = onlyDigits(str(formData, "phone"));
  const issues = patientIssues({
    fullName: patient.fullName,
    cpf: patient.cpf ?? "",
    birthDate: patient.birthDate ?? "",
    phone: typedPhone || patient.phone || "",
    origin: patient.origin ?? "",
    originDetail: patient.originDetail ?? "",
    guardianName: patient.guardianName ?? "",
    guardianPhone: patient.guardianPhone ?? "",
    lgpdConsent: patient.lgpdConsent,
  });
  const soft = /CPF|Origem|origem|consentimento/i;
  const blocking = issues.filter((issue) => !soft.test(issue));
  const pendingRecord = issues.filter((issue) => soft.test(issue));
  if (blocking.length) return { ok: false, error: `Cadastro incompleto. ${blocking[0]}` };
  const start = parseClinicDateTime(str(formData, "start"));
  const end = parseClinicDateTime(str(formData, "end"));
  if (!start || !end) return { ok: false, error: "Informe data e hora de início e fim." };
  const professionalId = str(formData, "professionalId");
  const roomId = str(formData, "roomId") || null;
  const visitKind = str(formData, "visitKind");
  const type = visitKind ? coarseType(visitKind) : str(formData, "type") || "avaliacao";
  const id = str(formData, "id");
  const [professional] = await db
    .select()
    .from(schema.professionals)
    .where(and(eq(schema.professionals.id, professionalId), eq(schema.professionals.clinicId, clinic.id)))
    .limit(1);
  if (!professional) return { ok: false, error: "Profissional não encontrado nesta clínica." };
  const skipAvailability = formData.get("skipAvailability") === "1";
  const slotError = await assertSlot({
    clinicId: clinic.id,
    professionalId,
    roomId,
    start,
    end,
    type,
    ignoreId: id || undefined,
    skipAvailability,
  });
  if (slotError) return { ok: false, error: slotError };
  const status = str(formData, "status") || "agendado";
  if (["concluido", "faltou"].includes(status)) {
    return { ok: false, error: "Use a conclusão ou o registro de falta, que exigem procedimento e reagendamento." };
  }
  const email = str(formData, "email");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "E-mail inválido." };
  const phone = onlyDigits(str(formData, "phone"));
  const phone2 = onlyDigits(str(formData, "phone2"));
  if (phone && !isValidBrPhone(phone)) return { ok: false, error: "Telefone inválido. Use DDD e celular com 11 dígitos." };
  if (phone2 && !isValidBrPhone(phone2)) return { ok: false, error: "O segundo telefone precisa ser um celular com DDD." };
  const birthDate = toIsoDate(str(formData, "birthDate"));
  if (birthDate && (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || birthDate > todayISO())) {
    return { ok: false, error: "Data de nascimento inválida." };
  }
  const amountRaw = str(formData, "amount");
  const amountCents = amountRaw ? parseMoneyToCents(amountRaw) : null;
  if (amountRaw && amountCents == null) return { ok: false, error: "Informe o valor no formato 150,00." };
  if (amountCents != null && amountCents > 0 && !can(access.ctx.role, "financeiro")) {
    return { ok: false, error: "Seu perfil não lança valores. O financeiro fica com a gestão." };
  }
  const now = new Date();
  const insurance = str(formData, "convenio");
  const values = {
    patientId: patient.id,
    professionalId,
    roomId,
    startAt: start,
    endAt: end,
    type,
    visitKind: visitKind || null,
    insurance: insurance || null,
    status,
    notes: str(formData, "notes") || null,
    updatedAt: now,
  };
  const saved = id || crypto.randomUUID();
  if (id) {
    const [current] = await db
      .select()
      .from(schema.appointments)
      .where(and(eq(schema.appointments.id, id), eq(schema.appointments.clinicId, clinic.id)))
      .limit(1);
    if (!current) return { ok: false, error: "Agendamento não encontrado." };
    await db.update(schema.appointments).set(values).where(eq(schema.appointments.id, id));
  } else {
    await db.insert(schema.appointments).values({
      id: saved,
      clinicId: clinic.id,
      ...values,
      absenceContact: null,
      createdAt: now,
    });
  }
  const captacao = str(formData, "captacao");
  await db.update(schema.patients).set({
    email: email || null,
    phone: phone || patient.phone,
    phone2: phone2 || null,
    phone2Alert: str(formData, "phone2Alert") !== "nao",
    phoneOwner: str(formData, "phoneAlert") === "nao" ? "nao_avisar" : patient.phoneOwner === "familiar" ? "familiar" : "paciente",
    birthDate: birthDate || patient.birthDate,
    insurance: insurance && insurance !== "Particular" ? insurance : insurance === "Particular" ? "Particular" : patient.insurance,
    ...(captacao ? { origin: "indicacao", originDetail: captacao } : {}),
    updatedAt: now,
  }).where(eq(schema.patients.id, patient.id));
  const returnId = str(formData, "returnId");
  if (returnId) {
    await db.update(schema.returns).set({ status: "agendado", appointmentId: saved }).where(and(
      eq(schema.returns.id, returnId),
      eq(schema.returns.clinicId, clinic.id),
      eq(schema.returns.patientId, patient.id),
    ));
  }
  const itemId = str(formData, "itemId");
  if (itemId) {
    const [item] = await db.select().from(schema.budgetItems).where(eq(schema.budgetItems.id, itemId)).limit(1);
    const [budget] = item
      ? await db.select().from(schema.budgets).where(and(eq(schema.budgets.id, item.budgetId), eq(schema.budgets.patientId, patient.id))).limit(1)
      : [];
    if (item && budget) {
      await db.delete(schema.appointmentProcedures).where(eq(schema.appointmentProcedures.appointmentId, saved));
      await db.insert(schema.appointmentProcedures).values({
        id: `lnk_${saved}`,
        appointmentId: saved,
        budgetItemId: item.id,
        name: item.name,
      });
    }
  }
  const reminderBody = str(formData, "lembreteTexto");
  if (formData.get("lembrete") === "1" && reminderBody.length >= 3) {
    const when = parseClinicDateTime(str(formData, "lembreteQuando")) ?? start;
    const [existing] = await db.select().from(schema.reminders).where(and(
      eq(schema.reminders.appointmentId, saved),
      eq(schema.reminders.clinicId, clinic.id),
    )).limit(1);
    if (existing) {
      await db.update(schema.reminders).set({ body: reminderBody, scheduledFor: when, status: "agendado" }).where(eq(schema.reminders.id, existing.id));
    } else {
      await db.insert(schema.reminders).values({
        id: crypto.randomUUID(),
        clinicId: clinic.id,
        patientId: patient.id,
        appointmentId: saved,
        channel: "whatsapp",
        body: reminderBody,
        status: "agendado",
        providerMessageId: `lembrete-${saved}`,
        scheduledFor: when,
        createdAt: now,
      });
    }
  }
  if (amountCents != null && amountCents > 0 && can(access.ctx.role, "financeiro")) {
    const link = str(formData, "financeLink");
    const budgetId = link.startsWith("bud_") ? link : null;
    const contractId = link.startsWith("con_") ? link : null;
    await db.insert(schema.payments).values({
      id: crypto.randomUUID(),
      clinicId: clinic.id,
      patientId: patient.id,
      contractId,
      budgetId,
      appointmentId: saved,
      amountCents,
      method: str(formData, "method") || "pix",
      status: "pendente",
      dueDate: toIsoDate(str(formData, "start").slice(0, 10)) || todayISO(),
      paidAt: null,
      notes: "Lançado no agendamento.",
      createdAt: now,
    });
  }
  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: id ? "agenda.alterar" : "agenda.criar",
    entity: "agendamento",
    entityId: saved,
    summary: `${id ? "Alterado" : "Agendado"} ${patient.fullName} com ${professional.name}.`,
  });
  refresh();
  const notice = pendingRecord.length
    ? `Cadastro incompleto. ${pendingRecord[0]} O agendamento foi salvo. Complete a ficha do paciente.`
    : undefined;
  return { ok: true, id: saved, message: notice };
}

export async function createQuickPatient(formData: FormData): Promise<ActionResult> {
  const access = await guard("agenda");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const fullName = str(formData, "fullName");
  if (fullName.length < 5) return { ok: false, error: "Informe o nome completo do paciente." };
  const phone = onlyDigits(str(formData, "phone"));
  if (!isValidBrPhone(phone)) return { ok: false, error: "Telefone inválido. Use DDD e celular com 11 dígitos." };
  const birthDate = toIsoDate(str(formData, "birthDate"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || birthDate > todayISO()) {
    return { ok: false, error: "Informe a data de nascimento." };
  }
  const insurance = str(formData, "convenio") || "Particular";
  const now = new Date();
  const id = crypto.randomUUID();
  await db.insert(schema.patients).values({
    id,
    clinicId: access.ctx.clinic.id,
    fullName,
    phone,
    birthDate,
    insurance,
    origin: insurance === "Particular" ? "indicacao" : "plano",
    originDetail: "Captação na agenda",
    phoneOwner: "paciente",
    lgpdConsent: false,
    active: true,
    chartNumber: await nextChartNumber(),
    createdAt: now,
    updatedAt: now,
  });
  refresh();
  return { ok: true, id };
}

export async function saveAgendaBlock(formData: FormData): Promise<ActionResult> {
  const access = await guard("agenda");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const title = str(formData, "title");
  if (title.length < 3) return { ok: false, error: "Dê um título ao compromisso." };
  const professionalId = str(formData, "professionalId");
  const [professional] = await db
    .select()
    .from(schema.professionals)
    .where(and(eq(schema.professionals.id, professionalId), eq(schema.professionals.clinicId, clinic.id)))
    .limit(1);
  if (!professional) return { ok: false, error: "Profissional não encontrado nesta clínica." };
  const allDay = formData.get("allDay") === "1";
  const notes = str(formData, "notes") || null;
  const existingId = str(formData, "id");
  const lines = str(formData, "occurrences").split("\n").map((line) => line.trim()).filter(Boolean);
  const repeat = formData.get("repeat") === "1" && !existingId;
  const pairs = (lines.length ? lines : [`${str(formData, "start")}|${str(formData, "end")}`]).slice(0, 60);
  const parsed = (repeat ? pairs : pairs.slice(0, 1)).map((pair) => {
    const [startRaw, endRaw] = pair.split("|");
    return { startRaw, endRaw, start: parseClinicDateTime(startRaw ?? ""), end: parseClinicDateTime(endRaw ?? "") };
  });
  if (parsed.some((item) => !item.start || !item.end)) return { ok: false, error: "Informe data e hora de início e fim." };
  for (const item of parsed) {
    const slotError = await assertSlot({
      clinicId: clinic.id,
      professionalId,
      roomId: null,
      start: item.start!,
      end: item.end!,
      type: "compromisso",
      ignoreId: existingId || undefined,
      allowLong: allDay,
    });
    if (slotError) return { ok: false, error: slotError };
  }
  const now = new Date();
  if (existingId) {
    const first = parsed[0];
    await db.update(schema.agendaBlocks).set({
      professionalId,
      startAt: first.start!,
      endAt: first.end!,
      title,
      notes,
      allDay,
    }).where(and(eq(schema.agendaBlocks.id, existingId), eq(schema.agendaBlocks.clinicId, clinic.id)));
    refresh();
    return { ok: true, id: existingId, ids: [existingId], message: "Compromisso atualizado." };
  }
  const ids = parsed.map(() => crypto.randomUUID());
  await db.insert(schema.agendaBlocks).values(parsed.map((item, index) => ({
    id: ids[index],
    clinicId: clinic.id,
    professionalId,
    roomId: null,
    startAt: item.start!,
    endAt: item.end!,
    title,
    notes,
    allDay,
    createdAt: now,
  })));
  refresh();
  return { ok: true, id: ids[0], ids, message: `${ids.length} compromisso${ids.length === 1 ? "" : "s"}.` };
}

export async function createAppointmentLink(formData: FormData): Promise<ActionResult> {
  const access = await guard("agenda");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const appointmentId = str(formData, "id");
  const [appointment] = await db.select().from(schema.appointments).where(and(
    eq(schema.appointments.id, appointmentId),
    eq(schema.appointments.clinicId, access.ctx.clinic.id),
  )).limit(1);
  if (!appointment) return { ok: false, error: "Salve o agendamento antes de gerar o link." };
  const [current] = await db.select().from(schema.appointmentConfirmations).where(eq(schema.appointmentConfirmations.appointmentId, appointmentId)).limit(1);
  const token = current?.token ?? crypto.randomUUID().replace(/-/g, "");
  if (!current) {
    await db.insert(schema.appointmentConfirmations).values({
      token,
      clinicId: access.ctx.clinic.id,
      appointmentId,
      createdAt: new Date(),
    });
  }
  refresh();
  return { ok: true, href: `/confirmar/${token}`, message: "Link de confirmação pronto." };
}

export async function deleteAgendaBlock(formData: FormData): Promise<ActionResult> {
  const access = await guard("agenda");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const id = str(formData, "id");
  await db.delete(schema.agendaBlocks).where(and(eq(schema.agendaBlocks.id, id), eq(schema.agendaBlocks.clinicId, access.ctx.clinic.id)));
  refresh();
  return { ok: true, message: "Excluído." };
}

export async function saveQuestionnaireTemplate(formData: FormData): Promise<ActionResult> {
  const access = await guard("pacientes");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const title = str(formData, "title");
  if (title.length < 3) return { ok: false, error: "Informe o título do modelo." };
  const questions = str(formData, "questions").split("\n").map((line) => line.trim()).filter(Boolean);
  if (questions.length === 0) return { ok: false, error: "Inclua ao menos uma pergunta." };
  const id = str(formData, "id") || crypto.randomUUID();
  const values = {
    title,
    description: str(formData, "description"),
    category: str(formData, "category") || "Anamnese",
    questions,
  };
  const [current] = await db
    .select()
    .from(schema.questionnaireTemplates)
    .where(and(eq(schema.questionnaireTemplates.id, id), eq(schema.questionnaireTemplates.clinicId, access.ctx.clinic.id)))
    .limit(1);
  if (current) {
    await db.update(schema.questionnaireTemplates).set(values).where(eq(schema.questionnaireTemplates.id, id));
  } else {
    await db.insert(schema.questionnaireTemplates).values({
      id,
      clinicId: access.ctx.clinic.id,
      ...values,
      createdAt: new Date(),
    });
  }
  refresh();
  return { ok: true, id };
}

export async function deleteQuestionnaireTemplate(formData: FormData): Promise<ActionResult> {
  const access = await guard("pacientes");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const id = str(formData, "id");
  await db
    .delete(schema.questionnaireTemplates)
    .where(and(eq(schema.questionnaireTemplates.id, id), eq(schema.questionnaireTemplates.clinicId, access.ctx.clinic.id)));
  refresh();
  return { ok: true, message: "Modelo excluído." };
}

export async function addWaiting(formData: FormData): Promise<ActionResult> {
  const access = await guard("agenda");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const patient = await patientInClinic(access.ctx.clinic.id, str(formData, "patientId"));
  if (!patient) return { ok: false, error: "Escolha um paciente desta clínica." };
  const issues = patientIssues({
    fullName: patient.fullName,
    cpf: patient.cpf ?? "",
    birthDate: patient.birthDate ?? "",
    phone: patient.phone ?? "",
    origin: patient.origin ?? "",
    originDetail: patient.originDetail ?? "",
    guardianName: patient.guardianName ?? "",
    guardianPhone: patient.guardianPhone ?? "",
    lgpdConsent: patient.lgpdConsent,
  });
  if (issues.length) return { ok: false, error: `Cadastro incompleto. ${issues[0]}` };
  const id = crypto.randomUUID();
  await db.insert(schema.waitingEntries).values({
    id,
    clinicId: access.ctx.clinic.id,
    patientId: patient.id,
    professionalId: str(formData, "professionalId") || null,
    preferredDate: toIsoDate(str(formData, "preferredDate")) || null,
    notes: str(formData, "notes") || null,
    status: "aguardando",
  });
  refresh();
  return { ok: true, id };
}

export async function moveFlow(formData: FormData): Promise<ActionResult> {
  const access = await guard("fluxo");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const status = str(formData, "status");
  if (status === "concluido" || status === "faltou") {
    return { ok: false, error: "Concluir ou registrar falta exige o formulário com procedimento e próximo horário." };
  }
  const id = str(formData, "id");
  const [current] = await db
    .select()
    .from(schema.appointments)
    .where(and(eq(schema.appointments.id, id), eq(schema.appointments.clinicId, access.ctx.clinic.id)))
    .limit(1);
  if (!current) return { ok: false, error: "Atendimento não encontrado." };
  await db.update(schema.appointments).set({ status, updatedAt: new Date() }).where(eq(schema.appointments.id, id));
  refresh();
  return { ok: true, id };
}

export async function concludeAppointment(formData: FormData): Promise<ActionResult> {
  const access = await guard("fluxo");
  if (!access.ctx?.clinic || !access.ctx.role) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const id = str(formData, "appointmentId");
  const [appointment] = await db
    .select()
    .from(schema.appointments)
    .where(and(eq(schema.appointments.id, id), eq(schema.appointments.clinicId, clinic.id)))
    .limit(1);
  if (!appointment) return { ok: false, error: "Atendimento não encontrado." };
  const itemIds = str(formData, "itemIds").split(",").map((item) => item.trim()).filter(Boolean);
  const catalogId = str(formData, "catalogId");
  const outcome = str(formData, "outcome") || "simples";
  if (!["simples", "interesse_cirurgia", "novo_retorno", "concluir_paciente"].includes(outcome)) {
    return { ok: false, error: "Escolha como termina este atendimento." };
  }
  const [surgeryCase] = appointment.surgeryCaseId
    ? await db
        .select()
        .from(schema.surgeryCases)
        .where(and(eq(schema.surgeryCases.id, appointment.surgeryCaseId), eq(schema.surgeryCases.clinicId, clinic.id)))
        .limit(1)
    : [];
  if ((outcome === "novo_retorno" || outcome === "concluir_paciente") && !surgeryCase) {
    return { ok: false, error: "Esta opção vale só para o retorno de um paciente operado." };
  }
  if (outcome === "novo_retorno" && !str(formData, "nextStart")) {
    return { ok: false, error: "Informe a data e a hora do novo retorno." };
  }
  const discharge = str(formData, "discharge") === "sim";
  if (discharge && !can(access.ctx.role, "baixa")) {
    return { ok: false, error: "Somente o profissional ou a gestão registra alta do tratamento." };
  }
  const links: { budgetItemId: string | null; name: string }[] = [];
  for (const itemId of itemIds) {
    if (!can(access.ctx.role, "baixa")) {
      return { ok: false, error: "Somente o profissional ou a gestão pode dar baixa no procedimento." };
    }
    const [item] = await db.select().from(schema.budgetItems).where(eq(schema.budgetItems.id, itemId)).limit(1);
    if (!item) return { ok: false, error: "Procedimento não encontrado." };
    const [budget] = await db
      .select()
      .from(schema.budgets)
      .where(and(eq(schema.budgets.id, item.budgetId), eq(schema.budgets.clinicId, clinic.id), eq(schema.budgets.patientId, appointment.patientId)))
      .limit(1);
    if (!budget) return { ok: false, error: "O procedimento não pertence a este paciente." };
    const [contract] = await db.select().from(schema.contracts).where(eq(schema.contracts.budgetId, budget.id)).limit(1);
    const occurredOn = zonedParts(appointment.startAt).isoDate;
    const problems = [
      ...regionIssues({
        name: item.name,
        specialty: item.specialty,
        requiresRegion: item.requiresRegion,
        regionCode: item.regionCode ?? "",
      }),
      ...baixaIssues({
        hasContract: Boolean(contract),
        contractSigned: contract ? contract.signed : null,
        contractStart: contract?.startDate ?? null,
        contractEnd: contract?.endDate ?? null,
        occurredOn,
        appointmentDate: occurredOn,
        contractDatesValid: Boolean(contract && contract.endDate >= contract.startDate),
      }),
    ];
    if (problems.length) return { ok: false, error: problems[0] };
    links.push({ budgetItemId: item.id, name: item.name });
  }
  if (catalogId) {
    const [catalog] = await db
      .select()
      .from(schema.catalogItems)
      .where(and(eq(schema.catalogItems.id, catalogId), eq(schema.catalogItems.clinicId, clinic.id)))
      .limit(1);
    if (!catalog) return { ok: false, error: "Procedimento do catálogo não encontrado." };
    if (isGenericProcedureName(catalog.name)) return { ok: false, error: "Procedimento com nome genérico." };
    links.push({ budgetItemId: null, name: catalog.name });
  }
  const patientBudgets = await db
    .select()
    .from(schema.budgets)
    .where(and(eq(schema.budgets.clinicId, clinic.id), eq(schema.budgets.patientId, appointment.patientId)));
  const openItems = patientBudgets.length
    ? await db
        .select()
        .from(schema.budgetItems)
        .where(inArray(schema.budgetItems.budgetId, patientBudgets.map((budget) => budget.id)))
    : [];
  const checked = new Set(itemIds);
  const remaining = openItems.filter((item) => item.status === "contratado" && !checked.has(item.id));
  const nextStart = parseClinicDateTime(str(formData, "nextStart"));
  const nextEnd = parseClinicDateTime(str(formData, "nextEnd"));
  const future = await db
    .select()
    .from(schema.appointments)
    .where(and(eq(schema.appointments.clinicId, clinic.id), eq(schema.appointments.patientId, appointment.patientId)));
  const hasFuture = future.some(
    (row) => row.id !== appointment.id && row.startAt > new Date() && !["cancelado", "faltou"].includes(row.status),
  );
  let scheduledNext = false;
  if (str(formData, "nextStart")) {
    if (!nextStart || !nextEnd || nextEnd <= nextStart) return { ok: false, error: "Horário do próximo atendimento inválido." };
    if (nextStart <= new Date()) return { ok: false, error: "O próximo horário precisa ser no futuro." };
    const nextProfessional = str(formData, "nextProfessionalId") || appointment.professionalId;
    const nextRoom = str(formData, "nextRoomId") || null;
    const slotError = await assertSlot({
      clinicId: clinic.id,
      professionalId: nextProfessional,
      roomId: nextRoom,
      start: nextStart,
      end: nextEnd,
      type: surgeryCase ? "encaixe" : "retorno",
    });
    if (slotError) return { ok: false, error: slotError };
    scheduledNext = true;
  }
  const unsigned = (
    await db
      .select()
      .from(schema.contracts)
      .where(eq(schema.contracts.patientId, appointment.patientId))
  ).some((contract) => !contract.signed && patientBudgets.some((budget) => budget.id === contract.budgetId && budget.status === "contratado"));
  const problems = conclusionIssues({
    appointmentType: appointment.type,
    procedureCount: links.length,
    hasBudget: patientBudgets.some((budget) => !["recusado", "cancelado"].includes(budget.status)),
    openContractedRemaining: discharge ? 0 : remaining.length,
    hasNextAppointment: hasFuture || scheduledNext,
    discharge,
    contractUnsigned: appointment.type !== "avaliacao" && unsigned,
  });
  if (problems.length) return { ok: false, error: problems[0] };
  const warnings = conclusionWarnings({
    openContractedRemaining: discharge ? 0 : remaining.length,
    hasNextAppointment: hasFuture || scheduledNext,
    discharge,
  });
  await db.update(schema.appointments).set({ status: "concluido", updatedAt: new Date() }).where(eq(schema.appointments.id, id));
  if (links.length) {
    await db.insert(schema.appointmentProcedures).values(
      links.map((link) => ({
        id: crypto.randomUUID(),
        appointmentId: id,
        budgetItemId: link.budgetItemId,
        name: link.name,
      })),
    );
  }
  for (const link of links) {
    if (!link.budgetItemId) continue;
    await db.update(schema.budgetItems).set({ status: "realizado" }).where(eq(schema.budgetItems.id, link.budgetItemId));
    await db.insert(schema.procedureEvents).values({
      id: crypto.randomUUID(),
      clinicId: clinic.id,
      budgetItemId: link.budgetItemId,
      appointmentId: id,
      professionalId: appointment.professionalId,
      occurredOn: zonedParts(appointment.startAt).isoDate,
      status: "realizado",
      notes: str(formData, "notes") || null,
    });
  }
  if (discharge) {
    for (const item of remaining) {
      await db.update(schema.budgetItems).set({ status: "cancelado" }).where(eq(schema.budgetItems.id, item.id));
    }
  }
  if (scheduledNext && nextStart && nextEnd) {
    await db.insert(schema.appointments).values({
      id: crypto.randomUUID(),
      clinicId: clinic.id,
      patientId: appointment.patientId,
      professionalId: str(formData, "nextProfessionalId") || appointment.professionalId,
      roomId: str(formData, "nextRoomId") || null,
      startAt: nextStart,
      endAt: nextEnd,
      type: "retorno",
      visitKind: "avulso_retorno",
      status: "agendado",
      notes: surgeryCase ? "Retorno pós-cirúrgico." : "Próximo horário marcado ao concluir o atendimento.",
      absenceContact: null,
      surgeryCaseId: surgeryCase?.id ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
  const todayDate = todayISO();
  if (outcome === "interesse_cirurgia") {
    const procedureName = str(formData, "interestProcedure") || null;
    const [open] = await db
      .select()
      .from(schema.surgeryCases)
      .where(and(
        eq(schema.surgeryCases.clinicId, clinic.id),
        eq(schema.surgeryCases.patientId, appointment.patientId),
        inArray(schema.surgeryCases.status, ["interesse", "marcada"]),
      ))
      .limit(1);
    if (open) {
      await db.update(schema.surgeryCases).set({ procedureName: procedureName ?? open.procedureName, updatedAt: new Date() }).where(eq(schema.surgeryCases.id, open.id));
    } else {
      await db.insert(schema.surgeryCases).values({
        id: crypto.randomUUID(),
        clinicId: clinic.id,
        patientId: appointment.patientId,
        professionalId: appointment.professionalId,
        procedureName,
        status: "interesse",
        sourceAppointmentId: appointment.id,
        notes: str(formData, "notes") || null,
      });
    }
  }
  if (outcome === "concluir_paciente" && surgeryCase) {
    await db.update(schema.surgeryCases).set({ status: "concluido", finishedOn: todayDate, updatedAt: new Date() }).where(eq(schema.surgeryCases.id, surgeryCase.id));
  }
  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "atendimento.concluir",
    entity: "agendamento",
    entityId: id,
    summary: {
      simples: "Atendimento concluído.",
      interesse_cirurgia: "Atendimento concluído com interesse em cirurgia.",
      novo_retorno: "Retorno pós-cirúrgico confirmado e novo retorno marcado.",
      concluir_paciente: "Retorno pós-cirúrgico confirmado e paciente concluído.",
    }[outcome] ?? "Atendimento concluído.",
  });
  refresh();
  const done = {
    simples: "Atendimento concluído.",
    interesse_cirurgia: "Atendimento concluído. O paciente foi para o quadro Cirurgias, em Interesse em cirurgia.",
    novo_retorno: "Retorno confirmado e novo retorno marcado.",
    concluir_paciente: "Retorno confirmado. Paciente concluído; ele continua na lista de aniversariantes.",
  }[outcome] ?? "Atendimento concluído.";
  return { ok: true, id, message: [done, ...warnings].join(" ") };
}

export async function markAbsence(formData: FormData): Promise<ActionResult> {
  const access = await guard("agenda");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const id = str(formData, "appointmentId");
  const [appointment] = await db
    .select()
    .from(schema.appointments)
    .where(and(eq(schema.appointments.id, id), eq(schema.appointments.clinicId, clinic.id)))
    .limit(1);
  if (!appointment) return { ok: false, error: "Agendamento não encontrado." };
  const contact = str(formData, "contactNote");
  const nextStart = parseClinicDateTime(str(formData, "nextStart"));
  const nextEnd = parseClinicDateTime(str(formData, "nextEnd"));
  const hasReschedule = Boolean(nextStart && nextEnd);
  const problems = absenceIssues({ hasReschedule, contactNote: contact });
  if (problems.length) return { ok: false, error: problems[0] };
  if (hasReschedule && nextStart && nextEnd) {
    const professionalId = str(formData, "nextProfessionalId") || appointment.professionalId;
    const roomId = str(formData, "nextRoomId") || null;
    const slotError = await assertSlot({
      clinicId: clinic.id,
      professionalId,
      roomId,
      start: nextStart,
      end: nextEnd,
      type: "encaixe",
      ignoreId: id,
    });
    if (slotError) return { ok: false, error: slotError };
    await db.insert(schema.appointments).values({
      id: crypto.randomUUID(),
      clinicId: clinic.id,
      patientId: appointment.patientId,
      professionalId,
      roomId,
      startAt: nextStart,
      endAt: nextEnd,
      type: "retorno",
      status: "agendado",
      notes: "Reagendado após falta.",
      absenceContact: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
  await db
    .update(schema.appointments)
    .set({ status: "faltou", absenceContact: contact || "Reagendado", updatedAt: new Date() })
    .where(eq(schema.appointments.id, id));
  refresh();
  return { ok: true, id };
}

export async function createBudget(formData: FormData): Promise<ActionResult> {
  const access = await guard("orcamentos");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const patient = await patientInClinic(clinic.id, str(formData, "patientId"));
  if (!patient) return { ok: false, error: "Escolha um paciente desta clínica." };
  const catalogId = str(formData, "catalogId");
  const [catalog] = await db
    .select()
    .from(schema.catalogItems)
    .where(and(eq(schema.catalogItems.id, catalogId), eq(schema.catalogItems.clinicId, clinic.id)))
    .limit(1);
  const name = str(formData, "name") || catalog?.name || "";
  const specialty = catalog?.specialty || str(formData, "specialty") || "outra";
  const requiresRegion = catalog ? catalog.requiresRegion : formData.get("requiresRegion") === "on";
  const regionCode = str(formData, "regionCode");
  const problems = regionIssues({ name, specialty, requiresRegion, regionCode });
  if (problems.length) return { ok: false, error: problems[0] };
  const price =
    Number(str(formData, "priceCents")) ||
    parseMoneyToCents(str(formData, "priceReais")) ||
    (await insurancePriceFor(clinic.id, patient.insurance, catalog?.id)) ||
    catalog?.priceCents ||
    0;
  if (!Number.isFinite(price) || price <= 0) return { ok: false, error: "Informe o valor do procedimento." };
  const previous = await db
    .select({ status: schema.budgets.status })
    .from(schema.budgets)
    .where(and(eq(schema.budgets.clinicId, clinic.id), eq(schema.budgets.patientId, patient.id)));
  if (previous.some((budget) => budget.status === "em_aberto" || budget.status === "aguardando_aprovacao")) {
    return { ok: false, error: "Cancele ou renegocie o orçamento antigo antes de abrir outro plano." };
  }
  const budgetId = crypto.randomUUID();
  const now = new Date();
  const { number } = await withNextNumber(
    async () => {
      const existing = await db.select({ number: schema.budgets.number }).from(schema.budgets).where(eq(schema.budgets.clinicId, clinic.id));
      return Math.max(1000, ...existing.map((row) => row.number)) + 1;
    },
    (number) => db.insert(schema.budgets).values({
      id: budgetId,
      clinicId: clinic.id,
      patientId: patient.id,
      professionalId: str(formData, "professionalId") || null,
      number,
      title: str(formData, "title") || name,
      status: "em_aberto",
      validUntil: toIsoDate(str(formData, "validUntil")) || null,
      notes: null,
      lastFollowUpAt: now,
      createdAt: now,
      updatedAt: now,
    }),
  );
  await db.insert(schema.budgetItems).values({
    id: crypto.randomUUID(),
    budgetId,
    catalogId: catalog?.id ?? null,
    name,
    specialty,
    requiresRegion,
    regionCode: regionCode || null,
    priceCents: price,
    status: "em_aberto",
  });
  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "orcamento.criar",
    entity: "orcamento",
    entityId: budgetId,
    summary: `Orçamento ${number} aberto para ${patient.fullName}.`,
  });
  refresh();
  return { ok: true, id: budgetId };
}

export async function addBudgetItem(formData: FormData): Promise<ActionResult> {
  const access = await guard("orcamentos");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const budgetId = str(formData, "budgetId");
  const [budget] = await db
    .select()
    .from(schema.budgets)
    .where(and(eq(schema.budgets.id, budgetId), eq(schema.budgets.clinicId, access.ctx.clinic.id)))
    .limit(1);
  if (!budget || budget.status === "contratado" || budget.status === "recusado") {
    return { ok: false, error: "Este orçamento não aceita novos itens." };
  }
  const catalogId = str(formData, "catalogId");
  const [catalog] = catalogId
    ? await db.select().from(schema.catalogItems).where(and(eq(schema.catalogItems.id, catalogId), eq(schema.catalogItems.clinicId, access.ctx.clinic.id))).limit(1)
    : [];
  const name = str(formData, "name") || catalog?.name || "";
  const specialty = catalog?.specialty || str(formData, "specialty");
  const regionCode = str(formData, "regionCode");
  const requiresRegion = catalog ? catalog.requiresRegion : formData.get("requiresRegion") === "on";
  const problems = regionIssues({ name, specialty, requiresRegion, regionCode });
  if (problems.length) return { ok: false, error: problems[0] };
  const owner = await patientInClinic(access.ctx.clinic.id, budget.patientId);
  const price =
    Number(str(formData, "priceCents")) ||
    parseMoneyToCents(str(formData, "priceReais")) ||
    (await insurancePriceFor(access.ctx.clinic.id, owner?.insurance, catalog?.id)) ||
    catalog?.priceCents ||
    0;
  if (!Number.isFinite(price) || price <= 0) return { ok: false, error: "Informe o valor." };
  await db.insert(schema.budgetItems).values({
    id: crypto.randomUUID(),
    budgetId,
    catalogId: catalog?.id ?? null,
    name,
    specialty: specialty || "outra",
    requiresRegion,
    regionCode: regionCode || null,
    priceCents: price,
    status: "em_aberto",
  });
  refresh();
  return { ok: true, id: budgetId };
}

export async function updateBudgetItem(formData: FormData): Promise<ActionResult> {
  const access = await guard("orcamentos");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const itemId = str(formData, "itemId");
  const [item] = await db.select().from(schema.budgetItems).where(eq(schema.budgetItems.id, itemId)).limit(1);
  if (!item) return { ok: false, error: "Procedimento não encontrado." };
  const [budget] = await db
    .select()
    .from(schema.budgets)
    .where(and(eq(schema.budgets.id, item.budgetId), eq(schema.budgets.clinicId, access.ctx.clinic.id)))
    .limit(1);
  if (!budget) return { ok: false, error: "Procedimento não encontrado nesta clínica." };
  const name = str(formData, "name");
  const regionCode = str(formData, "regionCode");
  const problems = regionIssues({
    name,
    specialty: item.specialty,
    requiresRegion: item.requiresRegion,
    regionCode,
  });
  if (problems.length) return { ok: false, error: problems[0] };
  await db.update(schema.budgetItems).set({ name, regionCode: regionCode || null }).where(eq(schema.budgetItems.id, itemId));
  refresh();
  return { ok: true, id: budget.id };
}

export async function setBudgetStatus(formData: FormData): Promise<ActionResult> {
  const access = await guard("orcamentos");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const id = str(formData, "budgetId");
  const status = str(formData, "status");
  if (!["em_aberto", "aguardando_aprovacao", "recusado", "cancelado"].includes(status)) {
    return { ok: false, error: "Use a aprovação para contratar." };
  }
  const [budget] = await db
    .select()
    .from(schema.budgets)
    .where(and(eq(schema.budgets.id, id), eq(schema.budgets.clinicId, access.ctx.clinic.id)))
    .limit(1);
  if (!budget) return { ok: false, error: "Orçamento não encontrado." };
  if (budget.status === "contratado") return { ok: false, error: "Contrato já gerado." };
  await db.update(schema.budgets).set({ status, updatedAt: new Date() }).where(eq(schema.budgets.id, id));
  refresh();
  return { ok: true, id };
}

export async function registerFollowUp(formData: FormData): Promise<ActionResult> {
  const access = await guard("orcamentos");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const id = str(formData, "budgetId");
  const note = str(formData, "note");
  if (note.length < 5) return { ok: false, error: "Registre o que foi combinado no acompanhamento." };
  const [budget] = await db
    .select()
    .from(schema.budgets)
    .where(and(eq(schema.budgets.id, id), eq(schema.budgets.clinicId, access.ctx.clinic.id)))
    .limit(1);
  if (!budget) return { ok: false, error: "Orçamento não encontrado." };
  const now = new Date();
  await db.insert(schema.budgetFollowups).values({
    id: crypto.randomUUID(),
    budgetId: id,
    note,
    authorName: access.ctx.user.name,
  });
  await db.update(schema.budgets).set({ lastFollowUpAt: now, updatedAt: now }).where(eq(schema.budgets.id, id));
  refresh();
  return { ok: true, id };
}

export async function approveBudget(formData: FormData): Promise<ActionResult> {
  const access = await guard("aprovar");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const id = str(formData, "budgetId");
  const startDate = toIsoDate(str(formData, "startDate"));
  const endDate = toIsoDate(str(formData, "endDate"));
  const problems = contractDateIssues(startDate, endDate);
  if (str(formData, "signed") !== "sim") {
    problems.push("O contrato precisa estar assinado antes de iniciar o tratamento.");
  }
  if (problems.length) return { ok: false, error: problems[0] };
  const [budget] = await db
    .select()
    .from(schema.budgets)
    .where(and(eq(schema.budgets.id, id), eq(schema.budgets.clinicId, clinic.id)))
    .limit(1);
  if (!budget) return { ok: false, error: "Orçamento não encontrado." };
  if (budget.status === "contratado") return { ok: false, error: "Este orçamento já virou contrato." };
  const items = await db.select().from(schema.budgetItems).where(eq(schema.budgetItems.budgetId, id));
  if (!items.length) return { ok: false, error: "Inclua ao menos um procedimento." };
  for (const item of items) {
    const itemProblems = regionIssues({
      name: item.name,
      specialty: item.specialty,
      requiresRegion: item.requiresRegion,
      regionCode: item.regionCode ?? "",
    });
    if (itemProblems.length) return { ok: false, error: itemProblems[0] };
  }
  const total = items.reduce((sum, item) => sum + item.priceCents, 0);
  const count = Math.floor(Number(str(formData, "installments") || 1));
  if (!Number.isFinite(count) || count < 1 || count > 60) return { ok: false, error: "Informe de 1 a 60 parcelas." };
  const entryCents = parseMoneyToCents(str(formData, "entry") || "0") ?? 0;
  if (entryCents < 0 || entryCents > total) return { ok: false, error: "A entrada não pode passar do total do contrato." };
  const firstDue = toIsoDate(str(formData, "firstDue")) || (entryCents > 0 ? addMonthsISO(startDate, 1) : startDate);
  const plan = splitInstallments(total, entryCents, count, startDate, firstDue);
  const now = new Date();
  const contractId = crypto.randomUUID();
  const { number } = await withNextNumber(
    async () => {
      const existing = await db.select({ number: schema.contracts.number }).from(schema.contracts).where(eq(schema.contracts.clinicId, clinic.id));
      return Math.max(500, ...existing.map((row) => row.number)) + 1;
    },
    (number) => db.insert(schema.contracts).values({
      id: contractId,
      clinicId: clinic.id,
      budgetId: id,
      patientId: budget.patientId,
      number,
      startDate,
      endDate,
      totalCents: total,
      signed: true,
      status: "vigente",
    }),
  );
  await db.update(schema.budgets).set({ status: "contratado", updatedAt: now, lastFollowUpAt: now }).where(eq(schema.budgets.id, id));
  await db.update(schema.budgetItems).set({ status: "contratado" }).where(eq(schema.budgetItems.budgetId, id));
  if (plan.length) {
    await db.insert(schema.payments).values(plan.map((row) => ({
      id: crypto.randomUUID(),
      clinicId: clinic.id,
      patientId: budget.patientId,
      contractId,
      budgetId: id,
      amountCents: row.amountCents,
      method: "a_definir",
      status: "previsto",
      dueDate: row.dueDate,
      installment: row.installment,
      installments: row.installments,
      notes: row.entry ? `Contrato ${number} · entrada` : `Contrato ${number} · parcela ${row.installment}/${row.installments}`,
    })));
  }
  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "contrato.aprovar",
    entity: "orcamento",
    entityId: id,
    summary: `Contrato ${number} de ${startDate} a ${endDate}, ${plan.length} título(s).`,
  });
  refresh();
  return { ok: true, id };
}

export async function writeOffProcedure(formData: FormData): Promise<ActionResult> {
  const access = await guard("baixa");
  if (!access.ctx?.clinic || !access.ctx.role) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const itemId = str(formData, "itemId");
  const occurredOn = toIsoDate(str(formData, "occurredOn")) || todayISO();
  const [item] = await db.select().from(schema.budgetItems).where(eq(schema.budgetItems.id, itemId)).limit(1);
  if (!item) return { ok: false, error: "Procedimento não encontrado." };
  const [budget] = await db
    .select()
    .from(schema.budgets)
    .where(and(eq(schema.budgets.id, item.budgetId), eq(schema.budgets.clinicId, clinic.id)))
    .limit(1);
  if (!budget) return { ok: false, error: "Procedimento não encontrado nesta clínica." };
  const [contract] = await db.select().from(schema.contracts).where(eq(schema.contracts.budgetId, budget.id)).limit(1);
  const appointmentId = str(formData, "appointmentId");
  const [linkedAppointment] = appointmentId
    ? await db
        .select()
        .from(schema.appointments)
        .where(and(eq(schema.appointments.id, appointmentId), eq(schema.appointments.clinicId, clinic.id)))
        .limit(1)
    : [];
  const problems = [
    ...regionIssues({
      name: item.name,
      specialty: item.specialty,
      requiresRegion: item.requiresRegion,
      regionCode: item.regionCode ?? "",
    }),
    ...baixaIssues({
      hasContract: Boolean(contract),
      contractSigned: contract ? contract.signed : null,
      contractStart: contract?.startDate ?? null,
      contractEnd: contract?.endDate ?? null,
      occurredOn,
      appointmentDate: linkedAppointment ? zonedParts(linkedAppointment.startAt).isoDate : null,
      contractDatesValid: Boolean(contract && contract.endDate >= contract.startDate),
    }),
  ];
  if (item.status === "realizado") return { ok: false, error: "Este procedimento já teve baixa." };
  if (problems.length) return { ok: false, error: problems[0] };
  const professionalId = str(formData, "professionalId") || access.ctx.professional?.id || "";
  const [professional] = professionalId
    ? await db
        .select()
        .from(schema.professionals)
        .where(and(eq(schema.professionals.id, professionalId), eq(schema.professionals.clinicId, clinic.id)))
        .limit(1)
    : [];
  if (!professional) return { ok: false, error: "Escolha o profissional que executou." };
  await db.update(schema.budgetItems).set({ status: "realizado" }).where(eq(schema.budgetItems.id, itemId));
  await db.insert(schema.procedureEvents).values({
    id: crypto.randomUUID(),
    clinicId: clinic.id,
    budgetItemId: itemId,
    appointmentId: str(formData, "appointmentId") || null,
    professionalId: professional.id,
    occurredOn,
    status: "realizado",
    notes: str(formData, "notes") || null,
  });
  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "procedimento.baixa",
    entity: "procedimento",
    entityId: itemId,
    summary: `Baixa de ${item.name}.`,
  });
  refresh();
  return { ok: true, id: itemId };
}

export async function saveReturn(formData: FormData): Promise<ActionResult> {
  const access = await guard("retornos");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const patient = await patientInClinic(access.ctx.clinic.id, str(formData, "patientId"));
  if (!patient) return { ok: false, error: "Paciente não encontrado." };
  const dueDate = toIsoDate(str(formData, "dueDate"));
  const reason = str(formData, "reason");
  if (!dueDate || reason.length < 3) return { ok: false, error: "Informe a data e o motivo do retorno." };
  const id = crypto.randomUUID();
  await db.insert(schema.returns).values({
    id,
    clinicId: access.ctx.clinic.id,
    patientId: patient.id,
    professionalId: str(formData, "professionalId") || null,
    dueDate,
    reason,
    status: "pendente",
    notes: str(formData, "notes") || null,
  });
  refresh();
  return { ok: true, id };
}

export async function contactReturn(formData: FormData): Promise<ActionResult> {
  const access = await guard("retornos");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const id = str(formData, "id");
  const notes = str(formData, "notes");
  if (notes.length < 5) return { ok: false, error: "Registre como foi o contato." };
  const [row] = await db
    .select()
    .from(schema.returns)
    .where(and(eq(schema.returns.id, id), eq(schema.returns.clinicId, access.ctx.clinic.id)))
    .limit(1);
  if (!row) return { ok: false, error: "Retorno não encontrado." };
  await db.update(schema.returns).set({ status: "contactado", notes }).where(eq(schema.returns.id, id));
  refresh();
  return { ok: true, id };
}

export async function saveChart(patientId: string, chart: Record<string, unknown>): Promise<ActionResult> {
  const fallback = await guard("clinico");
  if (!fallback.ctx?.clinic) return { ok: false, error: fallback.error ?? "Faça login para continuar." };
  if (!fallback.ctx.clinic.odontogramEnabled) {
    return { ok: false, error: "O odontograma não está ativo nesta especialidade." };
  }
  const patient = await patientInClinic(fallback.ctx.clinic.id, patientId);
  if (!patient) return { ok: false, error: "Paciente não encontrado nesta clínica." };
  const [existing] = await db.select().from(schema.odontograms).where(eq(schema.odontograms.patientId, patientId)).limit(1);
  if (existing) {
    await db.update(schema.odontograms).set({ chart, updatedAt: new Date() }).where(eq(schema.odontograms.id, existing.id));
  } else {
    await db.insert(schema.odontograms).values({
      id: crypto.randomUUID(),
      clinicId: fallback.ctx.clinic.id,
      patientId,
      chart,
      updatedAt: new Date(),
    });
  }
  refresh();
  return { ok: true, id: patientId };
}
