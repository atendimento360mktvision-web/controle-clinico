import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadFinance } from "@/server/finance-data";
import { loadBundle } from "@/server/queries";
import { clinicParts, formatCents, todayISO } from "@/lib/format";
import { setActiveClinic } from "@/server/actions/admin";
import { loadGestao } from "@/server/gestao-data";
import { ScreenTools } from "@/components/screen-tools";
import { FunnelPair, ProductionBars } from "@/components/gestao-charts";

function query(filters: Record<string, string>, patch: Record<string, string | null> = {}) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, ...patch })) {
    if (value) next.set(key, value);
  }
  const text = next.toString();
  return text ? `/gestao?${text}` : "/gestao";
}

export default async function GestaoPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const data = await loadGestao(params);
  if (!data) return null;
  const { filters } = data;
  const kept = {
    aba: filters.aba === "geral" ? "" : filters.aba,
    dias: filters.mes ? "" : String(filters.dias),
    mes: filters.mes,
    prof: filters.prof,
    sala: filters.sala,
    funil: filters.funil === "funis" ? "" : filters.funil,
    etapa: filters.etapa,
    ordem: filters.ordem === "produzido" ? "" : filters.ordem,
    visao: filters.visao === "cidades" ? "" : filters.visao,
  };
  const csv = `/api/gestao/csv?${new URLSearchParams(Object.entries(kept).filter((entry) => entry[1])).toString()}`;
  const maxProduced = Math.max(1, ...data.rows.map((row) => row.producedCents));

  return (
    <div>
      <div className="home-welcome-row">
        <h1 className="co-title"><span className="ms">space_dashboard</span> Painel de Gestão</h1>
        <ScreenTools help="Visão Geral, Aquisição e Produção usam os dados desta unidade. O período recalcula os funis e a produção." />
      </div>
      {data.own ? <p className="home-lead" data-testid="gestao-propria">Sua produção. Os números da clínica ficam com a gestão.</p> : null}
      <div className="co-tabs" hidden={data.own}>
        <Link prefetch={false} href={query(kept, { aba: null, funil: null, etapa: null })} className={filters.aba === "geral" ? "is-on" : ""}>Visão Geral</Link>
        <Link prefetch={false} href={query(kept, { aba: "aquisicao", etapa: null })} className={filters.aba === "aquisicao" ? "is-on" : ""}>Aquisição & Conversão</Link>
        <Link prefetch={false} href={query(kept, { aba: "producao", funil: null, etapa: null })} className={filters.aba === "producao" ? "is-on" : ""}>Produção</Link>
      </div>

      {filters.aba === "producao" ? (
        <section>
          <form className="gestao-filters" action="/gestao">
            <input type="hidden" name="aba" value="producao" />
            <label>Período
              <select name="dias" defaultValue={String(filters.dias)}>
                {[15, 30, 60, 90, 120].map((value) => <option key={value} value={value}>{value} dias</option>)}
              </select>
            </label>
            <label hidden={data.own}>Profissional
              <select name="prof" defaultValue={filters.prof} disabled={data.own}><option value="">Todos</option>{data.professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select>
            </label>
            <label>Consultório
              <select name="sala" defaultValue={filters.sala}><option value="">Todos</option>{data.rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}</select>
            </label>
            <button type="submit">Filtrar</button>
            <a className="gestao-download" href={csv}>Download</a>
          </form>
          <form className="gestao-filters" action={setActiveClinic} hidden={data.own}>
            <label>Unidade
              <select name="clinicId" defaultValue={data.clinicId}>{data.clinics.map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}</select>
            </label>
            <button type="submit">Trocar unidade</button>
          </form>
          <p className="home-lead">{data.since.split("-").reverse().join("/")} a {data.until.split("-").reverse().join("/")}</p>
          <div className="dash-cards gestao-cards">
            <article><b>{new Intl.NumberFormat("pt-BR").format(data.summary.attended)}</b><span>Atendidos</span></article>
            <article><b>{formatCents(data.summary.producedCents)}</b><span>Produzido</span></article>
            <article className="is-olive"><b>{formatCents(data.summary.receivedCents)}</b><span>Recebido</span></article>
            <article><b>{formatCents(data.summary.commissionCents)}</b><span>Comissão</span></article>
            <article><b>{formatCents(data.summary.ticketCents)}</b><span>Ticket médio</span></article>
            <article><b>{new Intl.NumberFormat("pt-BR").format(data.summary.occupancy)}%</b><span>Taxa de ocupação</span></article>
          </div>
          <div className="gestao-sort">
            {[["produzido", "Produzido"], ["recebido", "Recebido"], ["comissao", "Comissão"], ["atendidos", "Atendidos"], ["faltas", "Faltas"], ["nome", "Nome"]].map(([key, label]) => (
              <Link prefetch={false} key={key} href={query(kept, { aba: "producao", ordem: key === "produzido" ? null : key })} className={filters.ordem === key ? "is-on" : ""}>{label}</Link>
            ))}
          </div>
          <table className="gestao-table">
            <thead>
              <tr><th>Profissional</th><th>Atendidos</th><th>Faltas</th><th>Produzido</th><th>Recebido</th><th>Comissão</th></tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.id}>
                  <td><i className="gestao-avatar" style={{ background: row.color }}>{row.name.replace(/^(Dr\.|Dra\.)\s*/i, "").slice(0, 1)}</i>{row.name}</td>
                  <td>{new Intl.NumberFormat("pt-BR").format(row.attended)}</td>
                  <td>{new Intl.NumberFormat("pt-BR").format(row.absences)}</td>
                  <td>{formatCents(row.producedCents)}</td>
                  <td>{formatCents(row.receivedCents)}</td>
                  <td>{formatCents(row.commissionCents)} <small>{row.percent}% {row.basis}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2 className="co-title">Produzido por profissional</h2>
          <ProductionBars rows={data.rows.map((row) => ({ name: row.name.split(" ")[0], cents: row.producedCents, color: row.color }))} />
          <div className="prod-bars">
            {data.rows.map((row) => (
              <div key={row.id} className="bar-row"><span>{row.name}</span><i style={{ width: `${Math.max(4, Math.round((row.producedCents / maxProduced) * 100))}%`, background: row.color }} /><b>{formatCents(row.producedCents)}</b></div>
            ))}
          </div>
          <h2 className="co-title">Ocupação por consultório</h2>
          <ul className="occ-list">
            {data.occupancy.map((room) => (
              <li key={room.id}>
                <div><b>{room.name}</b><span>{new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(room.hours)} h de {new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(room.capacity)} h · {new Intl.NumberFormat("pt-BR").format(room.percent)}%</span></div>
                <i><em style={{ width: `${Math.min(100, room.percent)}%`, background: room.color }} /></i>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {filters.aba === "aquisicao" ? (
        <section className="home-board">
          <h2 className="co-title">Aquisição & Conversão</h2>
          <form className="gestao-filters" action="/gestao">
            <input type="hidden" name="aba" value="aquisicao" />
            <input type="hidden" name="funil" value={filters.funil} />
            <label>Período
              <select name="mes" defaultValue={filters.mes || data.today.slice(0, 7)}>
                {Array.from({ length: 12 }, (_, index) => {
                  const [year, monthNumber] = data.today.split("-").map(Number);
                  const cursorDate = new Date(Date.UTC(year, monthNumber - 1 - index, 1));
                  const cursor = cursorDate.toISOString().slice(0, 7);
                  const label = `${["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"][cursorDate.getUTCMonth()]}/${cursorDate.getUTCFullYear()}`;
                  return <option key={cursor} value={cursor}>{label}</option>;
                })}
              </select>
            </label>
            <button type="submit">Aplicar mês</button>
            <a className="gestao-download" href={csv}>Download</a>
          </form>
          <div className="dash-period">
            <Link prefetch={false} href={query(kept, { aba: "aquisicao", funil: null, etapa: null })} className={filters.funil === "funis" ? "is-on" : ""}>Funis</Link>
            <Link prefetch={false} href={query(kept, { aba: "aquisicao", funil: "conversoes", etapa: null })} className={filters.funil === "conversoes" ? "is-on" : ""}>Conversões</Link>
            <Link prefetch={false} href={query(kept, { aba: "aquisicao", funil: "indicacoes", etapa: null })} className={filters.funil === "indicacoes" ? "is-on" : ""}>Indicações</Link>
          </div>
          {filters.funil === "funis" ? (
            <>
              <div className="day-pills">
                {[15, 30, 60, 90, 120].map((value) => (
                  <Link prefetch={false} key={value} href={query(kept, { aba: "aquisicao", dias: String(value), mes: null, etapa: null })} className={!filters.mes && filters.dias === value ? "is-on" : ""}>{value}</Link>
                ))}
              </div>
              <p className="home-lead">{filters.mes ? `Mês ${filters.mes}` : `${filters.dias} dias`} · {data.since.split("-").reverse().join("/")} a {data.until.split("-").reverse().join("/")}</p>
              <FunnelPair
                finance={data.steps.map((step) => ({ ...step, href: query(kept, { aba: "aquisicao", etapa: step.name }) }))}
                business={data.business.map((step) => ({ ...step, href: query(kept, { aba: "aquisicao", etapa: step.name }) }))}
              />
              {filters.etapa ? (
                <div>
                  <h2 className="co-title">{filters.etapa}</h2>
                  <ul className="gestao-people">
                    {(data.steps.find((step) => step.name === filters.etapa) ?? data.business.find((step) => step.name === filters.etapa))?.ids.map((id) => (
                      <li key={id}><Link prefetch={false} href={`/pacientes/${id}`}>{data.names.get(id) ?? "Paciente"}</Link></li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          ) : null}
          {filters.funil === "conversoes" ? (
            <>
              <h2 className="co-title">Conversão por origem</h2>
              <table className="gestao-table">
                <thead><tr><th>Origem</th><th>Novos</th><th>Atendidos</th><th>Contratos</th><th>Taxa</th></tr></thead>
                <tbody>
                  {data.origins.map((row) => <tr key={row.origin}><td>{row.label}</td><td>{row.count}</td><td>{row.attended}</td><td>{row.contracted}</td><td>{row.rate}%</td></tr>)}
                </tbody>
              </table>
              <h2 className="co-title">Conversão por profissional</h2>
              <table className="gestao-table">
                <thead><tr><th>Profissional</th><th>Atendidos</th><th>Contratos</th><th>Taxa</th></tr></thead>
                <tbody>
                  {data.byProfessional.map((row) => <tr key={row.id}><td>{row.name}</td><td>{row.count}</td><td>{row.contracted}</td><td>{row.rate}%</td></tr>)}
                </tbody>
              </table>
            </>
          ) : null}
          {filters.funil === "indicacoes" ? (
            <>
              {data.unnamedReferrals > 0 ? <p className="home-lead">{new Intl.NumberFormat("pt-BR").format(data.unnamedReferrals)} sem origem informada</p> : null}
              {data.ranking.length === 0 ? <p className="home-lead">Nenhuma indicação com origem neste período.</p> : (
                <ol className="gestao-rank">
                  {data.ranking.map((row, index) => <li key={row.name}><b>{index + 1}. {row.name}</b><span>{new Intl.NumberFormat("pt-BR").format(row.count)} paciente{row.count === 1 ? "" : "s"}</span></li>)}
                </ol>
              )}
            </>
          ) : null}
        </section>
      ) : null}

      {filters.aba === "geral" ? <Overview /> : null}
    </div>
  );
}

async function Overview() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const [bundle, finance] = await Promise.all([loadBundle(ctx.clinic.id), loadFinance(ctx.clinic.id)]);
  const today = todayISO();
  const month = today.slice(0, 7);
  const openReceivables = bundle.payments.filter((payment) => payment.status === "previsto");
  const receivedMonth = bundle.payments.filter((payment) => payment.status === "recebido" && clinicParts(payment.paidAt ?? payment.createdAt).isoDate.startsWith(month)).reduce((sum, payment) => sum + payment.amountCents, 0);
  const paidMonth = finance.payables.filter((item) => item.status === "pago" && item.paidAt && clinicParts(item.paidAt).isoDate.startsWith(month)).reduce((sum, item) => sum + item.amountCents, 0);
  const patients = bundle.patients;
  const active = patients.filter((patient) => patient.active !== false);
  const inactive = patients.length - active.length;
  const newcomers = patients.filter((patient) => clinicParts(patient.createdAt).isoDate.startsWith(month));
  const previousMonthEnd = `${month}-01`;
  const previous = patients.filter((patient) => clinicParts(patient.createdAt).isoDate < previousMonthEnd && clinicParts(patient.createdAt).isoDate >= `${previousMonthEnd.slice(0, 8)}00`);
  const variation = previous.length ? Math.round(((newcomers.length - previous.length) / previous.length) * 100) : 0;
  const inTreatment = new Set(bundle.items.filter((item) => item.status === "contratado").map((item) => bundle.budgets.find((budget) => budget.id === item.budgetId)?.patientId).filter(Boolean));
  const waitingStart = patients.filter((patient) => bundle.budgets.some((budget) => budget.patientId === patient.id && ["em_aberto", "aguardando_aprovacao"].includes(budget.status)) && !inTreatment.has(patient.id));
  const pendingReturns = bundle.returns.filter((item) => item.status !== "resolvido" && item.dueDate <= today);
  const withCity = patients.filter((patient) => patient.city?.trim()).length;
  const complete = patients.filter((patient) => patient.cpf && patient.birthDate && patient.phone && patient.origin).length;
  const cities = new Map<string, number>();
  for (const patient of patients) cities.set(patient.city?.trim() || "Sem cidade", (cities.get(patient.city?.trim() || "Sem cidade") ?? 0) + 1);
  const cityRows = [...cities.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20);
  const maxCity = cityRows[0]?.[1] ?? 1;
  return (
    <>
      <h2 className="co-title">Visão Geral</h2>
      <div className="dash-cards gestao-cards">
        <article><b>{active.length}</b><span>pacientes ativos</span><small>{inactive} pacientes inativos · {patients.length ? Math.round((inactive / patients.length) * 100) : 0}%</small></article>
        <article><b>{newcomers.length}</b><span>Novos Pacientes</span><small>{variation < 0 ? "▼" : "▲"} {Math.abs(variation)}%</small></article>
        <article><b>{inTreatment.size}</b><span>Pacientes Em Tratamento</span></article>
        <article className="is-warn"><b>{waitingStart.length}</b><span>Aguardando Início</span><small>{patients.length ? Math.round((waitingStart.length / patients.length) * 100) : 0}% aguardando início</small></article>
        <article className="is-warn"><b>{pendingReturns.length}</b><span>Retornos Pendentes</span><small>{active.length ? Math.round((pendingReturns.length / active.length) * 100) : 0}%</small></article>
        <article><b>{patients.length ? Math.round((withCity / patients.length) * 100) : 0}%</b><span>Localização</span></article>
        <article className="is-danger"><b>{patients.length ? Math.round((complete / patients.length) * 100) : 0}%</b><span>Situação Cadastral</span></article>
      </div>
      <h2 className="co-title">Financeiro</h2>
      <div className="dash-cards gestao-cards" data-testid="gestao-financeiro">
        <article><b>{formatCents(openReceivables.reduce((sum, payment) => sum + payment.amountCents, 0))}</b><span>A receber</span><small>{openReceivables.length} títulos</small></article>
        <article className={finance.payableOverdueCents ? "is-danger" : ""}><b>{formatCents(finance.payableNext30Cents)}</b><span>A pagar em 30 dias</span><small>{formatCents(finance.payableOverdueCents)} vencido</small></article>
        <article><b>{formatCents(finance.cashCents)}</b><span>Saldo em caixa</span><small>{finance.unreconciled === 1 ? "1 movimento" : `${finance.unreconciled} movimentos`} a conciliar</small></article>
        <article className={receivedMonth - paidMonth < 0 ? "is-danger" : ""}><b>{formatCents(receivedMonth - paidMonth)}</b><span>Resultado do mês</span><small>{formatCents(receivedMonth)} recebido · {formatCents(paidMonth)} pago</small></article>
      </div>
      <section className="home-board">
        {cityRows.map(([city, count]) => (
          <div key={city} className="bar-row"><span>{city} ({count})</span><i style={{ width: `${Math.max(8, Math.round((count / maxCity) * 100))}%` }} /><b>{count}</b></div>
        ))}
      </section>
    </>
  );
}
