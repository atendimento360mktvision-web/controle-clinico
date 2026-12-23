"use server";

import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { todayISO } from "@/lib/format";
import { codeLabel, parseLabels, parseVisitReport, tidyName, visitKindFor } from "@/lib/visit-report";
import { coarseType } from "@/lib/visit-kinds";
import { MONTHS_PT, expenseCategory, matchPatient, normalizeText, parseMonthlySheet, type SheetCell } from "@/lib/monthly-sheet";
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
  const labels = parseLabels(String(formData.get("labels") ?? ""));
  const parsed = parseVisitReport(await file.text(), labels);
  if (!parsed.rows.length) return { ok: false, error: parsed.errors[0] ?? "Nenhum atendimento encontrado no arquivo." };

  const today = todayISO();

  // Profissional: o escolhido no formulário; sem escolha, o único ativo; senão um provisório.
  const professionals = await db.select().from(schema.professionals).where(and(eq(schema.professionals.clinicId, clinic.id), eq(schema.professionals.active, true)));
  const chosenId = String(formData.get("professionalId") ?? "");
  let professional = professionals.find((item) => item.id === chosenId)
    ?? (professionals.length === 1 ? professionals[0] : professionals.find((item) => item.name === PLACEHOLDER_PROFESSIONAL));
  const ruleCode = String(formData.get("ruleCode") ?? "").trim().toUpperCase().replace(/\s+/g, "");
  const ruleProfessional = ruleCode ? professionals.find((item) => item.id === String(formData.get("ruleProfessionalId") ?? "")) : undefined;
  if (!professional) {
    [professional] = await db
      .insert(schema.professionals)
      .values({ id: crypto.randomUUID(), clinicId: clinic.id, name: PLACEHOLDER_PROFESSIONAL, specialty: clinic.specialties[0] ?? "clinica_geral", color: "#64748B" })
      .returning();
  }
  // Horário de atendimento tirado do próprio relatório (dias da semana e faixa de horário usados).
  const hours = await db.select().from(schema.professionalHours).where(eq(schema.professionalHours.professionalId, professional.id));
  const timed = parsed.rows.filter((row) => row.time && !(ruleProfessional && row.rawCode === ruleCode));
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
    const name = row.codes.map((code) => codeLabel(code, labels)).join(" + ");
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
    if (!lists.some((item) => item.kind === "tipo" && item.name === codeLabel(code, labels))) {
      await db.insert(schema.clinicLists).values({ id: crypto.randomUUID(), clinicId: clinic.id, kind: "tipo", name: codeLabel(code, labels), detail: `Sigla ${code} no relatório importado` });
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
    const names = row.codes.map((code) => codeLabel(code, labels));
    const notes = `${IMPORT_TAG}: ${row.rawCode}${row.time ? "" : " (horário não informado)"}`;
    const key = `${patient.id}|${startAt.toISOString()}|${notes}`;
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);
    const visitKind = visitKindFor(row.codes, labels);
    const attendant = ruleProfessional && row.rawCode === ruleCode ? ruleProfessional : professional;
    const appointmentId = crypto.randomUUID();
    await db.insert(schema.appointments).values({
      id: appointmentId,
      clinicId: clinic.id,
      patientId: patient.id,
      professionalId: attendant.id,
      startAt,
      endAt,
      type: coarseType(visitKind),
      visitKind,
      status: row.date < today ? "concluido" : "agendado",
      notes,
    });
    if (names.length) {
      await db.insert(schema.appointmentProcedures).values(names.map((name) => ({ id: crypto.randomUUID(), appointmentId, name })));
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
        notes: `${names.join(" + ")} (${row.rawCode})`,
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
        notes: `Saldo de ${names.join(" + ")} (${row.rawCode})`,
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

const SHEET_TAG = "Fechamento";

/**
 * Importa uma aba (um mês) da planilha "Receita e Despesa": receitas avulsas entram no caixa,
 * faturamento por paciente entra como recebido no cadastro do paciente, hospital, anestesia e
 * despesas do mês entram como contas pagas. Reenviar o mesmo mês não duplica.
 */
export async function importMonthlySheet(formData: FormData): Promise<ActionResult> {
  const access = await guard("auditoria");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const clinic = access.ctx.clinic;
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Escolha a planilha (.xlsx)." };
  if (file.size > 10 * 1024 * 1024) return { ok: false, error: "Planilha grande demais (máximo 10 MB)." };
  const monthIndex = Number(formData.get("month") ?? -1);
  const year = Number(formData.get("year") ?? 0);
  if (!(monthIndex >= 0 && monthIndex < 12) || year < 2000 || year > 2100) return { ok: false, error: "Escolha o mês e o ano." };

  const { default: readXlsxFile } = await import("read-excel-file/node");
  let sheets: { sheet: string; data: SheetCell[][] }[];
  try {
    sheets = (await readXlsxFile(Buffer.from(await file.arrayBuffer()))) as unknown as { sheet: string; data: SheetCell[][] }[];
  } catch {
    return { ok: false, error: "Não consegui ler a planilha. Envie no formato .xlsx." };
  }
  const wanted = normalizeText(MONTHS_PT[monthIndex]);
  const sheet = sheets.find((item) => normalizeText(item.sheet).startsWith(wanted));
  if (!sheet) return { ok: false, error: `A planilha não tem a aba ${MONTHS_PT[monthIndex]}. Abas encontradas: ${sheets.map((item) => item.sheet).join(", ")}.` };
  const parsed = parseMonthlySheet(sheet.data);
  if (!parsed.revenues.length && !parsed.patients.length && !parsed.expenses.length) return { ok: false, error: parsed.errors[0] ?? "A aba está vazia." };

  const month = String(monthIndex + 1).padStart(2, "0");
  const first = `${year}-${month}-01`;
  const last = new Date(Date.UTC(year, monthIndex + 1, 0)).toISOString().slice(0, 10);
  const today = todayISO();
  const refDate = today < last ? (today < first ? first : today) : last;
  const tag = `[${SHEET_TAG} ${year}-${month}]`;

  const accounts = await db.select().from(schema.bankAccounts).where(and(eq(schema.bankAccounts.clinicId, clinic.id), eq(schema.bankAccounts.active, true)));
  let account = accounts.find((item) => item.kind === "caixa") ?? accounts[0];
  if (!account) {
    [account] = await db.insert(schema.bankAccounts).values({ id: crypto.randomUUID(), clinicId: clinic.id, name: "Caixa da clínica", kind: "caixa" }).returning();
  }

  const moves = await db.select({ description: schema.bankMoves.description }).from(schema.bankMoves).where(eq(schema.bankMoves.clinicId, clinic.id));
  const payablesNow = await db.select({ description: schema.payables.description }).from(schema.payables).where(eq(schema.payables.clinicId, clinic.id));
  const paymentsNow = await db.select({ notes: schema.payments.notes }).from(schema.payments).where(eq(schema.payments.clinicId, clinic.id));
  const done = new Set([...moves.map((item) => item.description), ...payablesNow.map((item) => item.description), ...paymentsNow.map((item) => item.notes ?? "")]);

  let revenueCents = 0;
  let expenseCents = 0;
  let skipped = 0;
  let newPatients = 0;
  const unmatched: string[] = [];

  // Receitas sem paciente (ex.: cirurgias de outra unidade): entrada direta no caixa.
  for (const item of parsed.revenues) {
    const description = `Receita: ${item.label} ${tag}`;
    if (done.has(description)) { skipped += 1; continue; }
    await db.insert(schema.bankMoves).values({ id: crypto.randomUUID(), clinicId: clinic.id, accountId: account.id, kind: "entrada", amountCents: item.cents, occurredOn: refDate, description });
    revenueCents += item.cents;
  }

  // Faturamento por paciente: recebimento no cadastro, com data da cirurgia quando a agenda tiver.
  const patients = await db.select().from(schema.patients).where(eq(schema.patients.clinicId, clinic.id));
  const appointments = await db
    .select({ patientId: schema.appointments.patientId, startAt: schema.appointments.startAt, visitKind: schema.appointments.visitKind })
    .from(schema.appointments)
    .where(eq(schema.appointments.clinicId, clinic.id));
  for (const item of parsed.patients) {
    let patient = matchPatient(item.name, patients);
    if (!patient) {
      [patient] = await db.insert(schema.patients).values({ id: crypto.randomUUID(), clinicId: clinic.id, fullName: tidyName(item.name), notes: `Cadastrado pela planilha de fechamento ${month}/${year}; conferir os dados.` }).returning();
      patients.push(patient);
      newPatients += 1;
      unmatched.push(patient.fullName);
    }
    const inMonth = appointments
      .filter((appointment) => appointment.patientId === patient!.id)
      .map((appointment) => ({ ...appointment, iso: new Date(appointment.startAt.getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10) }))
      .filter((appointment) => appointment.iso >= first && appointment.iso <= last)
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
    const surgery = inMonth.find((appointment) => appointment.visitKind === "procedimento_cirurgico");
    const date = surgery?.iso ?? refDate;
    const notes = `Cirurgia: faturamento ${tag}`;
    if (paymentsNow.some((row) => row.notes === `${notes} ${patient!.id}`)) { skipped += 1; continue; }
    const paymentId = crypto.randomUUID();
    await db.insert(schema.payments).values({
      id: paymentId, clinicId: clinic.id, patientId: patient.id, amountCents: item.revenueCents, method: "nao_informado",
      status: "recebido", dueDate: date, paidAt: new Date(`${date}T12:00:00-03:00`), notes: `${notes} ${patient.id}`, bankAccountId: account.id,
    });
    await db.insert(schema.bankMoves).values({ id: crypto.randomUUID(), clinicId: clinic.id, accountId: account.id, kind: "entrada", amountCents: item.revenueCents, occurredOn: date, description: `Recebimento: cirurgia de ${patient.fullName} ${tag}`, paymentId });
    revenueCents += item.revenueCents;
    for (const [supplier, value] of [["Hospital", item.hospitalCents], ["Anestesista", item.anesthesiaCents]] as const) {
      if (!value) continue;
      const description = `${supplier}: cirurgia de ${patient.fullName} ${tag}`;
      if (done.has(description)) continue;
      const payableId = crypto.randomUUID();
      await db.insert(schema.payables).values({ id: payableId, clinicId: clinic.id, supplier, category: "cirurgias", description, amountCents: value, dueDate: date, status: "pago", paidAt: new Date(`${date}T12:00:00-03:00`), method: "nao_informado", bankAccountId: account.id });
      await db.insert(schema.bankMoves).values({ id: crypto.randomUUID(), clinicId: clinic.id, accountId: account.id, kind: "saida", amountCents: value, occurredOn: date, description: `Pagamento: ${description}`, payableId });
      expenseCents += value;
    }
  }

  // Despesas do mês.
  for (const item of parsed.expenses) {
    const description = `${item.label} ${tag}`;
    if (done.has(description)) { skipped += 1; continue; }
    const payableId = crypto.randomUUID();
    await db.insert(schema.payables).values({ id: payableId, clinicId: clinic.id, category: expenseCategory(item.label), description, amountCents: item.cents, dueDate: refDate, status: "pago", paidAt: new Date(`${refDate}T12:00:00-03:00`), method: "nao_informado", bankAccountId: account.id });
    await db.insert(schema.bankMoves).values({ id: crypto.randomUUID(), clinicId: clinic.id, accountId: account.id, kind: "saida", amountCents: item.cents, occurredOn: refDate, description: `Pagamento: ${description}`, payableId });
    expenseCents += item.cents;
  }

  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "importacao.fechamento",
    entity: "importacao",
    entityId: `${year}-${month}`,
    summary: `Fechamento ${month}/${year} importado: ${money(revenueCents)} em receitas e ${money(expenseCents)} em despesas.`,
  });
  refresh();
  const parts = [`${money(revenueCents)} em receitas`, `${money(expenseCents)} em despesas pagas`];
  if (newPatients) parts.push(`${newPatients} paciente(s) cadastrado(s) por não estarem no sistema (${unmatched.join(", ")})`);
  if (skipped) parts.push(`${skipped} lançamento(s) que já estavam no sistema foram ignorados`);
  if (parsed.errors.length) parts.push(`atenção: ${parsed.errors.join(" ")}`);
  return { ok: true, message: `Fechamento de ${MONTHS_PT[monthIndex].toLowerCase()}/${year} importado: ${parts.join(", ")}.` };
}
