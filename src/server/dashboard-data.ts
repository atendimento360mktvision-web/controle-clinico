import { getContext } from "@/lib/context";
import { seesRevenue } from "@/lib/permissions";
import { loadBundle } from "@/server/queries";
import { loadFinance } from "@/server/finance-data";
import { addDaysISO, clinicParts, todayISO } from "@/lib/format";

export type DashPeriod = "hoje" | "ontem" | "semana" | "mes" | "mesAnterior" | "dias30";

export type DashCard = { valueCents: number; countLabel: string };

export type DashboardView = {
  cards: Record<DashPeriod, { ticket: DashCard; novos: DashCard; vencidos: DashCard; abertos: DashCard }>;
  days: { label: string; agendados: number; faltas: number; atendidos: number; orto: number }[];
  boxes: { agendamentos: number; cancelados: number; atendidos: number; orto: number };
  professionals: { id: string; name: string }[];
  clinics: { id: string; name: string }[];
  professionalId: string;
  clinicId: string;
  showMoney: boolean;
  lockedProfessional: boolean;
  finance: { receberCents: number; receberVencidoCents: number; pagar30Cents: number; pagarVencidoCents: number; caixaCents: number } | null;
};

const PERIODS: DashPeriod[] = ["hoje", "ontem", "semana", "mes", "mesAnterior", "dias30"];

function range(period: DashPeriod, today: string): [string, string] {
  if (period === "hoje") return [today, today];
  if (period === "ontem") {
    const day = addDaysISO(today, -1);
    return [day, day];
  }
  if (period === "semana") return [addDaysISO(today, -6), today];
  if (period === "mes") return [`${today.slice(0, 7)}-01`, today];
  if (period === "dias30") return [addDaysISO(today, -29), today];
  const [year, month] = today.split("-").map(Number);
  const previous = new Date(Date.UTC(year, month - 2, 1));
  const start = previous.toISOString().slice(0, 10);
  const end = addDaysISO(`${today.slice(0, 7)}-01`, -1);
  return [start, end];
}

function inside(iso: string, start: string, end: string) {
  return iso >= start && iso <= end;
}

export async function loadDashboard(professionalId = ""): Promise<DashboardView | null> {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const showMoney = seesRevenue(ctx.role);
  const lockedProfessional = ctx.role === "profissional";
  if (lockedProfessional) professionalId = ctx.professional?.id ?? "__nenhum";
  const [bundle, finance] = await Promise.all([loadBundle(ctx.clinic.id), showMoney ? loadFinance(ctx.clinic.id) : Promise.resolve(null)]);
  const appointments = professionalId ? bundle.appointments.filter((item) => item.professionalId === professionalId) : bundle.appointments;
  const today = todayISO();
  const moneyOf = (budgetId: string) => bundle.items.filter((item) => item.budgetId === budgetId && item.status !== "cancelado").reduce((sum, item) => sum + item.priceCents, 0);
  const cards = {} as DashboardView["cards"];
  for (const period of PERIODS) {
    const [start, end] = range(period, today);
    const received = bundle.payments.filter((payment) => payment.status === "recebido" && inside(clinicParts(payment.paidAt ?? payment.createdAt).isoDate, start, end));
    const patients = new Set(received.map((payment) => payment.patientId));
    const receivedSum = received.reduce((sum, payment) => sum + payment.amountCents, 0);
    const contracts = bundle.contracts.filter((contract) => inside(clinicParts(contract.createdAt).isoDate, start, end));
    const vencidos = bundle.budgets.filter((budget) => ["em_aberto", "aguardando_aprovacao"].includes(budget.status) && !!budget.validUntil && budget.validUntil < today && inside(budget.validUntil, start, end));
    const abertos = bundle.budgets.filter((budget) => ["em_aberto", "aguardando_aprovacao"].includes(budget.status) && inside(clinicParts(budget.createdAt).isoDate, start, end));
    if (!showMoney) {
      cards[period] = {
        ticket: { valueCents: 0, countLabel: `${patients.size} Pacientes` },
        novos: { valueCents: 0, countLabel: `${contracts.length} Contratos` },
        vencidos: { valueCents: 0, countLabel: vencidos.length ? String(vencidos.length) : "Nenhum" },
        abertos: { valueCents: 0, countLabel: `${abertos.length} Orcamentos` },
      };
      continue;
    }
    cards[period] = {
      ticket: { valueCents: patients.size ? Math.round(receivedSum / patients.size) : 0, countLabel: `${patients.size} Pacientes` },
      novos: { valueCents: contracts.reduce((sum, contract) => sum + contract.totalCents, 0), countLabel: `${contracts.length} Contratos` },
      vencidos: { valueCents: vencidos.reduce((sum, budget) => sum + moneyOf(budget.id), 0), countLabel: vencidos.length ? String(vencidos.length) : "Nenhum" },
      abertos: { valueCents: abertos.reduce((sum, budget) => sum + moneyOf(budget.id), 0), countLabel: `${abertos.length} Orcamentos` },
    };
  }
  const ortoItems = new Set(bundle.items.filter((item) => /orto|manuten/i.test(item.name)).map((item) => item.id));
  const ortoAppointments = new Set(bundle.links.filter((link) => link.budgetItemId && ortoItems.has(link.budgetItemId)).map((link) => link.appointmentId));
  const isOrto = (item: { id: string; notes: string | null }) => ortoAppointments.has(item.id) || /orto/i.test(item.notes ?? "");
  const days: DashboardView["days"] = [];
  for (let cursor = today; days.length < 15; cursor = addDaysISO(cursor, -1)) {
    const weekday = new Date(`${cursor}T12:00:00Z`).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    const rows = appointments.filter((item) => clinicParts(item.startAt).isoDate === cursor && item.type !== "compromisso");
    const orto = rows.filter((item) => isOrto(item)).length;
    days.push({
      label: cursor.slice(8, 10),
      agendados: rows.filter((item) => item.status !== "cancelado").length,
      faltas: rows.filter((item) => item.status === "faltou").length,
      atendidos: rows.filter((item) => item.status === "concluido").length,
      orto,
    });
  }
  days.reverse();
  const windowStart = days[0] ? addDaysISO(today, -21) : today;
  const span = appointments.filter((item) => {
    const iso = clinicParts(item.startAt).isoDate;
    return iso >= windowStart && iso <= today && item.type !== "compromisso";
  });
  return {
    cards,
    days,
    boxes: {
      agendamentos: span.length,
      cancelados: span.filter((item) => item.status === "cancelado").length,
      atendidos: span.filter((item) => item.status === "concluido").length,
      orto: span.filter((item) => isOrto(item)).length,
    },
    professionals: bundle.professionals.filter((person) => person.active && (!lockedProfessional || person.id === professionalId)).map((person) => ({ id: person.id, name: person.name })),
    clinics: ctx.clinics.map((clinic) => ({ id: clinic.id, name: clinic.name })),
    professionalId,
    clinicId: ctx.clinic.id,
    showMoney,
    lockedProfessional,
    finance: finance
      ? {
          receberCents: bundle.payments.filter((payment) => payment.status === "previsto").reduce((sum, payment) => sum + payment.amountCents, 0),
          receberVencidoCents: bundle.payments.filter((payment) => payment.status === "previsto" && !!payment.dueDate && payment.dueDate < today).reduce((sum, payment) => sum + payment.amountCents, 0),
          pagar30Cents: finance.payableNext30Cents,
          pagarVencidoCents: finance.payableOverdueCents,
          caixaCents: finance.cashCents,
        }
      : null,
  };
}
