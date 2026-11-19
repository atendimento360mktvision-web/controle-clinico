import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { clinicParts, todayISO } from "@/lib/format";
import { ScreenTools } from "@/components/screen-tools";

export default async function GestaoPage({ searchParams }: { searchParams: Promise<{ aba?: string; visao?: string; funil?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const params = await searchParams;
  const aba = params.aba === "aquisicao" ? "aquisicao" : "geral";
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
  const scheduled = new Set(bundle.appointments.filter((item) => item.type !== "compromisso").map((item) => item.patientId));
  const attended = new Set(bundle.appointments.filter((item) => item.status === "concluido").map((item) => item.patientId));
  const quoted = new Set(bundle.budgets.map((item) => item.patientId));
  const contracted = new Set(bundle.contracts.map((item) => item.patientId));
  const paid = new Set(bundle.payments.filter((item) => item.status === "recebido").map((item) => item.patientId));
  const finance = [
    ["Novos", patients.length],
    ["Agendamentos", [...scheduled].length],
    ["Atendimentos", [...attended].length],
    ["Orçamentos", [...quoted].length],
    ["Contratos", [...contracted].length],
    ["Financeiro", [...paid].length],
  ] as const;
  const financeMax = finance[0][1] || 1;
  const financeRate = patients.length ? Math.round((paid.size / patients.length) * 100) : 0;

  return (
    <div>
      <div className="home-welcome-row">
        <h1 className="co-title"><span className="ms">space_dashboard</span> Painel de Gestão</h1>
        <ScreenTools help="Ambiente 300. Visão Geral traz os cartões da base. Aquisição e Conversão traz os funis." />
      </div>
      <div className="co-tabs">
        <Link href="/gestao" className={aba === "geral" ? "is-on" : ""}>Visão Geral</Link>
        <Link href="/gestao?aba=aquisicao" className={aba === "aquisicao" ? "is-on" : ""}>Aquisição & Conversão</Link>
      </div>
      {aba === "geral" ? (
        <>
          <div className="dash-cards gestao-cards">
            <article><b>{active.length}</b><span>pacientes ativos</span><small>{inactive} pacientes inativos · {patients.length ? Math.round((inactive / patients.length) * 100) : 0}%</small></article>
            <article><b>{newcomers.length}</b><span>Novos Pacientes</span><small>{variation < 0 ? "▼" : "▲"} {Math.abs(variation)}%</small></article>
            <article><b>{inTreatment.size}</b><span>Pacientes Em Tratamento</span></article>
            <article className="is-warn"><b>{waitingStart.length}</b><span>Aguardando Início</span><small>{patients.length ? Math.round((waitingStart.length / patients.length) * 100) : 0}% aguardando início</small></article>
            <article className="is-warn"><b>{pendingReturns.length}</b><span>Retornos Pendentes</span><small>{active.length ? Math.round((pendingReturns.length / active.length) * 100) : 0}% · {pendingReturns.length}/{active.length}</small></article>
            <article><b>{patients.length ? Math.round((withCity / patients.length) * 100) : 0}%</b><span>Localização</span></article>
            <article><b>{patients.length ? Math.round((complete / patients.length) * 100) : 0}%</b><span>Situação Cadastral</span></article>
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
          <div className="dash-period">
            <Link href="/gestao?aba=aquisicao&funil=funis" className={funil === "funis" ? "is-on" : ""}>Funis</Link>
            <Link href="/gestao?aba=aquisicao&funil=conversoes" className={funil === "conversoes" ? "is-on" : ""}>Conversões</Link>
            <Link href="/gestao?aba=aquisicao&funil=indicacoes" className={funil === "indicacoes" ? "is-on" : ""}>Indicações</Link>
          </div>
          {funil === "funis" ? (
            <div className="funnel-grid">
              <article>
                <h2>Conversão Financeira - {financeRate}%</h2>
                {finance.map(([label, count]) => (
                  <div key={label} className="bar-row"><span>{label}</span><i style={{ width: `${Math.max(8, Math.round((count / financeMax) * 100))}%` }} /><b>{count}</b></div>
                ))}
                <p className="home-lead">Janelas de 15, 30, 60, 90 e 120 dias usam a mesma base nesta versão. O padrão exibido é 30 dias.</p>
              </article>
              <article>
                <h2>Conversão de Negócios – Análise dos Últimos 12 Meses</h2>
                <p className="home-lead">{patients.length ? Math.round((contracted.size / patients.length) * 100) : 0}% DE POSSIBILIDADES CONVERTIDAS</p>
                <div className="bar-row"><span>Possibilidades</span><i style={{ width: "100%" }} /><b>{patients.length}</b></div>
                <div className="bar-row"><span>Em Negociação</span><i style={{ width: `${patients.length ? Math.max(8, Math.round((quoted.size / patients.length) * 100)) : 8}%` }} /><b>{quoted.size}</b></div>
              </article>
            </div>
          ) : null}
          {funil === "conversoes" ? (
            <>
              <h2 className="co-title">Análise dos Últimos 30 Dias</h2>
              <p className="home-lead">Novos Pacientes: {patients.filter((patient) => clinicParts(patient.createdAt).isoDate >= today.slice(0, 8) + String(Math.max(1, Number(today.slice(8)) - 29)).padStart(2, "0")).length}</p>
              <h2 className="co-title">Conversões das Campanhas · últimos 3 anos — NOVOS CLIENTES CADASTRADOS</h2>
              {["0", "1", "2"].map((offset) => {
                const year = String(Number(today.slice(0, 4)) - Number(offset));
                const count = patients.filter((patient) => clinicParts(patient.createdAt).isoDate.startsWith(year)).length;
                return <div key={year} className="bar-row"><span>{year}</span><i style={{ width: `${Math.max(8, count)}%` }} /><b>{count}</b></div>;
              })}
            </>
          ) : null}
          {funil === "indicacoes" ? <p className="home-lead">Nenhuma Indicação</p> : null}
        </section>
      )}
    </div>
  );
}
