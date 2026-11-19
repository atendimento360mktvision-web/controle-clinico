import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { clinicParts, formatCents, todayISO } from "@/lib/format";
import { writeOffProcedure } from "@/server/actions/clinical";
import { ActionForm } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Panel, controlClass } from "@/components/fields";
import { StatusBadge } from "@/components/status-badge";

const FILTERS = [
  ["contratado", "Contratados"],
  ["realizado", "Realizados"],
  ["em_aberto", "Em Aberto"],
  ["aguardando_aprovacao", "Aguardando Aprovação"],
  ["manutencao", "Manutenções/Sessões"],
  ["diagnostico", "Diagnósticos"],
] as const;

export default async function ProceduresPage({ searchParams }: { searchParams: Promise<{ status?: string; nome?: string; paciente?: string; periodo?: string; profissional?: string; especialidade?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const params = await searchParams;
  const status = params.status || "aguardando_aprovacao";
  const bundle = await loadBundle(ctx.clinic.id);
  const names = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const rows = bundle.items.filter((item) => {
    const budget = bundle.budgets.find((candidate) => candidate.id === item.budgetId);
    if (!budget) return false;
    const matchesStatus = status === "manutencao" ? /manuten|sess[aã]o/i.test(item.name)
      : status === "diagnostico" ? /diagn|avalia/i.test(item.name)
      : status === "aguardando_aprovacao" ? budget.status === "aguardando_aprovacao" && !["em_aberto", "realizado", "contratado"].includes(item.status)
      : status === "em_aberto" ? item.status === "em_aberto" || budget.status === "em_aberto"
      : item.status === status;
    if (!matchesStatus) return false;
    if (params.nome && !item.name.toLowerCase().includes(params.nome.toLowerCase())) return false;
    if (params.especialidade && item.specialty !== params.especialidade) return false;
    if (params.profissional && budget.professionalId !== params.profissional) return false;
    const patientName = names.get(budget.patientId) ?? "";
    if (params.paciente && !patientName.toLowerCase().includes(params.paciente.toLowerCase())) return false;
    if (params.periodo === "hoje") {
      const today = todayISO();
      if (budget.createdAt && clinicParts(budget.createdAt).isoDate !== today) return false;
    }
    return true;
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
        <form className="filter-row" method="get">
          <input type="hidden" name="status" value={status} />
          <label className="grid gap-1 text-sm">Período
            <select name="periodo" className={controlClass} defaultValue={params.periodo ?? ""}>
              <option value="">Qualquer</option>
              <option value="hoje">Hoje</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">Especialidade
            <select name="especialidade" className={controlClass} defaultValue={params.especialidade ?? ""}>
              <option value="">Todas</option>
              {Array.from(new Set(bundle.catalog.map((item) => item.specialty))).map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">Nome do procedimento<input name="nome" defaultValue={params.nome ?? ""} className={controlClass} placeholder="Nome do procedimento" /></label>
          <label className="grid gap-1 text-sm">Nome do paciente<input name="paciente" defaultValue={params.paciente ?? ""} className={controlClass} placeholder="Pesquisar paciente" /></label>
          <label className="grid gap-1 text-sm">Profissional
            <select name="profissional" className={controlClass} defaultValue={params.profissional ?? ""}>
              <option value="">Todos</option>
              {bundle.professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
          </label>
          <button className="co-btn w-fit" type="submit">Pesquisar</button>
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
                      <Field label="Data da execução"><input name="occurredOn" placeholder="dd/mm/aaaa" className={controlClass} /></Field>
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
