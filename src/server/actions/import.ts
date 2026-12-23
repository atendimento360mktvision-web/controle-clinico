"use server";

import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { todayISO } from "@/lib/format";
import { codeLabel, parseVisitReport, visitKindFor } from "@/lib/visit-report";
import { coarseType } from "@/lib/visit-kinds";
import { writeAudit } from "../audit";
import { guard, refresh, type ActionResult } from "../guard";

const PLACEHOLDER_PROFESSIONAL = "Profissional não informado";
const IMPORT_TAG = "Importado do relatório";

function money(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/**
 * Importa o relatório de visitas (XML) para a clínica atual: pacientes pelo número
 * do prontuário, atendimentos na agenda e valores pagos como recebidos no caixa.
 * Pode ser enviado de novo: o que já foi importado não é duplicado.
 */
export async function importVisitReport(formData: FormData): Promise<ActionResult> {
  const access = await guard("auditoria");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const clinic = access.ctx.clinic;
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Escolha o arquivo XML do relatório." };
  if (file.size > 5 * 1024 * 1024) return { ok: false, error: "Arquivo grande demais (máximo 5 MB)." };
  const parsed = parseVisitReport(await file.text());
  if (!parsed.rows.length) return { ok: false, error: parsed.errors[0] ?? "Nenhum atendimento encontrado no arquivo." };

  const today = todayISO();

  // Profissional: usa o único ativo, senão um provisório para reatribuir depois.
  const professionals = await db.select().from(schema.professionals).where(and(eq(schema.professionals.clinicId, clinic.id), eq(schema.professionals.active, true)));
  let professional = professionals.length === 1 ? professionals[0] : professionals.find((item) => item.name === PLACEHOLDER_PROFESSIONAL);
  if (!professional) {
    [professional] = await db
      .insert(schema.professionals)
      .values({ id: crypto.randomUUID(), clinicId: clinic.id, name: PLACEHOLDER_PROFESSIONAL, specialty: clinic.specialties[0] ?? "clinica_geral", color: "#64748B" })
      .returning();
  }
  // Horário de atendimento tirado do próprio relatório (dias da semana e faixa de horário usados).
  const hours = await db.select().from(schema.professionalHours).where(eq(schema.professionalHours.professionalId, professional.id));
  const timed = parsed.rows.filter((row) => row.time);
  if (!hours.length && timed.length) {
    const minutes = timed.map((row) => Number(row.time!.slice(0, 2)) * 60 + Number(row.time!.slice(3, 5)));
    const startMin = Math.floor(Math.min(...minutes) / 30) * 30;
    const endMin = Math.ceil((Math.max(...minutes) + 30) / 30) * 30;
    const weekdays = [...new Set(parsed.rows.map((row) => new Date(`${row.date}T12:00:00-03:00`).getUTCDay()))].sort();
    await db.insert(schema.professionalHours).values(weekdays.map((weekday) => ({ id: crypto.randomUUID(), professionalId: professional!.id, weekday, startMin, endMin })));
  }

  // Procedimentos e preços: cada combinação de siglas que teve pagamento vira um item do catálogo,
  // com o valor mais cobrado no relatório.
  const catalog = await db.select().from(schema.catalogItems).where(eq(schema.catalogItems.clinicId, clinic.id));
  const priceByCombo = new Map<string, Map<number, number>>();
  for (const row of parsed.rows.filter((item) => item.paidCents > 0)) {
    const name = row.codes.map(codeLabel).join(" + ");
    const counts = priceByCombo.get(name) ?? new Map<number, number>();
    counts.set(row.paidCents, (counts.get(row.paidCents) ?? 0) + 1);
    priceByCombo.set(name, counts);
  }
  for (const [name, counts] of priceByCombo) {
    if (catalog.some((item) => item.name.toLowerCase() === name.toLowerCase())) continue;
    const priceCents = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
    await db.insert(schema.catalogItems).values({ id: crypto.randomUUID(), clinicId: clinic.id, name, specialty: clinic.specialties[0] ?? "clinica_geral", priceCents, durationMin: 30 });
  }

  // Conta para os recebimentos.
  const accounts = await db.select().from(schema.bankAccounts).where(and(eq(schema.bankAccounts.clinicId, clinic.id), eq(schema.bankAccounts.active, true)));
  let account = accounts.find((item) => item.kind === "caixa") ?? accounts[0];
  if (!account && parsed.rows.some((row) => row.paidCents > 0)) {
    [account] = await db.insert(schema.bankAccounts).values({ id: crypto.randomUUID(), clinicId: clinic.id, name: "Caixa da clínica", kind: "caixa" }).returning();
  }

  // Tabelas de apoio: uma entrada por sigla e a forma de pagamento "Não informada".
  const lists = await db.select().from(schema.clinicLists).where(eq(schema.clinicLists.clinicId, clinic.id));
  const codes = [...new Set(parsed.rows.flatMap((row) => row.codes))];
  for (const code of codes) {
    if (!lists.some((item) => item.kind === "tipo" && item.name === codeLabel(code))) {
      await db.insert(schema.clinicLists).values({ id: crypto.randomUUID(), clinicId: clinic.id, kind: "tipo", name: codeLabel(code), detail: `Sigla ${code} no relatório importado` });
    }
  }
  if (!lists.some((item) => item.kind === "pagamento" && item.name === "Não informada")) {
    await db.insert(schema.clinicLists).values({ id: crypto.randomUUID(), clinicId: clinic.id, kind: "pagamento", name: "Não informada", detail: "Pagamentos importados sem a forma de pagamento" });
  }

  const existingPatients = await db.select().from(schema.patients).where(eq(schema.patients.clinicId, clinic.id));
  const byChart = new Map(existingPatients.filter((item) => item.chartNumber).map((item) => [item.chartNumber!, item]));
  const existingAppointments = await db
    .select({ patientId: schema.appointments.patientId, startAt: schema.appointments.startAt, notes: schema.appointments.notes })
    .from(schema.appointments)
    .where(eq(schema.appointments.clinicId, clinic.id));
  const seen = new Set(existingAppointments.map((item) => `${item.patientId}|${item.startAt.toISOString()}|${item.notes ?? ""}`));

  let newPatients = 0;
  let newAppointments = 0;
  let skipped = 0;
  let receivedCents = 0;

  for (const row of parsed.rows) {
    let patient = byChart.get(row.chart);
    if (!patient) {
      [patient] = await db
        .insert(schema.patients)
        .values({ id: crypto.randomUUID(), clinicId: clinic.id, fullName: row.name, city: row.city || null, chartNumber: row.chart, notes: `${IMPORT_TAG} de visitas.` })
        .returning();
      byChart.set(row.chart, patient);
      newPatients += 1;
    } else if (!patient.city && row.city) {
      await db.update(schema.patients).set({ city: row.city }).where(eq(schema.patients.id, patient.id));
    }

    const time = row.time ?? "12:00";
    const startAt = new Date(`${row.date}T${time}:00-03:00`);
    const endAt = new Date(startAt.getTime() + 30 * 60 * 1000);
    const labels = row.codes.map(codeLabel);
    const notes = `${IMPORT_TAG}: ${row.rawCode}${row.time ? "" : " (horário não informado)"}`;
    const key = `${patient.id}|${startAt.toISOString()}|${notes}`;
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);
    const visitKind = visitKindFor(row.codes);
    const appointmentId = crypto.randomUUID();
    await db.insert(schema.appointments).values({
      id: appointmentId,
      clinicId: clinic.id,
      patientId: patient.id,
      professionalId: professional.id,
      startAt,
      endAt,
      type: coarseType(visitKind),
      visitKind,
      status: row.date < today ? "concluido" : "agendado",
      notes,
    });
    if (labels.length) {
      await db.insert(schema.appointmentProcedures).values(labels.map((name) => ({ id: crypto.randomUUID(), appointmentId, name })));
    }
    newAppointments += 1;

    if (row.paidCents > 0) {
      const paymentId = crypto.randomUUID();
      await db.insert(schema.payments).values({
        id: paymentId,
        clinicId: clinic.id,
        patientId: patient.id,
        appointmentId,
        amountCents: row.paidCents,
        method: "nao_informado",
        status: "recebido",
        dueDate: row.date,
        paidAt: new Date(`${row.date}T12:00:00-03:00`),
        notes: `${labels.join(" + ")} (${row.rawCode})`,
        bankAccountId: account?.id ?? null,
      });
      if (account) {
        await db.insert(schema.bankMoves).values({
          id: crypto.randomUUID(),
          clinicId: clinic.id,
          accountId: account.id,
          kind: "entrada",
          amountCents: row.paidCents,
          occurredOn: row.date,
          description: `Recebimento: ${patient.fullName} (${row.rawCode})`,
          paymentId,
        });
      }
      receivedCents += row.paidCents;
    }
    if (row.dueCents > row.paidCents) {
      await db.insert(schema.payments).values({
        id: crypto.randomUUID(),
        clinicId: clinic.id,
        patientId: patient.id,
        appointmentId,
        amountCents: row.dueCents - row.paidCents,
        method: "nao_informado",
        status: "pendente",
        dueDate: row.date,
        notes: `Saldo de ${labels.join(" + ")} (${row.rawCode})`,
      });
    }
  }

  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "importacao.relatorio",
    entity: "importacao",
    entityId: file.name,
    summary: `Relatório importado: ${newPatients} pacientes novos, ${newAppointments} atendimentos, ${money(receivedCents)} recebidos.`,
  });
  refresh();
  const parts = [
    `${newPatients} paciente(s) novo(s)`,
    `${newAppointments} atendimento(s) na agenda`,
    `${money(receivedCents)} lançados como recebidos`,
  ];
  if (skipped) parts.push(`${skipped} linha(s) que já estavam no sistema foram ignoradas`);
  if (parsed.totalCents !== null && skipped === 0 && parsed.totalCents !== receivedCents) parts.push(`atenção: o total do relatório é ${money(parsed.totalCents)}`);
  if (parsed.errors.length) parts.push(`${parsed.errors.length} linha(s) com erro`);
  return { ok: true, message: `Importação concluída: ${parts.join(", ")}.` };
}
