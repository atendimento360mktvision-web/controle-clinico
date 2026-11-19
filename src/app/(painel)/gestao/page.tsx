import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { ORIGIN_LABEL, type Origin } from "@/lib/constants";
import { clinicParts, todayISO } from "@/lib/format";
import { ScreenTools } from "@/components/screen-tools";

export default async function GestaoPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const aba = (await searchParams).aba === "aquisicao" ? "aquisicao" : "geral";
  const bundle = await loadBundle(ctx.clinic.id);
  const today = todayISO();
  const month = today.slice(0, 7);
  const patients = bundle.patients;
  const newcomers = patients.filter((patient) => patient.createdAt && clinicParts(patient.createdAt).isoDate.startsWith(month));
  const scheduled = new Set(bundle.appointments.filter((item) => item.type !== "compromisso").map((item) => item.patientId));
  const showed = new Set(bundle.appointments.filter((item) => item.status === "concluido").map((item) => item.patientId));
  const quoted = new Set(bundle.budgets.map((item) => item.patientId));
  const contracted = new Set(bundle.contracts.map((item) => item.patientId));
  const byOrigin = new Map<string, number>();
  for (const patient of patients) {
    const key = patient.origin || "sem_origem";
    byOrigin.set(key, (byOrigin.get(key) ?? 0) + 1);
  }
  const originRows = [...byOrigin.entries()].sort((a, b) => b[1] - a[1]);
  const maxOrigin = originRows[0]?.[1] ?? 1;
  const funnel = [
    ["Cadastros", patients.length],
    ["Agendaram", [...scheduled].filter((id) => patients.some((patient) => patient.id === id)).length],
    ["Compareceram", [...showed].filter((id) => patients.some((patient) => patient.id === id)).length],
    ["Com orçamento", [...quoted].filter((id) => patients.some((patient) => patient.id === id)).length],
    ["Com contrato", [...contracted].filter((id) => patients.some((patient) => patient.id === id)).length],
  ] as const;
  const maxFunnel = funnel[0][1] || 1;

  return (
    <div>
      <div className="home-welcome-row">
        <h1 className="co-title">Painel de Gestão</h1>
        <ScreenTools help="Visão Geral conta a base da clínica. Aquisição e Conversão mostra a origem e o funil até o contrato. Os números saem dos cadastros, da agenda e dos orçamentos." />
      </div>
      <div className="co-tabs">
        <Link href="/gestao" className={aba === "geral" ? "is-on" : ""}>Visão Geral</Link>
        <Link href="/gestao?aba=aquisicao" className={aba === "aquisicao" ? "is-on" : ""}>Aquisição & Conversão</Link>
      </div>
      {aba === "geral" ? (
        <>
          <div className="dash-cards">
            <article><b>{patients.length}</b><span>Pacientes</span></article>
            <article><b>{newcomers.length}</b><span>Novos no mês</span></article>
            <article><b>{bundle.appointments.filter((item) => item.type !== "compromisso").length}</b><span>Agendamentos</span></article>
            <article><b>{bundle.budgets.filter((item) => !["contratado", "cancelado", "recusado"].includes(item.status)).length}</b><span>Orçamentos em aberto</span></article>
          </div>
          <section className="home-board">
            <h2 className="co-title">Pacientes por origem</h2>
            {originRows.map(([key, count]) => (
              <div key={key} className="bar-row">
                <span>{key === "sem_origem" ? "Sem origem" : ORIGIN_LABEL[key as Origin] ?? key}</span>
                <i style={{ width: `${Math.max(8, Math.round((count / maxOrigin) * 100))}%` }} />
                <b>{count}</b>
              </div>
            ))}
          </section>
        </>
      ) : (
        <section className="home-board">
          <h2 className="co-title">Funil de conversão</h2>
          <p className="home-lead">Cada etapa conta pessoas distintas desta clínica, dos cadastros até o contrato.</p>
          {funnel.map(([label, count]) => (
            <div key={label} className="bar-row">
              <span>{label}</span>
              <i style={{ width: `${Math.max(8, Math.round((count / maxFunnel) * 100))}%` }} />
              <b>{count}</b>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
