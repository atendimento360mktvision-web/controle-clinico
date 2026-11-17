import Link from "next/link";
import { headers } from "next/headers";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import type { AlertCode } from "@/lib/constants";
import { formatInTimeZone } from "date-fns-tz";
import { ptBR } from "date-fns/locale";
import { TIMEZONE } from "@/lib/constants";
import { formatTime, todayISO } from "@/lib/format";
import { can } from "@/lib/permissions";

const ROUTINES: { key: string; title: string; codes: AlertCode[] }[] = [
  { key: "equipe", title: "Equipe", codes: ["em_tratamento_sem_agenda", "atendimento_sem_procedimento"] },
  { key: "orcamento", title: "Orçamentos", codes: ["orcamento_vencido_parado"] },
  { key: "procedimento", title: "Procedimentos", codes: ["procedimento_sem_baixa", "procedimento_generico_ou_sem_regiao"] },
  { key: "cadastro", title: "Cadastro", codes: ["telefone_invalido", "cadastro_incompleto", "contrato_datas"] },
];

export default async function HomePage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const aba = (await searchParams).aba ?? "rotinas";
  const bundle = await loadBundle(ctx.clinic.id);
  const sessions = await db
    .select()
    .from(schema.session)
    .where(eq(schema.session.userId, ctx.user.id))
    .orderBy(desc(schema.session.createdAt), desc(schema.session.id));
  const headerList = await headers();
  const ip = sessions.find((item) => item.ipAddress)?.ipAddress
    || headerList.get("x-forwarded-for")?.split(",")[0]?.trim()
    || headerList.get("x-real-ip")
    || "sessão local";
  const today = todayISO();
  const todays = bundle.appointments.filter((appointment) => {
    const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(appointment.startAt);
    return iso === today && appointment.status !== "cancelado";
  });
  const month = today.slice(5, 7);
  const birthdays = bundle.patients.filter((patient) => patient.birthDate?.slice(5, 7) === month);
  const name = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const professionalName = new Map(bundle.professionals.map((person) => [person.id, person.name]));
  const shiftIso = (iso: string, days: number) => {
    const [year, month, day] = iso.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
  };
  const weekEnd = shiftIso(today, 7);
  const upcoming = bundle.appointments.filter((appointment) => {
    const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(appointment.startAt);
    return iso > today && iso <= weekEnd && appointment.status !== "cancelado";
  });
  const byDay = new Map<string, typeof upcoming>();
  for (const appointment of upcoming) {
    const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(appointment.startAt);
    const list = byDay.get(iso) ?? [];
    list.push(appointment);
    list.sort((a, b) => a.startAt.getTime() - b.startAt.getTime() || a.id.localeCompare(b.id));
    byDay.set(iso, list);
  }
  const upcomingReturns = bundle.returns.filter((item) => item.dueDate > today && item.dueDate <= weekEnd && item.status !== "resolvido");
  const now = new Date();
  const hour = Number(formatInTimeZone(now, TIMEZONE, "H"));
  const hello = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const when = formatInTimeZone(now, TIMEZONE, "EEEE, d 'de' MMMM", { locale: ptBR });
  const byAlert = (a: (typeof bundle.alerts)[number], b: (typeof bundle.alerts)[number]) =>
    a.code.localeCompare(b.code) || (a.patientId ?? "").localeCompare(b.patientId ?? "") || a.message.localeCompare(b.message);
  const officialAlerts = bundle.alerts.filter((alert) => alert.official).sort(byAlert);
  const extraAlerts = bundle.alerts.filter((alert) => !alert.official).sort(byAlert);
  const openRoutines = ROUTINES.filter((routine) => officialAlerts.some((alert) => routine.codes.includes(alert.code)));
  const done = ROUTINES.length - openRoutines.length;
  const dash = (done / ROUTINES.length) * 97;
  const events = [...bundle.appointments].sort((a, b) => b.startAt.getTime() - a.startAt.getTime()).slice(0, 8);

  return (
    <div className="home">
      <p className="home-welcome"><span className="ms">home</span> Bem-vindo!</p>
      <section className="home-hello">
        <div>
          <h1 className="co-title home-hi">{hello}, {ctx.user.name.split(" ")[0]}</h1>
          <p className="home-access"><strong>{sessions.length}</strong> {sessions.length === 1 ? "Acesso" : "Acessos"}</p>
          <p className="home-sub">O último foi nesta sessão, IP {ip}. {ctx.clinic.name} · {when}</p>
          <div className="home-chips">
            <span className="chip-count">{officialAlerts.length}</span>
            <span className="chip-warn">{openRoutines.length ? "Rotina pede atenção" : "Rotinas em dia"}</span>
            {ctx.role && can(ctx.role, "auditoria") ? (
              <Link prefetch={false} href="/admin?aba=equipe" className="chip-person" aria-label="Meu cadastro"><span className="ms">person</span></Link>
            ) : (
              <span className="chip-person" aria-label="Meu cadastro"><span className="ms">person</span></span>
            )}
          </div>
        </div>
        <div className="home-banners">
          {[
            ["/brand/clinica-recepcao.jpg", "Recepção", `${todays.length} atendimentos na agenda de hoje.`],
            ["/brand/clinica-consulta.jpg", "Agenda", "Os horários do dia ficam por profissional."],
            ["/brand/clinica-recepcao.jpg", "Aviso da clínica", openRoutines[0] ? `${openRoutines[0].title} ainda pede uma ação.` : "As rotinas do dia estão em dia."],
          ].map(([image, title, text]) => (
            <article key={title} className="home-banner" style={{ backgroundImage: `linear-gradient(180deg, rgba(4,26,56,.15), rgba(4,26,56,.72)), url(${image})` }}>
              <p>{title}</p>
              <strong>{text}</strong>
            </article>
          ))}
        </div>
      </section>

      <section className="home-board">
        <h2 className="co-title">Agenda da próxima semana</h2>
        <p className="home-lead">Horários já marcados de amanhã até daqui a sete dias.</p>
        {byDay.size === 0 ? <p className="home-lead">Nenhum horário novo nessa janela.</p> : [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([iso, items]) => (
          <article key={iso} className="week-day">
            <h3>{iso.split("-").reverse().join("/")}</h3>
            <ul>
              {items.map((appointment) => (
                <li key={appointment.id}>{formatTime(appointment.startAt)} · {name.get(appointment.patientId)} · {professionalName.get(appointment.professionalId)}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section className="home-board">
        <div className="home-tabs">
          <Link prefetch={false} href="/" className={aba === "rotinas" ? "is-on" : ""}>Rotinas da clínica <b>{openRoutines.length}</b></Link>
          <Link prefetch={false} href="/?aba=pendencias" className={aba === "pendencias" ? "is-on" : ""}>Pendências</Link>
          <Link prefetch={false} href="/?aba=aniversariantes" className={aba === "aniversariantes" ? "is-on" : ""}>Aniversariantes</Link>
          <Link prefetch={false} href="/?aba=eventos" className={aba === "eventos" ? "is-on" : ""}>Últimos eventos</Link>
        </div>

        {aba === "aniversariantes" ? (
          <ul className="routine-list">
            {birthdays.length === 0 ? <li className="home-lead">Ninguém faz aniversário neste mês.</li> : birthdays.map((patient) => (
              <li key={patient.id}><Link prefetch={false} href={`/pacientes/${patient.id}`}>{patient.fullName}</Link> · {patient.birthDate?.slice(8, 10)}/{patient.birthDate?.slice(5, 7)}</li>
            ))}
          </ul>
        ) : null}

        {aba === "eventos" ? (
          <ul className="routine-list">
            {events.map((appointment) => (
              <li key={appointment.id}>{formatTime(appointment.startAt)} · {name.get(appointment.patientId)} · {appointment.status}</li>
            ))}
          </ul>
        ) : null}

        {aba === "rotinas" || aba === "pendencias" ? (
          <>
            {aba === "rotinas" ? (
              <>
                <h2 className="co-title">Rotinas da clínica</h2>
                <p className="home-lead">Uma rotina parada desorganiza o dia. O anel conta as rotinas sem alerta oficial nesta clínica.</p>
                <article className="routine-hero">
                  <div>
                    <p className="routine-kicker">ATENÇÃO</p>
                    <h3>{openRoutines[0]?.title ?? "Equipe"}</h3>
                    <p><strong>{openRoutines.length}</strong> {openRoutines.length === 1 ? "rotina ainda pede ação hoje." : "rotinas ainda pedem ação hoje."}</p>
                    <div className="routine-actions">
                      <Link prefetch={false} href="/agenda" className="co-btn">Abrir a agenda</Link>
                      <Link prefetch={false} href="/fluxo" className="co-btn ghost">Ver o fluxo</Link>
                    </div>
                  </div>
                  <div className="donut-wrap" data-testid="rotina-anel">
                    <svg viewBox="0 0 36 36" className="donut" aria-hidden="true">
                      <circle cx="18" cy="18" r="15.5" fill="none" stroke="#e7eef8" strokeWidth="3.2" />
                      <circle cx="18" cy="18" r="15.5" fill="none" stroke="#2267B8" strokeWidth="3.2" strokeDasharray={`${dash} 100`} strokeLinecap="round" transform="rotate(-90 18 18)" />
                    </svg>
                    <strong>{done}/{ROUTINES.length}</strong>
                    <p>{done} de {ROUTINES.length} rotinas em dia</p>
                  </div>
                </article>
              </>
            ) : <h2 className="co-title">Pendências</h2>}
            <div data-testid="alert-list" className="routine-list">
              <header>
                <span>{ROUTINES.length} rotinas, por impacto</span>
                <span>{done} de {ROUTINES.length} rotinas em dia</span>
              </header>
              {officialAlerts.length === 0 ? <p className="home-lead">Os oito erros de uso estão sob controle nesta clínica.</p> : officialAlerts.map((alert, index) => (
                <article key={`${alert.code}-${alert.patientId}-${index}`}>
                  <div>
                    <p className="routine-owner">{alert.owner}</p>
                    <h3>{alert.title}</h3>
                    <p>{alert.patientName ? `${alert.patientName}. ` : ""}{alert.message}</p>
                  </div>
                  <span className="owner-pill">{alert.owner}</span>
                </article>
              ))}
            </div>
          </>
        ) : <div data-testid="alert-list" className="sr-only">{officialAlerts.map((alert) => alert.title).join(" ")} {officialAlerts.map((alert) => alert.owner).join(" ")}</div>}

        {extraAlerts.length > 0 ? (
          <div data-testid="alert-extra" className="routine-list extra">
            <header><span>Alerta extra</span><span>Fora dos oito erros oficiais</span></header>
            {extraAlerts.map((alert, index) => (
              <article key={`${alert.code}-${index}`}>
                <div>
                  <h3>{alert.title}</h3>
                  <p>{alert.patientName ? `${alert.patientName}. ` : ""}{alert.message}</p>
                </div>
                <span className="owner-pill">{alert.owner}</span>
              </article>
            ))}
          </div>
        ) : <div data-testid="alert-extra" className="sr-only">Nenhum alerta extra</div>}
      </section>
      <section className="home-board">
        <h2 className="co-title">Retornos da semana</h2>
        {upcomingReturns.length === 0 ? <p className="home-lead">Nenhum retorno previsto nessa janela.</p> : (
          <ul className="routine-list">
            {upcomingReturns.map((item) => (
              <li key={item.id}>{item.dueDate.split("-").reverse().join("/")} · {name.get(item.patientId)} · {item.reason}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
