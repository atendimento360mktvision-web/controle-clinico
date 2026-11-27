import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { can, seesRevenue } from "@/lib/permissions";
import { ORIGIN_LABEL, type Origin } from "@/lib/constants";
import { addDaysISO, clinicParts, todayISO } from "@/lib/format";
import { loadBundle } from "@/server/queries";

export type GestaoFilters = {
  aba: "geral" | "aquisicao" | "producao";
  dias: number;
  mes: string;
  prof: string;
  sala: string;
  funil: "funis" | "conversoes" | "indicacoes";
  etapa: string;
  ordem: string;
  visao: string;
};

export function readFilters(params: Record<string, string | undefined>): GestaoFilters {
  const dias = [15, 30, 60, 90, 120].includes(Number(params.dias)) ? Number(params.dias) : 30;
  return {
    aba: params.aba === "aquisicao" ? "aquisicao" : params.aba === "producao" ? "producao" : "geral",
    dias,
    mes: /^\d{4}-\d{2}$/.test(params.mes ?? "") ? params.mes! : "",
    prof: params.prof ?? "",
    sala: params.sala ?? "",
    funil: params.funil === "conversoes" || params.funil === "indicacoes" ? params.funil : "funis",
    etapa: params.etapa ?? "",
    ordem: params.ordem ?? "produzido",
    visao: params.visao === "situacao" || params.visao === "calor" ? params.visao : "cidades",
  };
}

function span(today: string, filters: GestaoFilters) {
  if (filters.mes) {
    const [year, month] = filters.mes.split("-").map(Number);
    const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    return { since: `${filters.mes}-01`, until: end < today ? end : today };
  }
  return { since: addDaysISO(today, -(filters.dias - 1)), until: today };
}

function inside(iso: string, since: string, until: string) {
  return iso >= since && iso <= until;
}

export type ProdRow = {
  id: string;
  name: string;
  color: string;
  attended: number;
  absences: number;
  producedCents: number;
  receivedCents: number;
  commissionCents: number;
  percent: number;
  basis: string;
};

export type RoomOcc = { id: string; name: string; color: string; hours: number; capacity: number; percent: number };

export type Step = { name: string; count: number; cents: number; prev: number; total: number; ids: string[] };

export async function loadGestao(params: Record<string, string | undefined>) {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role || !can(ctx.role, "gestao")) return null;
  const filters = readFilters(params);
  // Sem faturamento (profissional): só a própria produção.
  const own = !seesRevenue(ctx.role);
  if (own) {
    filters.aba = "producao";
    filters.prof = ctx.professional?.id ?? "__nenhum";
  }
  const bundle = await loadBundle(ctx.clinic.id);
  const deals = await db.select().from(schema.deals).where(and(eq(schema.deals.clinicId, ctx.clinic.id)));
  const today = todayISO();
  const { since, until } = span(today, filters);
  const inRange = (iso: string) => inside(iso, since, until);
  const people = bundle.professionals.filter((person) => person.active && (!filters.prof || person.id === filters.prof));
  const rooms = bundle.rooms.filter((room) => room.active);
  const roomOk = (roomId: string | null) => !filters.sala || roomId === filters.sala;

  const paymentOwner = (payment: (typeof bundle.payments)[number]) => {
    if (payment.appointmentId) {
      const visit = bundle.appointments.find((item) => item.id === payment.appointmentId);
      if (visit) return visit.professionalId;
    }
    if (payment.budgetId) {
      const budget = bundle.budgets.find((item) => item.id === payment.budgetId);
      if (budget?.professionalId) return budget.professionalId;
    }
    if (payment.contractId) {
      const contract = bundle.contracts.find((item) => item.id === payment.contractId);
      const budget = bundle.budgets.find((item) => item.id === contract?.budgetId);
      if (budget?.professionalId) return budget.professionalId;
    }
    return null;
  };

  const producedOf = new Map<string, number>();
  const seenItems = new Set<string>();
  for (const event of bundle.events) {
    if (event.status !== "realizado" || !inRange(event.occurredOn)) continue;
    const item = bundle.items.find((entry) => entry.id === event.budgetItemId);
    const visit = event.appointmentId ? bundle.appointments.find((entry) => entry.id === event.appointmentId) : null;
    if (!item || seenItems.has(item.id) || (visit && !roomOk(visit.roomId))) continue;
    seenItems.add(item.id);
    producedOf.set(event.professionalId, (producedOf.get(event.professionalId) ?? 0) + item.priceCents);
  }
  for (const link of bundle.links) {
    const visit = bundle.appointments.find((entry) => entry.id === link.appointmentId);
    const item = bundle.items.find((entry) => entry.id === link.budgetItemId);
    if (!visit || !item || item.status !== "realizado" || visit.status !== "concluido" || seenItems.has(item.id)) continue;
    if (!inRange(clinicParts(visit.startAt).isoDate) || !roomOk(visit.roomId)) continue;
    seenItems.add(item.id);
    producedOf.set(visit.professionalId, (producedOf.get(visit.professionalId) ?? 0) + item.priceCents);
  }

  const receivedOf = new Map<string, number>();
  for (const payment of bundle.payments) {
    if (payment.status !== "recebido") continue;
    const when = clinicParts(payment.paidAt ?? payment.createdAt).isoDate;
    if (!inRange(when)) continue;
    const visit = payment.appointmentId ? bundle.appointments.find((entry) => entry.id === payment.appointmentId) : null;
    if (filters.sala && (!visit || visit.roomId !== filters.sala)) continue;
    const owner = paymentOwner(payment);
    if (!owner) continue;
    receivedOf.set(owner, (receivedOf.get(owner) ?? 0) + payment.amountCents);
  }

  const rows: ProdRow[] = people.map((person) => {
    const visits = bundle.appointments.filter((item) => item.professionalId === person.id && item.type !== "compromisso" && roomOk(item.roomId) && inRange(clinicParts(item.startAt).isoDate));
    const attended = visits.filter((item) => item.status === "concluido").length;
    const absences = visits.filter((item) => item.status === "faltou").length;
    const producedCents = producedOf.get(person.id) ?? 0;
    const receivedCents = receivedOf.get(person.id) ?? 0;
    const base = person.commissionBasis === "produzido" ? producedCents : receivedCents;
    return {
      id: person.id,
      name: person.name,
      color: person.color,
      attended,
      absences,
      producedCents,
      receivedCents,
      commissionCents: Math.round(base * person.commissionPercent / 100),
      percent: person.commissionPercent,
      basis: person.commissionBasis === "produzido" ? "produzido" : "recebido",
    };
  });
  const order = filters.ordem;
  rows.sort((a, b) => {
    const key = order === "atendidos" ? "attended" : order === "faltas" ? "absences" : order === "recebido" ? "receivedCents" : order === "comissao" ? "commissionCents" : order === "nome" ? "name" : "producedCents";
    if (key === "name") return a.name.localeCompare(b.name, "pt");
    return (b[key] as number) - (a[key] as number);
  });

  const dayCount = Math.max(1, Math.round((Date.parse(`${until}T00:00:00Z`) - Date.parse(`${since}T00:00:00Z`)) / 86400000) + 1);
  let capacityMinutes = 0;
  for (let offset = 0; offset < dayCount; offset += 1) {
    const iso = addDaysISO(since, offset);
    if (iso > until) break;
    const weekday = new Date(`${iso}T12:00:00Z`).getUTCDay();
    for (const person of people) {
      for (const hour of bundle.hours.filter((item) => item.professionalId === person.id && item.weekday === weekday)) {
        capacityMinutes += Math.max(0, hour.endMin - hour.startMin);
      }
    }
  }
  const roomCapacity = rooms.length ? capacityMinutes / rooms.length : 0;
  const occupancy: RoomOcc[] = rooms.filter((room) => !filters.sala || room.id === filters.sala).map((room) => {
    const minutes = bundle.appointments.filter((item) => item.roomId === room.id && item.status !== "cancelado" && (!filters.prof || item.professionalId === filters.prof) && inRange(clinicParts(item.startAt).isoDate)).reduce((sum, item) => sum + Math.max(0, (item.endAt.getTime() - item.startAt.getTime()) / 60000), 0);
    const percent = roomCapacity ? Math.round((minutes / roomCapacity) * 100) : 0;
    return { id: room.id, name: room.name, color: room.color, hours: Math.round(minutes / 6) / 10, capacity: Math.round(roomCapacity / 6) / 10, percent };
  });

  const attendedTotal = rows.reduce((sum, row) => sum + row.attended, 0);
  const summary = {
    attended: attendedTotal,
    producedCents: rows.reduce((sum, row) => sum + row.producedCents, 0),
    receivedCents: rows.reduce((sum, row) => sum + row.receivedCents, 0),
    commissionCents: rows.reduce((sum, row) => sum + row.commissionCents, 0),
    ticketCents: attendedTotal ? Math.round(rows.reduce((sum, row) => sum + row.producedCents, 0) / attendedTotal) : 0,
    occupancy: occupancy.length ? Math.round(occupancy.reduce((sum, room) => sum + room.percent, 0) / occupancy.length) : 0,
  };

  const patients = bundle.patients;
  const windowPatients = patients.filter((patient) => inRange(clinicParts(patient.createdAt).isoDate));
  const cohort = new Set(windowPatients.map((patient) => patient.id));
  const visitInWindow = (patientId: string, status?: string) => bundle.appointments.some((item) => item.patientId === patientId && item.type !== "compromisso" && inRange(clinicParts(item.startAt).isoDate) && (!status || item.status === status));
  const scheduledIds = [...cohort].filter((id) => visitInWindow(id));
  const attendedIds = scheduledIds.filter((id) => visitInWindow(id, "concluido"));
  const quotedIds = attendedIds.filter((id) => bundle.budgets.some((item) => item.patientId === id && item.status !== "cancelado" && inRange(clinicParts(item.createdAt).isoDate)));
  const contractedIds = quotedIds.filter((id) => bundle.contracts.some((item) => item.patientId === id && inRange(clinicParts(item.createdAt).isoDate)));
  const paidIds = contractedIds.filter((id) => bundle.payments.some((item) => item.patientId === id && item.status === "recebido" && inRange(clinicParts(item.paidAt ?? item.createdAt).isoDate)));
  const visitValue = (ids: string[], onlyDone: boolean) => bundle.appointments.filter((item) => ids.includes(item.patientId) && item.type !== "compromisso" && inRange(clinicParts(item.startAt).isoDate) && (!onlyDone || item.status === "concluido")).reduce((sum, visit) => sum + bundle.links.filter((link) => link.appointmentId === visit.id).reduce((inner, link) => inner + (bundle.items.find((item) => item.id === link.budgetItemId)?.priceCents ?? 0), 0), 0);
  const budgetValue = (ids: string[]) => bundle.budgets.filter((budget) => ids.includes(budget.patientId) && budget.status !== "cancelado" && inRange(clinicParts(budget.createdAt).isoDate)).reduce((sum, budget) => sum + bundle.items.filter((item) => item.budgetId === budget.id && item.status !== "cancelado").reduce((inner, item) => inner + item.priceCents, 0), 0);
  const openBudgets = bundle.budgets.filter((item) => ["em_aberto", "aguardando_aprovacao"].includes(item.status) && inRange(clinicParts(item.createdAt).isoDate));
  const openDeals = deals.filter((deal) => deal.stage !== "fechado" && inRange(clinicParts(deal.createdAt).isoDate));
  const rawSteps = [
    { name: "Novos", ids: [...cohort], cents: budgetValue([...cohort]) },
    { name: "Agendamentos", ids: scheduledIds, cents: visitValue(scheduledIds, false) },
    { name: "Atendimentos", ids: attendedIds, cents: visitValue(attendedIds, true) },
    { name: "Orçamentos", ids: quotedIds, cents: budgetValue(quotedIds) },
    { name: "Contratos", ids: contractedIds, cents: bundle.contracts.filter((item) => contractedIds.includes(item.patientId) && inRange(clinicParts(item.createdAt).isoDate)).reduce((sum, item) => sum + item.totalCents, 0) },
    { name: "Financeiro", ids: paidIds, cents: bundle.payments.filter((item) => item.status === "recebido" && paidIds.includes(item.patientId) && inRange(clinicParts(item.paidAt ?? item.createdAt).isoDate)).reduce((sum, item) => sum + item.amountCents, 0) },
  ];
  const first = rawSteps[0]?.ids.length ?? 0;
  const steps: Step[] = rawSteps.map((step, index) => {
    const previous = index === 0 ? step.ids.length : rawSteps[index - 1].ids.length;
    return {
      name: step.name,
      count: step.ids.length,
      cents: step.cents,
      prev: previous ? Math.min(100, Math.round((step.ids.length / previous) * 100)) : 0,
      total: first ? Math.round((step.ids.length / first) * 100) : 0,
      ids: step.ids,
    };
  });
  const possibilityIds = [...new Set([
    ...openBudgets.map((item) => item.patientId),
    ...openDeals.map((deal) => deal.patientId).filter((id): id is string => Boolean(id)),
  ])];
  const negotiationIds = [...new Set([
    ...openBudgets.filter((item) => item.status === "aguardando_aprovacao").map((item) => item.patientId),
    ...openDeals.filter((deal) => deal.stage === "negociacao").map((deal) => deal.patientId).filter((id): id is string => Boolean(id)),
  ])];
  const possibilityCents = openBudgets.reduce((sum, budget) => sum + bundle.items.filter((item) => item.budgetId === budget.id && item.status !== "cancelado").reduce((inner, item) => inner + item.priceCents, 0), 0)
    + openDeals.reduce((sum, deal) => sum + deal.valueCents, 0);
  const negotiationCents = openBudgets.filter((item) => item.status === "aguardando_aprovacao").reduce((sum, budget) => sum + bundle.items.filter((item) => item.budgetId === budget.id && item.status !== "cancelado").reduce((inner, item) => inner + item.priceCents, 0), 0)
    + openDeals.filter((deal) => deal.stage === "negociacao").reduce((sum, deal) => sum + deal.valueCents, 0);
  const business: Step[] = [
    { name: "Possibilidades", count: possibilityIds.length, cents: possibilityCents, prev: 100, total: 100, ids: possibilityIds },
    {
      name: "Em Negociação",
      count: negotiationIds.length,
      cents: negotiationCents,
      prev: possibilityIds.length ? Math.min(100, Math.round((negotiationIds.length / possibilityIds.length) * 100)) : 0,
      total: possibilityIds.length ? Math.min(100, Math.round((negotiationIds.length / possibilityIds.length) * 100)) : 0,
      ids: negotiationIds,
    },
  ];

  const origins = (Object.keys(ORIGIN_LABEL) as Origin[]).map((origin) => {
    const group = windowPatients.filter((patient) => patient.origin === origin);
    const ids = group.map((patient) => patient.id);
    const done = ids.filter((id) => attendedIds.includes(id)).length;
    const signed = ids.filter((id) => contractedIds.includes(id)).length;
    return { origin, label: ORIGIN_LABEL[origin], count: ids.length, attended: done, contracted: signed, rate: ids.length ? Math.round((signed / ids.length) * 100) : 0, ids };
  }).filter((row) => row.count > 0);
  const byProfessional = people.map((person) => {
    const ids = [...new Set(bundle.appointments.filter((item) => item.professionalId === person.id && item.status === "concluido" && inRange(clinicParts(item.startAt).isoDate)).map((item) => item.patientId))];
    const signed = ids.filter((id) => contractedIds.includes(id)).length;
    return { id: person.id, name: person.name, count: ids.length, contracted: signed, rate: ids.length ? Math.round((signed / ids.length) * 100) : 0, ids };
  }).filter((row) => row.count > 0);
  const referrals = new Map<string, string[]>();
  let unnamedReferrals = 0;
  for (const patient of patients.filter((item) => item.origin === "indicacao" && inRange(clinicParts(item.createdAt).isoDate))) {
    const name = patient.originDetail?.trim() ?? "";
    if (!name) {
      unnamedReferrals += 1;
      continue;
    }
    referrals.set(name, [...(referrals.get(name) ?? []), patient.id]);
  }
  const ranking = [...referrals.entries()].map(([name, ids]) => ({ name, count: ids.length, ids })).sort((a, b) => b.count - a.count);

  return {
    own,
    filters,
    since,
    until,
    today,
    clinics: ctx.clinics.map((clinic) => ({ id: clinic.id, name: clinic.name })),
    clinicId: ctx.clinic.id,
    professionals: bundle.professionals.filter((person) => person.active && (!own || person.id === filters.prof)).map((person) => ({ id: person.id, name: person.name })),
    rooms: rooms.map((room) => ({ id: room.id, name: room.name })),
    rows,
    occupancy,
    summary,
    steps,
    business,
    origins,
    byProfessional,
    ranking,
    unnamedReferrals,
    names: new Map(patients.map((patient) => [patient.id, patient.fullName])),
  };
}
