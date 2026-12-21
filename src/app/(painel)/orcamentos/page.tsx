import Link from "next/link";
import { getContext } from "@/lib/context";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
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
  // Uma consulta só: orçamento, paciente, total e se tem item realizado (antes carregava a clínica inteira).
  const all = await db
    .select({
      id: schema.budgets.id,
      number: schema.budgets.number,
      title: schema.budgets.title,
      status: schema.budgets.status,
      patientName: schema.patients.fullName,
      total: sql<number>`coalesce((select sum(${schema.budgetItems.priceCents}) from ${schema.budgetItems} where ${schema.budgetItems.budgetId} = ${schema.budgets.id}), 0)`.mapWith(Number),
      done: sql<boolean>`exists (select 1 from ${schema.budgetItems} where ${schema.budgetItems.budgetId} = ${schema.budgets.id} and ${schema.budgetItems.status} = 'realizado')`,
    })
    .from(schema.budgets)
    .leftJoin(schema.patients, eq(schema.patients.id, schema.budgets.patientId))
    .where(eq(schema.budgets.clinicId, ctx.clinic.id))
    .orderBy(desc(schema.budgets.number));
  const rows = all.filter((budget) => {
    if (!status) return true;
    if (status === "realizado") return budget.done;
    return budget.status === status;
  });

  return (
    <div>
      <PageHeader icon="request_quote" title="Orçamentos" description="Em aberto, aguardando aprovação, contratados e realizados.">
        <Button nativeButton={false} render={<Link prefetch={false} href="/orcamentos/novo" />} className="h-9 bg-[#0F4A9A]">Novo orçamento</Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => (
          <Link prefetch={false} key={label} href={value ? `/orcamentos?status=${value}` : "/orcamentos"} className={`rounded-full px-3 py-1 text-sm ${status === value || (!status && !value) ? "bg-[#2267B8] text-white" : "bg-white text-[#0B244C]"}`}>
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
                const total = budget.total;
                return (
                  <tr key={budget.id} className="border-t border-[#EEF1F4]">
                    <td className="px-3 py-2"><Link prefetch={false} className="text-[#0F4A9A]" href={`/orcamentos/${budget.id}`}>#{budget.number}</Link></td>
                    <td className="px-3 py-2">{budget.patientName}</td>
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
