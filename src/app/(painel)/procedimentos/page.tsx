import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { formatCents } from "@/lib/format";
import { writeOffProcedure } from "@/server/actions/clinical";
import { ActionForm } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Panel, controlClass } from "@/components/fields";
import { StatusBadge } from "@/components/status-badge";

const FILTERS = [
  ["contratado", "Contratados"],
  ["realizado", "Realizados"],
  ["em_aberto", "Em Aberto"],
  ["aguardando_aprovacao", "Aguardando Aprovação"],
] as const;

export default async function ProceduresPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const params = await searchParams;
  const status = params.status || "aguardando_aprovacao";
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
      <PageHeader title="Procedimentos" description="Contratados, realizados, em aberto e aguardando aprovação." />
      <div className="co-tabs">
        {FILTERS.map(([value, label]) => (
          <Link key={value} href={`/procedimentos?status=${value}`} className={status === value ? "is-on" : ""}>{label}</Link>
        ))}
      </div>
      <Panel className="mb-4">
        <h2 className="mb-3 text-lg font-extrabold">{FILTERS.find(([value]) => value === status)?.[1] ?? "Procedimentos"}</h2>
        <form className="grid max-w-3xl gap-3">
          <label className="grid gap-1 text-sm">Período<select className={controlClass} defaultValue="hoje"><option value="hoje">Hoje</option><option>Esta semana</option></select></label>
          <label className="grid gap-1 text-sm">Nome do procedimento<input className={controlClass} placeholder="Nome do procedimento" /></label>
          <label className="grid gap-1 text-sm">Nome do paciente<input className={controlClass} placeholder="Pesquisar paciente" /></label>
        </form>
      </Panel>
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
