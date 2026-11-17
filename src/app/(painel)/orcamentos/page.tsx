import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { formatCents } from "@/lib/format";
import { EmptyState, PageHeader, Panel } from "@/components/fields";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";

const FILTERS = [
  ["", "Todos"],
  ["em_aberto", "Em aberto"],
  ["aguardando_aprovacao", "Aguardando aprovação"],
  ["contratado", "Contratados"],
  ["realizado", "Realizados"],
] as const;

export default async function BudgetsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const { status } = await searchParams;
  const bundle = await loadBundle(ctx.clinic.id);
  const names = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const rows = bundle.budgets.filter((budget) => {
    if (!status) return true;
    if (status === "realizado") return bundle.items.some((item) => item.budgetId === budget.id && item.status === "realizado");
    return budget.status === status;
  });

  return (
    <div>
      <PageHeader title="Orçamentos" description="Em aberto, aguardando aprovação, contratados e realizados.">
        <Button render={<Link href="/orcamentos/novo" />} className="h-9 bg-[#0F4A9A]">Novo orçamento</Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => (
          <Link key={label} href={value ? `/orcamentos?status=${value}` : "/orcamentos"} className={`rounded-full px-3 py-1 text-sm ${status === value || (!status && !value) ? "bg-[#2267B8] text-white" : "bg-white text-[#0B244C]"}`}>
            {label}
          </Link>
        ))}
      </div>
      {rows.length === 0 ? <EmptyState title="Nenhum orçamento" body="Abra um orçamento com procedimento específico e região, quando a especialidade exigir." /> : (
        <Panel className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-[#E8EEF6] text-left text-[#0B244C]">
              <tr>
                <th className="px-3 py-2">Número</th>
                <th className="px-3 py-2">Paciente</th>
                <th className="px-3 py-2">Título</th>
                <th className="px-3 py-2">Valor</th>
                <th className="px-3 py-2">Situação</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((budget) => {
                const total = bundle.items.filter((item) => item.budgetId === budget.id).reduce((sum, item) => sum + item.priceCents, 0);
                return (
                  <tr key={budget.id} className="border-t border-[#EEF1F4]">
                    <td className="px-3 py-2"><Link className="text-[#0F4A9A]" href={`/orcamentos/${budget.id}`}>#{budget.number}</Link></td>
                    <td className="px-3 py-2">{names.get(budget.patientId)}</td>
                    <td className="px-3 py-2">{budget.title}</td>
                    <td className="px-3 py-2">{formatCents(total)}</td>
                    <td className="px-3 py-2"><StatusBadge value={budget.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}
