import { notFound } from "next/navigation";
import { getContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { loadBundle } from "@/server/queries";
import { formatCents, formatDateTime } from "@/lib/format";
import { addBudgetItem, approveBudget, registerFollowUp, setBudgetStatus, updateBudgetItem, writeOffProcedure } from "@/server/actions/clinical";
import { ActionForm } from "@/components/action-form";
import { Field, PageHeader, Panel, controlClass } from "@/components/fields";
import { StatusBadge } from "@/components/status-badge";

export default async function BudgetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const budget = bundle.budgets.find((item) => item.id === id);
  if (!budget) notFound();
  const patient = bundle.patients.find((item) => item.id === budget.patientId);
  const items = bundle.items.filter((item) => item.budgetId === budget.id);
  const contract = bundle.contracts.find((item) => item.budgetId === budget.id);
  const followups = bundle.followups.filter((item) => item.budgetId === budget.id);

  return (
    <div>
      <PageHeader icon="request_quote" title={`Orçamento #${budget.number}`} description={patient?.fullName}>
        <StatusBadge value={budget.status} />
      </PageHeader>
      {budget.status === "em_aberto" || budget.status === "aguardando_aprovacao" ? (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">
          Sem acompanhamento por mais de 7 dias, este orçamento entra no alerta de orçamento parado.
        </p>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <h2 className="mb-3 font-semibold text-[#0B244C]">Procedimentos</h2>
          <ul className="grid gap-3">
            {items.map((item) => (
              <li key={item.id} className="rounded-lg bg-[#F7F8FA] p-3 text-sm">
                <div className="mb-2 flex items-center justify-between">
                  <span>{formatCents(item.priceCents)}</span>
                  <StatusBadge value={item.status} />
                </div>
                <ActionForm action={updateBudgetItem} submitLabel="Corrigir nome e região">
                  <input type="hidden" name="itemId" value={item.id} />
                  <Field label="Nome"><input name="name" defaultValue={item.name} className={controlClass} /></Field>
                  <Field label="Região"><input name="regionCode" defaultValue={item.regionCode ?? ""} className={controlClass} /></Field>
                </ActionForm>
                {item.status === "contratado" ? (
                  <div className="mt-3">
                    <ActionForm action={writeOffProcedure} submitLabel="Dar baixa">
                      <input type="hidden" name="itemId" value={item.id} />
                      <Field label="Data"><input name="occurredOn" placeholder="dd/mm/aaaa" className={controlClass} /></Field>
                      <Field label="Profissional">
                        <select name="professionalId" className={controlClass}>
                          {bundle.professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                        </select>
                      </Field>
                    </ActionForm>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
          {budget.status !== "contratado" && budget.status !== "recusado" ? (
            <div className="mt-4">
              <h3 className="mb-2 text-sm font-semibold">Incluir procedimento</h3>
              <ActionForm action={addBudgetItem} submitLabel="Incluir">
                <input type="hidden" name="budgetId" value={budget.id} />
                <Field label="Procedimento do catálogo">
                  <select name="catalogId" className={controlClass} defaultValue="" data-testid="item-catalogo">
                    <option value="">Descrever manualmente</option>
                    {bundle.catalog.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </Field>
                <Field label="Nome, se manual"><input name="name" className={controlClass} /></Field>
                <input type="hidden" name="specialty" value={ctx.clinic.specialties[0] ?? "outra"} />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="requiresRegion" /> Exige região</label>
                <Field label="Região"><input name="regionCode" className={controlClass} /></Field>
                <Field label="Valor, se diferente da tabela"><input name="priceReais" className={controlClass} placeholder="150,00" /></Field>
                <p className="text-xs text-[#5e6278]">Sem valor digitado, vale a tabela {patient?.insurance && patient.insurance !== "Particular" ? `do convênio ${patient.insurance}` : "particular"} do catálogo.</p>
              </ActionForm>
            </div>
          ) : null}
        </Panel>
        <div className="grid gap-4 content-start">
          <Panel>
            <h2 className="mb-3 font-semibold text-[#0B244C]">Andamento</h2>
            {budget.status !== "contratado" ? (
              <div className="grid gap-3">
                {budget.status === "aguardando_aprovacao" ? null : (
                  <ActionForm action={setBudgetStatus} submitLabel="Enviar para aprovação">
                    <input type="hidden" name="budgetId" value={budget.id} />
                    <input type="hidden" name="status" value="aguardando_aprovacao" />
                  </ActionForm>
                )}
                {ctx.role && can(ctx.role, "aprovar") ? (
                <ActionForm action={approveBudget} submitLabel="Aprovar e gerar contrato">
                  <input type="hidden" name="budgetId" value={budget.id} />
                  <Field label="Início do contrato"><input name="startDate" required placeholder="dd/mm/aaaa" className={controlClass} /></Field>
                  <Field label="Fim do contrato"><input name="endDate" required placeholder="dd/mm/aaaa" className={controlClass} /></Field>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Field label="Parcelas"><input name="installments" type="number" min={1} max={60} defaultValue={1} data-testid="contrato-parcelas" className={controlClass} /></Field>
                    <Field label="Entrada (R$)"><input name="entry" inputMode="decimal" placeholder="0,00" data-testid="contrato-entrada" className={controlClass} /></Field>
                    <Field label="1º vencimento"><input name="firstDue" placeholder="dd/mm/aaaa" data-testid="contrato-vencimento" className={controlClass} /></Field>
                  </div>
                  <p className="text-xs text-[#5e6278]">Gera um título por parcela, com vencimento mensal. A entrada vence no início do contrato.</p>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="signed" value="sim" /> Contrato assinado antes de iniciar</label>
                </ActionForm>
                ) : <p className="text-sm text-[#5e6278]" data-testid="aprovacao-gestao">A aprovação e o contrato ficam com a administração ou a gestão.</p>}
                <ActionForm action={setBudgetStatus} submitLabel="Recusar">
                  <input type="hidden" name="budgetId" value={budget.id} />
                  <input type="hidden" name="status" value="recusado" />
                </ActionForm>
                <ActionForm action={setBudgetStatus} submitLabel="Cancelar orçamento parado">
                  <input type="hidden" name="budgetId" value={budget.id} />
                  <input type="hidden" name="status" value="cancelado" />
                </ActionForm>
              </div>
            ) : (
              <div className="grid gap-2">
                <p className="text-sm">Contrato #{contract?.number} de {contract?.startDate?.split("-").reverse().join("/")} a {contract?.endDate?.split("-").reverse().join("/")}. Total {formatCents(contract?.totalCents ?? 0)}.</p>
                {contract ? (
                  <ul className="grid gap-1 text-sm" data-testid="contrato-titulos">
                    {bundle.payments.filter((payment) => payment.contractId === contract.id).map((payment) => (
                      <li key={payment.id} className="flex justify-between gap-2 border-b border-[#eef0f3] py-1">
                        <span>{payment.installment === 0 ? "Entrada" : payment.installments ? `Parcela ${payment.installment}/${payment.installments}` : "Título"} · vence {payment.dueDate?.split("-").reverse().join("/")}</span>
                        <span>{formatCents(payment.amountCents)} · {payment.status === "recebido" ? "recebido" : "a receber"}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            )}
          </Panel>
          <Panel>
            <h2 className="mb-3 font-semibold text-[#0B244C]">Acompanhamento</h2>
            <ul className="mb-3 grid gap-2 text-sm">
              {followups.map((followup) => (
                <li key={followup.id}>
                  <span className="text-[#5C6B78]">{followup.authorName} · {formatDateTime(followup.createdAt)}</span>
                  <p>{followup.note}</p>
                </li>
              ))}
            </ul>
            <ActionForm action={registerFollowUp} submitLabel="Registrar contato">
              <input type="hidden" name="budgetId" value={budget.id} />
              <textarea name="note" className={`${controlClass} h-20 py-2`} placeholder="O que foi combinado com o paciente" />
            </ActionForm>
          </Panel>
        </div>
      </div>
    </div>
  );
}
