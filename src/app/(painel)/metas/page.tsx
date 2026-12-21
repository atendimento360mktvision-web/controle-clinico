import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { GOAL_KINDS } from "@/lib/goals";
import { clinicParts, formatCents, todayISO } from "@/lib/format";
import { loadBundle } from "@/server/queries";
import { saveGoals } from "@/server/actions/goals";
import { ActionForm } from "@/components/action-form";
import { Field, PageHeader, Panel, controlClass } from "@/components/fields";

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

function shiftMonth(month: string, delta: number) {
  const [year, mon] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, mon - 1 + delta, 1));
  return date.toISOString().slice(0, 7);
}

export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role || !can(ctx.role, "faturamento")) return null;
  const params = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(params.mes ?? "") ? params.mes! : todayISO().slice(0, 7);
  const [bundle, goals] = await Promise.all([
    loadBundle(ctx.clinic.id),
    db.select().from(schema.goals).where(and(eq(schema.goals.clinicId, ctx.clinic.id), eq(schema.goals.month, month))),
  ]);
  const inMonth = (date: Date | null | undefined) => !!date && clinicParts(date).isoDate.startsWith(month);
  const actual: Record<string, number> = {
    recebido: bundle.payments.filter((payment) => payment.status === "recebido" && inMonth(payment.paidAt ?? payment.createdAt)).reduce((sum, payment) => sum + payment.amountCents, 0),
    contratos: bundle.contracts.filter((contract) => inMonth(contract.createdAt)).reduce((sum, contract) => sum + contract.totalCents, 0),
    novos_pacientes: bundle.patients.filter((patient) => inMonth(patient.createdAt)).length,
    atendimentos: bundle.appointments.filter((item) => item.status === "concluido" && inMonth(item.startAt)).length,
  };
  const target = new Map(goals.map((goal) => [goal.kind, goal.target]));
  const [year, mon] = month.split("-").map(Number);
  return (
    <div>
      <PageHeader icon="trending_up" title="Metas" description="Metas do mês e quanto já foi realizado. Os números vêm do financeiro, contratos, cadastros e agenda." />
      <div className="mb-4 flex items-center gap-3 text-sm">
        <Link prefetch={false} href={`/metas?mes=${shiftMonth(month, -1)}`} className="co-btn ghost">‹ Anterior</Link>
        <strong className="text-[#0B244C]">{MONTHS[mon - 1]} {year}</strong>
        <Link prefetch={false} href={`/metas?mes=${shiftMonth(month, 1)}`} className="co-btn ghost">Próximo ›</Link>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-3 sm:grid-cols-2">
          {GOAL_KINDS.map(([kind, label, money]) => {
            const goal = target.get(kind);
            const done = actual[kind] ?? 0;
            const percent = goal ? Math.round((done / goal) * 100) : null;
            const show = (value: number) => (money ? formatCents(value) : new Intl.NumberFormat("pt-BR").format(value));
            return (
              <Panel key={kind}>
                <p className="text-xs uppercase text-[#5C6B78]">{label}</p>
                <p className="text-2xl font-semibold text-[#0B244C]" data-testid={`meta-${kind}`}>{show(done)}</p>
                <p className="text-sm text-[#5C6B78]">{goal ? `Meta ${show(goal)} · ${percent}%` : "Sem meta definida"}</p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#eef1f5]">
                  <i className={`block h-full ${percent !== null && percent >= 100 ? "bg-emerald-500" : "bg-[#2267B8]"}`} style={{ width: `${Math.min(100, percent ?? 0)}%` }} />
                </div>
              </Panel>
            );
          })}
        </div>
        <Panel>
          <h2 className="mb-3 font-semibold text-[#0B244C]">Definir metas do mês</h2>
          <ActionForm action={saveGoals} submitLabel="Salvar metas">
            <input type="hidden" name="month" value={month} />
            {GOAL_KINDS.map(([kind, label, money]) => {
              const goal = target.get(kind);
              return (
                <Field key={kind} label={money ? `${label} (R$)` : label}>
                  <input name={kind} inputMode={money ? "decimal" : "numeric"} data-testid={`meta-input-${kind}`} defaultValue={goal === undefined ? "" : money ? (goal / 100).toFixed(2).replace(".", ",") : String(goal)} className={controlClass} />
                </Field>
              );
            })}
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
