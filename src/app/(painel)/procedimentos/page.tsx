import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { formatCents } from "@/lib/format";
import { writeOffProcedure } from "@/server/actions/clinical";
import { ActionForm } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Panel, controlClass } from "@/components/fields";
import { StatusBadge } from "@/components/status-badge";

const FILTERS = [
  ["em_aberto", "Em aberto"],
  ["aguardando_aprovacao", "Aguardando aprovação"],
  ["contratado", "Contratados"],
  ["realizado", "Realizados"],
] as const;

export default async function ProceduresPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const params = await searchParams;
  const status = params.status || "contratado";
  const bundle = await loadBundle(ctx.clinic.id);
  const names = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const rows = bundle.items.filter((item) => {
    const budget = bundle.budgets.find((candidate) => candidate.id === item.budgetId);
    if (!budget) return false;
    if (status === "aguardando_aprovacao" || status === "em_aberto") return budget.status === status;
    return item.status === status;
  });

  return (
    <div>
      <PageHeader title="Procedimentos" description="Baixa só acontece com contrato vigente, nome específico e região quando a especialidade exige." />
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => (
          <Link key={value} href={`/procedimentos?status=${value}`} className={`rounded-full px-3 py-1 text-sm ${status === value ? "bg-[#2267B8] text-white" : "bg-white text-[#0B244C]"}`}>{label}</Link>
        ))}
      </div>
      {rows.length === 0 ? <EmptyState title="Nada nesta situação" body="Troque o filtro ou abra um orçamento." /> : (
        <div className="grid gap-3">
          {rows.map((item) => {
            const budget = bundle.budgets.find((candidate) => candidate.id === item.budgetId);
            return (
              <Panel key={item.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-[#173942]">{item.name}{item.regionCode ? ` · ${item.regionCode}` : " · sem região"}</p>
                    <p className="text-sm text-[#5C6B78]">{names.get(budget?.patientId ?? "")} · {formatCents(item.priceCents)}</p>
                  </div>
                  <StatusBadge value={item.status} />
                </div>
                <Link href={`/orcamentos/${item.budgetId}`} className="mt-2 inline-block text-sm text-[#0F4A9A]">Abrir orçamento</Link>
                {item.status === "contratado" ? (
                  <div className="mt-3">
                    <ActionForm action={writeOffProcedure} submitLabel="Dar baixa">
                      <input type="hidden" name="itemId" value={item.id} />
                      <Field label="Data da execução"><input type="date" name="occurredOn" className={controlClass} /></Field>
                      <Field label="Profissional">
                        <select name="professionalId" className={controlClass}>
                          {bundle.professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                        </select>
                      </Field>
                      <Field label="Nota"><input name="notes" className={controlClass} /></Field>
                    </ActionForm>
                  </div>
                ) : null}
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
