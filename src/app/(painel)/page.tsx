import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { USAGE_ERROR_OWNER, type AlertCode } from "@/lib/constants";
import { formatLongDay, formatTime, todayISO } from "@/lib/format";

const ROUTINES = [
  { key: "equipe", title: "Equipe", codes: ["em_tratamento_sem_agenda", "atendimento_sem_procedimento"] as AlertCode[], text: "Quem está em tratamento precisa do próximo horário, e atendimento concluído precisa de procedimento." },
  { key: "orcamento", title: "Orçamentos", codes: ["orcamento_vencido_parado"] as AlertCode[], text: "Orçamento vencido não pode continuar aberto depois que um plano novo foi criado." },
  { key: "procedimento", title: "Procedimentos", codes: ["procedimento_sem_baixa", "procedimento_generico_ou_sem_regiao"] as AlertCode[], text: "Nome genérico, região ausente ou procedimento sem baixa." },
  { key: "cadastro", title: "Cadastro", codes: ["telefone_invalido", "cadastro_incompleto", "contrato_datas"] as AlertCode[], text: "Telefone, cadastro e datas de contrato precisam fechar antes do atendimento." },
];

export default async function HomePage() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const today = todayISO();
  const todays = bundle.appointments.filter((appointment) => {
    const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(appointment.startAt);
    return iso === today && appointment.status !== "cancelado";
  });
  const month = today.slice(5, 7);
  const birthdays = bundle.patients.filter((patient) => patient.birthDate?.slice(5, 7) === month);
  const name = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const officialAlerts = bundle.alerts.filter((alert) => alert.official);
  const extraAlerts = bundle.alerts.filter((alert) => !alert.official);
  const openRoutines = ROUTINES.filter((routine) => officialAlerts.some((alert) => routine.codes.includes(alert.code)));
  const done = ROUTINES.length - openRoutines.length;
  const dash = (done / ROUTINES.length) * 97;

  return (
    <div className="home">
      <p className="home-welcome"><span className="ms">home</span> Bem-vindo!</p>
      <section className="home-hello">
        <div>
          <h1 className="co-title home-hi">Bom dia, {ctx.user.name.split(" ")[0]}</h1>
          <p className="home-access"><strong>{todays.length}</strong> Atendimentos hoje</p>
          <p className="home-sub">{ctx.clinic.name} · {formatLongDay(new Date())}</p>
          <div className="home-chips">
            <span className="chip-count">{officialAlerts.length}</span>
            <span className="chip-warn">Rotinas com pendência</span>
            <Link href="/admin?aba=equipe" className="chip-person" aria-label="Meu cadastro"><span className="ms">person</span></Link>
          </div>
        </div>
        <div className="home-banners">
          {[
            ["/brand/clinica-recepcao.jpg", "Recepção", "Quem chega hoje entra no fluxo da clínica."],
            ["/brand/clinica-consulta.jpg", "Agenda", "Os horários do dia ficam por profissional."],
            ["/brand/clinica-recepcao.jpg", "Aviso da clínica", "Retorno vencido e cadastro incompleto aparecem nas rotinas."],
          ].map(([image, title, text]) => (
            <article key={title} className="home-banner" style={{ backgroundImage: `linear-gradient(180deg, rgba(4,26,56,.15), rgba(4,26,56,.72)), url(${image})` }}>
              <p>{title}</p>
              <strong>{text}</strong>
            </article>
          ))}
        </div>
      </section>

      <section className="home-board">
        <div className="home-tabs">
          <span className="is-on">Rotinas da clínica <b>{openRoutines.length}</b></span>
          <span>Pendências</span>
          <span>Aniversariantes</span>
          <span>Últimos eventos</span>
        </div>
        <h2 className="co-title">Rotinas da clínica</h2>
        <p className="home-lead">Uma rotina parada desorganiza o dia. Resolver leva poucos minutos e mantém a clínica no ritmo.</p>
        <article className="routine-hero">
          <div>
            <p className="routine-kicker">ATENÇÃO</p>
            <h3>Equipe</h3>
            <p><strong>{openRoutines.length}</strong> rotinas ainda pedem ação hoje.</p>
            <p className="home-lead">Quando a equipe não fecha agenda, baixa e cadastro, o dia seguinte começa com furo.</p>
            <div className="routine-actions">
              <Link href="/agenda" className="co-btn">Abrir a agenda</Link>
              <Link href="/fluxo" className="co-btn ghost">Ver o fluxo</Link>
            </div>
          </div>
          <div className="donut-wrap">
            <svg viewBox="0 0 36 36" className="donut" aria-hidden="true">
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#e7eef8" strokeWidth="3.2" />
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#2267B8" strokeWidth="3.2" strokeDasharray={`${dash} 100`} strokeLinecap="round" transform="rotate(-90 18 18)" />
            </svg>
            <strong>{done}/{ROUTINES.length}</strong>
            <p>{done} de {ROUTINES.length} rotinas em dia</p>
          </div>
        </article>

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

      <div className="home-side">
        <section>
          <h2>Aniversariantes do mês</h2>
          <ul>
            {birthdays.slice(0, 4).map((patient) => (
              <li key={patient.id}><Link href={`/pacientes/${patient.id}`}>{patient.fullName}</Link> <span>{patient.birthDate?.slice(8, 10)}/{patient.birthDate?.slice(5, 7)}</span></li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Agenda de hoje</h2>
          <ul>
            {todays.slice(0, 4).map((appointment) => (
              <li key={appointment.id}>{formatTime(appointment.startAt)} · {name.get(appointment.patientId)}</li>
            ))}
          </ul>
        </section>
      </div>
      <p className="sr-only">{Object.values(USAGE_ERROR_OWNER).join(" ")}</p>
    </div>
  );
}
