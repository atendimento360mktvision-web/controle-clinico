"use server";

import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { parseClinicDateTime, todayISO, zonedParts } from "@/lib/format";
import { intervalsOverlap } from "@/lib/rules";
import { writeAudit } from "../audit";
import { guard, patientInClinic, refresh, type ActionResult } from "../guard";

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function minutes(formData: FormData, key: string, fallback: number) {
  const value = Number(str(formData, key));
  return Number.isFinite(value) && value >= 10 && value <= 12 * 60 ? Math.round(value) : fallback;
}

async function loadCase(clinicId: string, id: string) {
  const [row] = await db
    .select()
    .from(schema.surgeryCases)
    .where(and(eq(schema.surgeryCases.id, id), eq(schema.surgeryCases.clinicId, clinicId)))
    .limit(1);
  return row ?? null;
}

async function professionalInClinic(clinicId: string, id: string) {
  if (!id) return null;
  const [row] = await db
    .select()
    .from(schema.professionals)
    .where(and(eq(schema.professionals.id, id), eq(schema.professionals.clinicId, clinicId)))
    .limit(1);
  return row ?? null;
}

// Cirurgia e retorno podem cair fora do expediente do consultório (hospital, sábado), então só
// conferimos se o profissional já tem outro atendimento no mesmo horário.
async function overlapError(clinicId: string, professionalId: string, start: Date, end: Date, ignoreId?: string) {
  const rows = await db
    .select()
    .from(schema.appointments)
    .where(and(eq(schema.appointments.clinicId, clinicId), eq(schema.appointments.professionalId, professionalId)));
  const hit = rows.find(
    (row) => row.id !== ignoreId && !["cancelado", "faltou"].includes(row.status) && intervalsOverlap(start, end, row.startAt, row.endAt),
  );
  return hit ? "Este profissional já tem atendimento neste horário." : null;
}

function futureStart(formData: FormData, key: string, label: string): { start: Date } | { error: string } {
  const raw = str(formData, key);
  const start = parseClinicDateTime(raw);
  if (!start) return { error: `Informe a data e a hora ${label}.` };
  return { start };
}

export async function addSurgeryInterest(formData: FormData): Promise<ActionResult> {
  const access = await guard("fluxo");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const patient = await patientInClinic(clinic.id, str(formData, "patientId"));
  if (!patient) return { ok: false, error: "Escolha o paciente." };
  const [open] = await db
    .select()
    .from(schema.surgeryCases)
    .where(and(
      eq(schema.surgeryCases.clinicId, clinic.id),
      eq(schema.surgeryCases.patientId, patient.id),
      inArray(schema.surgeryCases.status, ["interesse", "marcada"]),
    ))
    .limit(1);
  if (open) return { ok: false, error: "Este paciente já está no quadro de cirurgias." };
  const professional = await professionalInClinic(clinic.id, str(formData, "professionalId"));
  const id = crypto.randomUUID();
  await db.insert(schema.surgeryCases).values({
    id,
    clinicId: clinic.id,
    patientId: patient.id,
    professionalId: professional?.id ?? null,
    procedureName: str(formData, "procedureName") || null,
    status: "interesse",
    notes: str(formData, "notes") || null,
  });
  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "cirurgia.interesse",
    entity: "cirurgia",
    entityId: id,
    summary: "Paciente marcado com interesse em cirurgia.",
  });
  refresh();
  return { ok: true, id, message: `${patient.fullName} entrou em Interesse em cirurgia.` };
}

export async function scheduleSurgery(formData: FormData): Promise<ActionResult> {
  const access = await guard("fluxo");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const row = await loadCase(clinic.id, str(formData, "caseId"));
  if (!row || !["interesse", "marcada"].includes(row.status)) return { ok: false, error: "Cirurgia não encontrada." };
  const when = futureStart(formData, "start", "da cirurgia");
  if ("error" in when) return { ok: false, error: when.error };
  const end = new Date(when.start.getTime() + minutes(formData, "durationMin", 180) * 60000);
  const professional = await professionalInClinic(clinic.id, str(formData, "professionalId") || row.professionalId || "");
  if (!professional) return { ok: false, error: "Escolha o cirurgião." };
  const procedureName = str(formData, "procedureName") || row.procedureName;
  if (!procedureName) return { ok: false, error: "Escolha a cirurgia." };
  const clash = await overlapError(clinic.id, professional.id, when.start, end, row.surgeryAppointmentId ?? undefined);
  if (clash) return { ok: false, error: clash };
  let appointmentId = row.surgeryAppointmentId;
  const [existing] = appointmentId
    ? await db.select().from(schema.appointments).where(eq(schema.appointments.id, appointmentId)).limit(1)
    : [];
  if (existing && existing.status !== "cancelado") {
    await db
      .update(schema.appointments)
      .set({ startAt: when.start, endAt: end, professionalId: professional.id, notes: `Cirurgia: ${procedureName}`, updatedAt: new Date() })
      .where(eq(schema.appointments.id, existing.id));
  } else {
    appointmentId = crypto.randomUUID();
    await db.insert(schema.appointments).values({
      id: appointmentId,
      clinicId: clinic.id,
      patientId: row.patientId,
      professionalId: professional.id,
      roomId: null,
      startAt: when.start,
      endAt: end,
      type: "procedimento",
      visitKind: "procedimento_cirurgico",
      status: "agendado",
      notes: `Cirurgia: ${procedureName}`,
      absenceContact: null,
      surgeryCaseId: row.id,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
  await db
    .update(schema.surgeryCases)
    .set({ status: "marcada", surgeryAppointmentId: appointmentId, professionalId: professional.id, procedureName, updatedAt: new Date() })
    .where(eq(schema.surgeryCases.id, row.id));
  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "cirurgia.marcar",
    entity: "cirurgia",
    entityId: row.id,
    summary: `Cirurgia marcada: ${procedureName}.`,
  });
  refresh();
  return { ok: true, id: row.id, message: "Cirurgia marcada. Ela também aparece na agenda." };
}

export async function unscheduleSurgery(formData: FormData): Promise<ActionResult> {
  const access = await guard("fluxo");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const row = await loadCase(clinic.id, str(formData, "caseId"));
  if (!row || row.status !== "marcada") return { ok: false, error: "Cirurgia não encontrada." };
  if (row.surgeryAppointmentId) {
    await db
      .update(schema.appointments)
      .set({ status: "cancelado", updatedAt: new Date() })
      .where(and(eq(schema.appointments.id, row.surgeryAppointmentId), eq(schema.appointments.clinicId, clinic.id)));
  }
  await db
    .update(schema.surgeryCases)
    .set({ status: "interesse", surgeryAppointmentId: null, updatedAt: new Date() })
    .where(eq(schema.surgeryCases.id, row.id));
  refresh();
  return { ok: true, id: row.id, message: "Cirurgia desmarcada. O paciente voltou para Interesse em cirurgia." };
}

export async function markSurgeryDone(formData: FormData): Promise<ActionResult> {
  const access = await guard("fluxo");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const row = await loadCase(clinic.id, str(formData, "caseId"));
  if (!row || row.status !== "marcada" || !row.surgeryAppointmentId) return { ok: false, error: "Cirurgia não encontrada." };
  const [surgery] = await db
    .select()
    .from(schema.appointments)
    .where(and(eq(schema.appointments.id, row.surgeryAppointmentId), eq(schema.appointments.clinicId, clinic.id)))
    .limit(1);
  if (!surgery) return { ok: false, error: "A cirurgia não está mais na agenda. Marque de novo." };
  if (zonedParts(surgery.startAt).isoDate > todayISO()) {
    return { ok: false, error: "A cirurgia ainda não aconteceu. Registre como realizada no dia dela ou depois." };
  }
  const when = futureStart(formData, "returnStart", "do retorno");
  if ("error" in when) return { ok: false, error: when.error };
  if (when.start <= surgery.startAt) return { ok: false, error: "O retorno precisa ser depois da cirurgia." };
  const end = new Date(when.start.getTime() + minutes(formData, "returnDurationMin", 30) * 60000);
  const professionalId = str(formData, "professionalId") || surgery.professionalId;
  const professional = await professionalInClinic(clinic.id, professionalId);
  if (!professional) return { ok: false, error: "Escolha quem atende o retorno." };
  const clash = await overlapError(clinic.id, professional.id, when.start, end);
  if (clash) return { ok: false, error: clash };
  await db.update(schema.appointments).set({ status: "concluido", updatedAt: new Date() }).where(eq(schema.appointments.id, surgery.id));
  const linked = await db.select().from(schema.appointmentProcedures).where(eq(schema.appointmentProcedures.appointmentId, surgery.id));
  if (!linked.length && row.procedureName) {
    await db.insert(schema.appointmentProcedures).values({ id: crypto.randomUUID(), appointmentId: surgery.id, budgetItemId: null, name: row.procedureName });
  }
  await db.insert(schema.appointments).values({
    id: crypto.randomUUID(),
    clinicId: clinic.id,
    patientId: row.patientId,
    professionalId: professional.id,
    roomId: null,
    startAt: when.start,
    endAt: end,
    type: "retorno",
    visitKind: "avulso_retorno",
    status: "agendado",
    notes: "Retorno pós-cirúrgico.",
    absenceContact: null,
    surgeryCaseId: row.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  await db
    .update(schema.surgeryCases)
    .set({ status: "realizada", performedOn: zonedParts(surgery.startAt).isoDate, updatedAt: new Date() })
    .where(eq(schema.surgeryCases.id, row.id));
  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "cirurgia.realizada",
    entity: "cirurgia",
    entityId: row.id,
    summary: "Cirurgia realizada e retorno marcado.",
  });
  refresh();
  return { ok: true, id: row.id, message: "Cirurgia registrada como realizada e retorno marcado na agenda." };
}

export async function scheduleSurgeryReturn(formData: FormData): Promise<ActionResult> {
  const access = await guard("fluxo");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const row = await loadCase(clinic.id, str(formData, "caseId"));
  if (!row || row.status !== "realizada") return { ok: false, error: "Paciente não está no pós-operatório." };
  const when = futureStart(formData, "returnStart", "do retorno");
  if ("error" in when) return { ok: false, error: when.error };
  if (when.start <= new Date()) return { ok: false, error: "O retorno precisa ser no futuro." };
  const end = new Date(when.start.getTime() + minutes(formData, "returnDurationMin", 30) * 60000);
  const professional = await professionalInClinic(clinic.id, str(formData, "professionalId") || row.professionalId || "");
  if (!professional) return { ok: false, error: "Escolha quem atende o retorno." };
  const clash = await overlapError(clinic.id, professional.id, when.start, end);
  if (clash) return { ok: false, error: clash };
  await db.insert(schema.appointments).values({
    id: crypto.randomUUID(),
    clinicId: clinic.id,
    patientId: row.patientId,
    professionalId: professional.id,
    roomId: null,
    startAt: when.start,
    endAt: end,
    type: "retorno",
    visitKind: "avulso_retorno",
    status: "agendado",
    notes: "Retorno pós-cirúrgico.",
    absenceContact: null,
    surgeryCaseId: row.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  refresh();
  return { ok: true, id: row.id, message: "Novo retorno marcado na agenda." };
}

export async function finishSurgeryCase(formData: FormData): Promise<ActionResult> {
  const access = await guard("fluxo");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const row = await loadCase(clinic.id, str(formData, "caseId"));
  if (!row || row.status !== "realizada") return { ok: false, error: "Paciente não está no pós-operatório." };
  await db
    .update(schema.surgeryCases)
    .set({ status: "concluido", finishedOn: todayISO(), updatedAt: new Date() })
    .where(eq(schema.surgeryCases.id, row.id));
  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "cirurgia.concluir",
    entity: "cirurgia",
    entityId: row.id,
    summary: "Paciente concluído no pós-operatório.",
  });
  refresh();
  return { ok: true, id: row.id, message: "Paciente concluído. Ele continua na lista de aniversariantes." };
}

export async function removeSurgeryInterest(formData: FormData): Promise<ActionResult> {
  const access = await guard("fluxo");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Faça login para continuar." };
  const clinic = access.ctx.clinic;
  const row = await loadCase(clinic.id, str(formData, "caseId"));
  if (!row || row.status !== "interesse") return { ok: false, error: "Só sai do quadro quem ainda está em Interesse em cirurgia." };
  await db.update(schema.surgeryCases).set({ status: "cancelado", updatedAt: new Date() }).where(eq(schema.surgeryCases.id, row.id));
  refresh();
  return { ok: true, id: row.id, message: "Paciente retirado do quadro de cirurgias." };
}
