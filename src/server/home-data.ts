import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import type { AlertCode } from "@/lib/constants";
import { addDaysISO, ageOn, clinicParts, formatLongDay, formatTime, todayISO } from "@/lib/format";
import { can } from "@/lib/permissions";

const ROUTINES: { key: string; title: string; codes: AlertCode[] }[] = [
  { key: "equipe", title: "Equipe", codes: ["em_tratamento_sem_agenda", "atendimento_sem_procedimento"] },
  { key: "orcamento", title: "Orçamentos", codes: ["orcamento_vencido_parado"] },
  { key: "procedimento", title: "Procedimentos", codes: ["procedimento_sem_baixa", "procedimento_generico_ou_sem_regiao"] },
  { key: "cadastro", title: "Cadastro", codes: ["telefone_invalido", "cadastro_incompleto", "contrato_datas"] },
];

export type HomeView = {
  hello: string;
  firstName: string;
  accessCount: number;
  ip: string;
  clinicName: string;
  when: string;
  alertCount: number;
  routineWarn: boolean;
  canAdmin: boolean;
  todayCount: number;
  bannerNote: string;
  openTitle: string;
  openCount: number;
  done: number;
  total: number;
  dash: number;
  official: { key: string; owner: string; title: string; line: string }[];
  extra: { key: string; owner: string; title: string; line: string }[];
  birthdayTitle: string;
  birthdays: { id: string; shortName: string; fullName: string; day: string; month: string; year: string; age: number; initials: string }[];
  events: { id: string; label: string }[];
  week: { iso: string; lines: string[] }[];
  returns: { id: string; label: string }[];
  periods: Record<"hoje" | "semana" | "mes" | "ano", { agendados: number; confirmados: number; atendidos: number; faltas: number }>;
  fluxo: { aguardando: number; espera: number; atendimento: number };
  profilePercent: number;
  missingFields: string[];
};

export async function loadHomeView(): Promise<HomeView | null> {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const sessions = await db
    .select({ id: schema.session.id, ipAddress: schema.session.ipAddress })
    .from(schema.session)
    .where(eq(schema.session.userId, ctx.user.id));
  const ip = sessions.find((item) => item.ipAddress)?.ipAddress || "sessão local";
  const today = todayISO();
  const todays = bundle.appointments.filter((appointment) => clinicParts(appointment.startAt).isoDate === today && appointment.status !== "cancelado");
  const monthNames = ["", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  const month = today.slice(5, 7);
  const nextMonth = month === "12" ? "01" : String(Number(month) + 1).padStart(2, "0");
  const birthdays = bundle.patients.filter((patient) => patient.birthDate && [month, nextMonth].includes(patient.birthDate.slice(5, 7)));
  const name = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const professionalName = new Map(bundle.professionals.map((person) => [person.id, person.name]));
  const shiftIso = (iso: string, days: number) => {
    const [year, monthPart, day] = iso.split("-").map(Number);
    return new Date(Date.UTC(year, monthPart - 1, day + days)).toISOString().slice(0, 10);
  };
  const weekEnd = shiftIso(today, 7);
  const byDay = new Map<string, typeof bundle.appointments>();
  for (const appointment of bundle.appointments) {
    const iso = clinicParts(appointment.startAt).isoDate;
    if (iso <= today || iso > weekEnd || appointment.status === "cancelado") continue;
    const list = byDay.get(iso) ?? [];
    list.push(appointment);
    list.sort((a, b) => a.startAt.getTime() - b.startAt.getTime() || (a.id < b.id ? -1 : 1));
    byDay.set(iso, list);
  }
  const now = new Date();
  const hour = clinicParts(now).hour;
  const textOrder = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  const seenAlert = new Set<string>();
  const official = bundle.alerts.filter((alert) => alert.official).sort((a, b) => textOrder(a.code, b.code) || textOrder(a.patientId ?? "", b.patientId ?? "") || textOrder(a.message, b.message)).filter((alert) => {
    const key = `${alert.code}:${alert.patientId ?? ""}`;
    if (seenAlert.has(key)) return false;
    seenAlert.add(key);
    return true;
  });
  const extra = bundle.alerts.filter((alert) => !alert.official).sort((a, b) => textOrder(a.code, b.code) || textOrder(a.message, b.message));
  const openRoutines = ROUTINES.filter((routine) => official.some((alert) => routine.codes.includes(alert.code)));
  const done = ROUTINES.length - openRoutines.length;
  const line = (alert: (typeof official)[number]) => `${alert.patientName ? `${alert.patientName}. ` : ""}${alert.message}`;
  return {
    hello: hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite",
    firstName: ctx.user.name.split(" ")[0] ?? "",
    accessCount: sessions.length,
    ip,
    clinicName: ctx.clinic.name,
    when: formatLongDay(now),
    alertCount: official.length,
    routineWarn: openRoutines.length > 0,
    canAdmin: Boolean(ctx.role && can(ctx.role, "auditoria")),
    todayCount: todays.length,
    bannerNote: openRoutines[0] ? `${openRoutines[0].title} ainda pede uma ação.` : "As rotinas do dia estão em dia.",
    openTitle: openRoutines[0]?.title ?? "Equipe",
    openCount: openRoutines.length,
    done,
    total: ROUTINES.length,
    dash: (done / ROUTINES.length) * 97,
    official: [...official.reduce((map, alert) => {
      const current = map.get(alert.code) ?? { owner: alert.owner, title: alert.title, lines: [] as string[] };
      current.lines.push(line(alert));
      map.set(alert.code, current);
      return map;
    }, new Map<string, { owner: string; title: string; lines: string[] }>()).entries()].map(([code, alert]) => ({
      key: code,
      owner: alert.owner,
      title: alert.title,
      line: alert.lines.length > 1 ? `${alert.lines.length} pacientes. ${alert.lines[0]}` : alert.lines[0],
    })),
    extra: extra.map((alert, index) => ({ key: `${alert.code}-${index}`, owner: alert.owner, title: alert.title, line: line(alert) })),
    birthdayTitle: `${monthNames[Number(month)]} – ${monthNames[Number(nextMonth)]}`,
    birthdays: [...birthdays].sort((a, b) => (a.birthDate ?? "").slice(5).localeCompare((b.birthDate ?? "").slice(5)) || a.fullName.localeCompare(b.fullName)).map((patient) => {
      const birth = patient.birthDate ?? "";
      const birthMonth = birth.slice(5, 7);
      const year = birthMonth === "01" && month === "12" ? String(Number(today.slice(0, 4)) + 1) : today.slice(0, 4);
      const parts = patient.fullName.split(" ").filter((part) => part.length > 2);
      return {
        id: patient.id,
        shortName: patient.nickname || patient.fullName.split(" ")[0] || patient.fullName,
        fullName: patient.fullName,
        day: birth.slice(8, 10),
        month: monthNames[Number(birthMonth)].slice(0, 3).toLowerCase(),
        year,
        age: birth ? ageOn(birth, `${year}-${birthMonth}-${birth.slice(8, 10)}`) : 0,
        initials: parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
      };
    }),
    events: [...bundle.appointments].sort((a, b) => b.startAt.getTime() - a.startAt.getTime()).slice(0, 8).map((appointment) => ({
      id: appointment.id,
      label: `${formatTime(appointment.startAt)} · ${name.get(appointment.patientId) ?? ""} · ${appointment.status}`,
    })),
    week: [...byDay.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([iso, items]) => ({
      iso,
      lines: items.map((appointment) => `${formatTime(appointment.startAt)} · ${name.get(appointment.patientId) ?? ""} · ${professionalName.get(appointment.professionalId) ?? ""}`),
    })),
    returns: bundle.returns
      .filter((item) => item.dueDate > today && item.dueDate <= weekEnd && item.status !== "resolvido")
      .map((item) => ({ id: item.id, label: `${item.dueDate.split("-").reverse().join("/")} · ${name.get(item.patientId) ?? ""} · ${item.reason}` })),
    periods: countPeriods(bundle.appointments, today),
    fluxo: {
      aguardando: todays.filter((item) => item.status === "agendado" || item.status === "confirmado").length,
      espera: todays.filter((item) => item.status === "chegou").length,
      atendimento: todays.filter((item) => item.status === "em_atendimento").length,
    },
    ...profileOf(ctx.user.name, ctx.user.email, bundle.professionals.some((person) => person.userId === ctx.user.id)),
  };
}

function profileOf(name: string, email: string, hasProfessional: boolean) {
  const fields: [string, boolean][] = [
    ["nome", name.trim().split(/\s+/).length > 1],
    ["e-mail", email.includes("@")],
    ["foto", false],
    ["vínculo profissional", hasProfessional],
  ];
  const missingFields = fields.filter(([, filled]) => !filled).map(([label]) => label);
  return { missingFields, profilePercent: Math.round(((fields.length - missingFields.length) / fields.length) * 100) };
}

function countPeriods(
  appointments: { startAt: Date; status: string; type: string }[],
  today: string,
) {
  const ranges = {
    hoje: [today, today],
    semana: [addDaysISO(today, -6), today],
    mes: [`${today.slice(0, 7)}-01`, today],
    ano: [`${today.slice(0, 4)}-01-01`, today],
  } as const;
  const tally = (start: string, end: string) => {
    const rows = appointments.filter((item) => {
      const iso = clinicParts(item.startAt).isoDate;
      return item.type !== "compromisso" && iso >= start && iso <= end;
    });
    return {
      agendados: rows.filter((item) => item.status === "agendado").length,
      confirmados: rows.filter((item) => item.status === "confirmado").length,
      atendidos: rows.filter((item) => item.status === "concluido").length,
      faltas: rows.filter((item) => item.status === "faltou").length,
    };
  };
  return {
    hoje: tally(ranges.hoje[0], ranges.hoje[1]),
    semana: tally(ranges.semana[0], ranges.semana[1]),
    mes: tally(ranges.mes[0], ranges.mes[1]),
    ano: tally(ranges.ano[0], ranges.ano[1]),
  };
}
