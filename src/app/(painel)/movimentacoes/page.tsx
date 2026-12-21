import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { addDaysISO, clinicParts, formatCents, formatDateTime, formatIsoDate, todayISO, toIsoDate } from "@/lib/format";
import { PageHeader, Panel, controlClass } from "@/components/fields";
import { StatusBadge } from "@/components/status-badge";

const MONTHS = ["", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export default async function MovimentacoesPage({ searchParams }: { searchParams: Promise<{ aba?: string; de?: string; ate?: string; profissional?: string; grupo?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const params = await searchParams;
  const aba = params.aba ?? "atendimentos";
  const grupo = params.grupo === "mes" ? "mes" : "dia";
  const de = toIsoDate(params.de ?? "") || addDaysISO(todayISO(), -30);
  const ate = toIsoDate(params.ate ?? "") || todayISO();
  const profissional = params.profissional ?? "";
  const bundle = await loadBundle(ctx.clinic.id);
  const names = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const people = new Map(bundle.professionals.map((person) => [person.id, person.name]));
  const inRange = (iso: string) => iso >= de && iso <= ate;
  const appointments = bundle.appointments.filter((item) => inRange(clinicParts(item.startAt).isoDate) && (!profissional || item.professionalId === profissional));
  const budgets = bundle.budgets.filter((item) => inRange(clinicParts(item.createdAt).isoDate) && (!profissional || item.professionalId === profissional));
  const contracts = bundle.contracts.filter((item) => {
    const budget = bundle.budgets.find((candidate) => candidate.id === item.budgetId);
    return inRange(clinicParts(item.createdAt).isoDate) && (!profissional || budget?.professionalId === profissional);
  });
  const grouped = new Map<string, typeof appointments>();
  for (const item of [...appointments].sort((a, b) => b.startAt.getTime() - a.startAt.getTime())) {
    const parts = clinicParts(item.startAt);
    const key = grupo === "mes" ? `${parts.year}-${String(parts.month).padStart(2, "0")}` : parts.isoDate;
    grouped.set(key, [...(grouped.get(key) ?? []), item]);
  }
  const byProfessional = new Map<string, { bruto: number; count: number }>();
  for (const contract of contracts) {
    const budget = bundle.budgets.find((item) => item.id === contract.budgetId);
    const key = budget?.professionalId ?? "sem";
    const row = byProfessional.get(key) ?? { bruto: 0, count: 0 };
    row.bruto += contract.totalCents;
    row.count += 1;
    byProfessional.set(key, row);
  }
  const label = (key: string) => grupo === "mes" || key.length === 7
    ? `${MONTHS[Number(key.slice(5, 7))]} ${key.slice(0, 4)}`
    : `${key.slice(8, 10)}/${key.slice(5, 7)}/${key.slice(0, 4)}`;

  return (
    <div>
      <PageHeader icon="swap_horiz" title="Movimentações" description="Atendimentos, orçamentos e contratos, por dia ou mês." />
      <div className="co-tabs">
        <Link prefetch={false} href={`/movimentacoes?de=${de}&ate=${ate}&grupo=${grupo}&profissional=${profissional}`} className={aba === "atendimentos" ? "is-on" : ""}>Atendimentos</Link>
        <Link prefetch={false} href={`/movimentacoes?aba=orcamentos&de=${de}&ate=${ate}&grupo=${grupo}&profissional=${profissional}`} className={aba === "orcamentos" ? "is-on" : ""}>Orçamentos</Link>
        <Link prefetch={false} href={`/movimentacoes?aba=contratos&de=${de}&ate=${ate}&grupo=${grupo}&profissional=${profissional}`} className={aba === "contratos" ? "is-on" : ""}>Contratos</Link>
      </div>
      <form className="filter-row" method="get">
        {aba !== "atendimentos" ? <input type="hidden" name="aba" value={aba} /> : null}
        <label>De<input name="de" defaultValue={formatIsoDate(de)} placeholder="dd/mm/aaaa" className={controlClass} /></label>
        <label>Até<input name="ate" defaultValue={formatIsoDate(ate)} placeholder="dd/mm/aaaa" className={controlClass} /></label>
        <label>Profissional
          <select name="profissional" defaultValue={profissional} className={controlClass}>
            <option value="">Todos</option>
            {bundle.professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </label>
        <label>Agrupar
          <select name="grupo" defaultValue={grupo} className={controlClass}>
            <option value="dia">Por dia</option>
            <option value="mes">Por mês</option>
          </select>
        </label>
        <button className="co-btn" type="submit">Filtrar</button>
      </form>
      {aba === "atendimentos" ? (
        <div className="grid gap-3">
          {[...grouped.entries()].map(([key, rows]) => (
            <Panel key={key}>
              <h2 className="mb-2 font-extrabold">{label(key)} <span className="count-seal">{rows.length}</span></h2>
              <table className="data-table">
                <thead><tr><th>Horário</th><th>Paciente</th><th>Profissional</th><th>Status</th></tr></thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.id}>
                      <td>{formatDateTime(item.startAt)}</td>
                      <td><Link prefetch={false} className="text-[#0F4A9A]" href={`/pacientes/${item.patientId}`}>{names.get(item.patientId)}</Link></td>
                      <td>{people.get(item.professionalId)}</td>
                      <td><StatusBadge value={item.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          ))}
          {appointments.length === 0 ? <Panel><p>Nenhum atendimento neste período.</p></Panel> : null}
        </div>
      ) : null}
      {aba === "orcamentos" ? (
        <Panel>
          {budgets.map((budget) => (
            <p key={budget.id} className="mb-2 flex flex-wrap items-center gap-2 text-sm">{label(clinicParts(budget.createdAt).isoDate)} · <Link prefetch={false} className="text-[#0F4A9A]" href={`/orcamentos/${budget.id}`}>#{budget.number} {budget.title}</Link> · {names.get(budget.patientId)} · {people.get(budget.professionalId ?? "")} · <StatusBadge value={budget.status} /></p>
          ))}
          {budgets.length === 0 ? <p>Nenhum orçamento neste período.</p> : null}
        </Panel>
      ) : null}
      {aba === "contratos" ? (
        <Panel>
          <h2 className="mb-3 font-semibold">Relatório do período</h2>
          <div className="dash-cards">
            {[...byProfessional.entries()].map(([id, row]) => (
              <article key={id}><b>{formatCents(row.count ? Math.round(row.bruto / row.count) : 0)}</b><span>{people.get(id) ?? "Sem profissional"}</span><small>{row.count} contratos · {formatCents(row.bruto)}</small></article>
            ))}
          </div>
          {contracts.map((contract) => {
            const budget = bundle.budgets.find((item) => item.id === contract.budgetId);
            const items = bundle.items.filter((item) => item.budgetId === contract.budgetId);
            const titles = bundle.payments.filter((item) => item.contractId === contract.id);
            return (
              <article key={contract.id} className="patient-card">
                <div>
                  <strong>Contrato {contract.number}</strong>
                  <p><Link prefetch={false} href={`/pacientes/${contract.patientId}`} className="text-[#0F4A9A]">{names.get(contract.patientId)}</Link> · {people.get(budget?.professionalId ?? "")}</p>
                  <p className="flex flex-wrap items-center gap-2">{label(clinicParts(contract.createdAt).isoDate)} · {contract.signed ? "Assinado" : "Contrato não assinado pelo paciente"} · <StatusBadge value={contract.status} /></p>
                  <p>{items.length} procedimentos · {titles.length} títulos · {formatCents(contract.totalCents)}</p>
                </div>
              </article>
            );
          })}
          {contracts.length === 0 ? <p>Nenhum contrato neste período.</p> : null}
        </Panel>
      ) : null}
    </div>
  );
}
