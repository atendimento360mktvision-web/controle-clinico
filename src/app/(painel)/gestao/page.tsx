import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { addDaysISO, clinicParts, todayISO } from "@/lib/format";
import { ScreenTools } from "@/components/screen-tools";
import { FunnelPair, MonthLine, YearBars } from "@/components/gestao-charts";

export default async function GestaoPage({ searchParams }: { searchParams: Promise<{ aba?: string; visao?: string; funil?: string; dias?: string; prof?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const params = await searchParams;
  const aba = params.aba === "aquisicao" ? "aquisicao" : params.aba === "producao" ? "producao" : "geral";
  const prof = params.prof ?? "";
  const visao = params.visao === "situacao" || params.visao === "calor" ? params.visao : "cidades";
  const funil = params.funil === "conversoes" || params.funil === "indicacoes" ? params.funil : "funis";
  const bundle = await loadBundle(ctx.clinic.id);
  const today = todayISO();
  const month = today.slice(0, 7);
  const patients = bundle.patients;
  const active = patients.filter((patient) => patient.active !== false);
  const inactive = patients.length - active.length;
  const newcomers = patients.filter((patient) => clinicParts(patient.createdAt).isoDate.startsWith(month));
  const previousMonthEnd = `${month}-01`;
  const previous = patients.filter((patient) => clinicParts(patient.createdAt).isoDate < previousMonthEnd && clinicParts(patient.createdAt).isoDate >= previousMonthEnd.slice(0, 8) + "00");
  const variation = previous.length ? Math.round(((newcomers.length - previous.length) / previous.length) * 100) : 0;
  const inTreatment = new Set(bundle.items.filter((item) => item.status === "contratado").map((item) => bundle.budgets.find((budget) => budget.id === item.budgetId)?.patientId).filter(Boolean));
  const waitingStart = patients.filter((patient) => bundle.budgets.some((budget) => budget.patientId === patient.id && ["em_aberto", "aguardando_aprovacao"].includes(budget.status)) && !inTreatment.has(patient.id));
  const pendingReturns = bundle.returns.filter((item) => item.status !== "resolvido" && item.dueDate <= today);
  const withCity = patients.filter((patient) => patient.city?.trim()).length;
  const complete = patients.filter((patient) => patient.cpf && patient.birthDate && patient.phone && patient.origin).length;
  const cities = new Map<string, number>();
  for (const patient of patients) {
    const city = patient.city?.trim() || "Sem cidade";
    cities.set(city, (cities.get(city) ?? 0) + 1);
  }
  const cityRows = [...cities.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20);
  const maxCity = cityRows[0]?.[1] ?? 1;
  const dias = [15, 30, 60, 90, 120].includes(Number(params.dias)) ? Number(params.dias) : 30;
  const since = addDaysISO(today, -(dias - 1));
  const inWindow = (iso: string) => iso >= since && iso <= today;
  const windowPatients = patients.filter((patient) => inWindow(clinicParts(patient.createdAt).isoDate));
  const windowScheduled = new Set(bundle.appointments.filter((item) => item.type !== "compromisso" && inWindow(clinicParts(item.startAt).isoDate)).map((item) => item.patientId));
  const windowAttended = new Set(bundle.appointments.filter((item) => item.status === "concluido" && inWindow(clinicParts(item.startAt).isoDate)).map((item) => item.patientId));
  const windowQuoted = new Set(bundle.budgets.filter((item) => inWindow(clinicParts(item.createdAt).isoDate)).map((item) => item.patientId));
  const windowContracted = new Set(bundle.contracts.filter((item) => inWindow(clinicParts(item.createdAt).isoDate)).map((item) => item.patientId));
  const windowPaid = new Set(bundle.payments.filter((item) => item.status === "recebido" && inWindow(clinicParts(item.paidAt ?? item.createdAt).isoDate)).map((item) => item.patientId));
  const financeSteps = [
    { name: "Novos", value: windowPatients.length },
    { name: "Agendamentos", value: windowScheduled.size },
    { name: "Atendimentos", value: windowAttended.size },
    { name: "Orçamentos", value: windowQuoted.size },
    { name: "Contratos", value: windowContracted.size },
    { name: "Financeiro", value: windowPaid.size },
  ];
  const businessSteps = [
    { name: "Possibilidades", value: windowPatients.length },
    { name: "Em Negociação", value: windowQuoted.size },
  ];
  const financeRate = windowPatients.length ? Math.round((windowPaid.size / windowPatients.length) * 100) : 0;
  const monthLine = Array.from({ length: 30 }, (_, index) => {
    const iso = addDaysISO(today, index - 29);
    return { dia: iso.slice(8), novos: patients.filter((patient) => clinicParts(patient.createdAt).isoDate === iso).length };
  });
  const yearBars = [0, 1, 2].map((offset) => {
    const ano = String(Number(today.slice(0, 4)) - offset);
    return { ano, novos: patients.filter((patient) => clinicParts(patient.createdAt).isoDate.startsWith(ano)).length };
  });

  return (
    <div>
      <div className="home-welcome-row">
        <h1 className="co-title"><span className="ms">space_dashboard</span> Painel de Gestão</h1>
        <ScreenTools help="Ambiente 300. Visão Geral traz os cartões da base. Aquisição e Conversão traz os funis." />
      </div>
      <div className="co-tabs">
        <Link href="/gestao" className={aba === "geral" ? "is-on" : ""}>Visão Geral</Link>
        <Link href="/gestao?aba=aquisicao" className={aba === "aquisicao" ? "is-on" : ""}>Aquisição & Conversão</Link>
        <Link href="/gestao?aba=producao" className={aba === "producao" ? "is-on" : ""}>Produção</Link>
      </div>
      {aba === "producao" ? (
        <section>
          <h2 className="co-title">Produção e ocupação</h2>
          <form className="mb-3"><label>Profissional <select name="prof" defaultValue={prof}><option value="">Todos</option>{bundle.professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label><input type="hidden" name="aba" value="producao" /><button type="submit">Filtrar</button></form>
          <table className="w-full text-sm">
            <thead><tr><th>Profissional</th><th>Atendidos</th><th>Recebido</th><th>Comissão</th></tr></thead>
            <tbody>
              {bundle.professionals.filter((person) => person.active && (!prof || person.id === prof)).map((person) => {
                const visits = bundle.appointments.filter((item) => item.professionalId === person.id && item.status === "concluido");
                const cents = bundle.payments.filter((payment) => payment.status === "recebido" && payment.appointmentId && visits.some((visit) => visit.id === payment.appointmentId)).reduce((sum, payment) => sum + payment.amountCents, 0);
                return <tr key={person.id}><td>{person.name}</td><td>{visits.length}</td><td>{(cents / 100).toFixed(2)}</td><td>{(cents * person.commissionPercent / 10000).toFixed(2)} ({person.commissionPercent}%)</td></tr>;
              })}
            </tbody>
          </table>
          <h3 className="mt-4 font-semibold">Ocupação por consultório</h3>
          <ul>
            {bundle.rooms.filter((room) => room.active).map((room) => {
              const minutes = bundle.appointments.filter((item) => item.roomId === room.id && item.status !== "cancelado").reduce((sum, item) => sum + Math.max(0, (item.endAt.getTime() - item.startAt.getTime()) / 60000), 0);
              return <li key={room.id}>{room.name}: {Math.round(minutes)} min ocupados</li>;
            })}
          </ul>
        </section>
      ) : null}
      {aba === "geral" ? (
        <>
          <h2 className="co-title">Visão Geral</h2>
          <div className="dash-cards gestao-cards">
            <article><b>{active.length}</b><span>pacientes ativos</span><small>{inactive} pacientes inativos · {patients.length ? Math.round((inactive / patients.length) * 100) : 0}%</small></article>
            <article><b>{newcomers.length}</b><span>Novos Pacientes</span><small>{variation < 0 ? "▼" : "▲"} {Math.abs(variation)}%</small></article>
            <article><b>{inTreatment.size}</b><span>Pacientes Em Tratamento</span></article>
            <article className="is-warn"><b>{waitingStart.length}</b><span>Aguardando Início</span><small>{patients.length ? Math.round((waitingStart.length / patients.length) * 100) : 0}% aguardando início</small></article>
            <article className="is-warn"><b>{pendingReturns.length}</b><span>Retornos Pendentes</span><small>{active.length ? Math.round((pendingReturns.length / active.length) * 100) : 0}% · {pendingReturns.length}/{active.length}</small></article>
            <article><b>{patients.length ? Math.round((withCity / patients.length) * 100) : 0}%</b><span>Localização</span></article>
            <article className="is-danger"><b>{patients.length ? Math.round((complete / patients.length) * 100) : 0}%</b><span>Situação Cadastral</span></article>
          </div>
          <div className="dash-period">
            <Link href="/gestao?visao=cidades" className={visao === "cidades" ? "is-on" : ""}>Outras Cidades</Link>
            <Link href="/gestao?visao=situacao" className={visao === "situacao" ? "is-on" : ""}>Situação Cadastral</Link>
            <Link href="/gestao?visao=calor" className={visao === "calor" ? "is-on" : ""}>Mapa de Calor</Link>
          </div>
          <section className="home-board">
            {visao === "cidades" ? cityRows.map(([city, count]) => (
              <div key={city} className="bar-row"><span>{city} ({count})</span><i style={{ width: `${Math.max(8, Math.round((count / maxCity) * 100))}%` }} /><b>{count}</b></div>
            )) : null}
            {visao === "situacao" ? (
              <p className="home-lead">{complete} cadastros com CPF, nascimento, telefone e origem. {patients.length - complete} ainda incompletos.</p>
            ) : null}
            {visao === "calor" ? <p className="home-lead">O mapa de calor da origem ainda está a confirmar. As cidades acima já saem do cadastro.</p> : null}
          </section>
        </>
      ) : (
        <section className="home-board">
          <h2 className="co-title">Aquisição & Conversão</h2>
          <form className="dash-period" action="/gestao">
            <input type="hidden" name="aba" value="aquisicao" />
            <label>Período <select name="mes" defaultValue={month}>{Array.from({ length: 12 }, (_, index) => {
              const [year, monthNumber] = today.split("-").map(Number);
              const cursorDate = new Date(Date.UTC(year, monthNumber - 1 - index, 1));
              const cursor = cursorDate.toISOString().slice(0, 7);
              const label = `${["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"][cursorDate.getUTCMonth()]}/${cursorDate.getUTCFullYear()}`;
              return <option key={cursor} value={cursor}>{label}</option>;
            })}</select></label>
            <button type="submit">Download</button>
          </form>
          <div className="dash-period">
            <Link href="/gestao?aba=aquisicao&funil=funis" className={funil === "funis" ? "is-on" : ""}>Funis</Link>
            <Link href="/gestao?aba=aquisicao&funil=conversoes" className={funil === "conversoes" ? "is-on" : ""}>Conversões</Link>
            <Link href="/gestao?aba=aquisicao&funil=indicacoes" className={funil === "indicacoes" ? "is-on" : ""}>Indicações</Link>
          </div>
          {funil === "funis" ? (
            <>
              <h2>Conversão Financeira - {financeRate}%</h2>
              <div className="day-pills">
                {[15, 30, 60, 90, 120].map((value) => (
                  <Link key={value} href={`/gestao?aba=aquisicao&dias=${value}`} className={dias === value ? "is-on" : ""}>{value}</Link>
                ))}
              </div>
              <FunnelPair finance={financeSteps} business={businessSteps} />
              <p className="home-lead">{financeRate}% de possibilidades convertidas na janela de {dias} dias.</p>
            </>
          ) : null}
          {funil === "conversoes" ? (
            <>
              <h2 className="co-title">Análise dos Últimos 30 Dias</h2>
              <MonthLine points={monthLine} />
              <h2 className="co-title">Conversões das Campanhas · últimos 3 anos — NOVOS CLIENTES CADASTRADOS</h2>
              <YearBars rows={yearBars} />
            </>
          ) : null}
          {funil === "indicacoes" ? <p className="home-lead">Nenhuma Indicação</p> : null}
        </section>
      )}
    </div>
  );
}
