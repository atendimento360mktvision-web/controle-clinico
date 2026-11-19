import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { clinicParts, formatCents, formatDateTime } from "@/lib/format";
import { PageHeader, Panel } from "@/components/fields";

export default async function MovimentacoesPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const aba = (await searchParams).aba ?? "atendimentos";
  const bundle = await loadBundle(ctx.clinic.id);
  const names = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const people = new Map(bundle.professionals.map((person) => [person.id, person.name]));
  const byProfessional = new Map<string, { bruto: number; count: number }>();
  for (const contract of bundle.contracts) {
    const budget = bundle.budgets.find((item) => item.id === contract.budgetId);
    const key = budget?.professionalId ?? "sem";
    const row = byProfessional.get(key) ?? { bruto: 0, count: 0 };
    row.bruto += contract.totalCents;
    row.count += 1;
    byProfessional.set(key, row);
  }
  return (
    <div>
      <PageHeader title="Movimentações" description="Atendimentos, orçamentos e contratos do mês, por profissional." />
      <div className="co-tabs">
        <Link href="/movimentacoes" className={aba === "atendimentos" ? "is-on" : ""}>Atendimentos</Link>
        <Link href="/movimentacoes?aba=orcamentos" className={aba === "orcamentos" ? "is-on" : ""}>Orçamentos</Link>
        <Link href="/movimentacoes?aba=contratos" className={aba === "contratos" ? "is-on" : ""}>Contratos</Link>
      </div>
      {aba === "atendimentos" ? (
        <Panel>
          {bundle.appointments.slice(-30).reverse().map((item) => (
            <p key={item.id} className="mb-2 text-sm">{formatDateTime(item.startAt)} · <Link className="text-[#0F4A9A]" href={`/pacientes/${item.patientId}`}>{names.get(item.patientId)}</Link> · {people.get(item.professionalId)} · {item.status}</p>
          ))}
        </Panel>
      ) : null}
      {aba === "orcamentos" ? (
        <Panel>
          {bundle.budgets.map((budget) => (
            <p key={budget.id} className="mb-2 text-sm"><Link className="text-[#0F4A9A]" href={`/orcamentos/${budget.id}`}>#{budget.number} {budget.title}</Link> · {names.get(budget.patientId)} · {budget.status}</p>
          ))}
        </Panel>
      ) : null}
      {aba === "contratos" ? (
        <Panel>
          <h2 className="mb-3 font-semibold">Relatório do mês</h2>
          <div className="dash-cards">
            {[...byProfessional.entries()].map(([id, row]) => (
              <article key={id}><b>{formatCents(row.count ? Math.round(row.bruto / row.count) : 0)}</b><span>{people.get(id) ?? "Sem profissional"}</span><small>{row.count} contratos · {formatCents(row.bruto)}</small></article>
            ))}
          </div>
          {bundle.contracts.map((contract) => {
            const budget = bundle.budgets.find((item) => item.id === contract.budgetId);
            const items = bundle.items.filter((item) => item.budgetId === contract.budgetId);
            const titles = bundle.payments.filter((item) => item.contractId === contract.id);
            return (
              <article key={contract.id} className="patient-card">
                <div>
                  <strong>Contrato {contract.number}</strong>
                  <p><Link href={`/pacientes/${contract.patientId}`} className="text-[#0F4A9A]">{names.get(contract.patientId)}</Link> · {people.get(budget?.professionalId ?? "")}</p>
                  <p>{contract.signed ? "Assinado" : "Contrato não assinado pelo paciente"} · {contract.status}</p>
                  <p>{items.length} procedimentos · {titles.length} títulos · {formatCents(contract.totalCents)}</p>
                </div>
              </article>
            );
          })}
        </Panel>
      ) : null}
    </div>
  );
}
