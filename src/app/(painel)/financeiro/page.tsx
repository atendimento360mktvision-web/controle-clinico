import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { loadBundle } from "@/server/queries";
import { loadFinance } from "@/server/finance-data";
import { formatCents, formatDateTime, formatIsoDate, todayISO } from "@/lib/format";
import { receivePayment } from "@/server/actions/admin";
import { addBankMove, payPayable, saveBankAccount, savePayable } from "@/server/actions/finance";
import { ReconcileButton } from "@/components/reconcile-button";
import { ActionForm } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Panel, controlClass } from "@/components/fields";
import { StatusBadge } from "@/components/status-badge";

const CATEGORIES = [
  ["aluguel", "Aluguel"],
  ["materiais", "Materiais e insumos"],
  ["laboratorio", "Laboratório"],
  ["salarios", "Salários e comissões"],
  ["impostos", "Impostos"],
  ["servicos", "Serviços e contas"],
  ["marketing", "Marketing"],
  ["cirurgias", "Hospital e anestesia"],
  ["outros", "Outros"],
] as const;
const CATEGORY = new Map<string, string>(CATEGORIES);
const METHODS = [["pix", "Pix"], ["dinheiro", "Dinheiro"], ["cartao", "Cartão"], ["boleto", "Boleto"], ["transferencia", "Transferência"], ["nao_informado", "Não informada"]] as const;

type Aba = "receber" | "pagar" | "caixa";

function Kpi({ label, value, tone, testid }: { label: string; value: string; tone?: "alert" | "ok"; testid?: string }) {
  return (
    <Panel>
      <p className="text-xs uppercase text-[#5C6B78]">{label}</p>
      <p data-testid={testid} className={`text-2xl font-semibold ${tone === "alert" ? "text-red-700" : tone === "ok" ? "text-emerald-700" : "text-[#0B244C]"}`}>{value}</p>
    </Panel>
  );
}

function AccountSelect({ accounts, name = "accountId" }: { accounts: { id: string; name: string }[]; name?: string }) {
  return (
    <select name={name} className={controlClass} defaultValue={accounts[0]?.id ?? ""}>
      <option value="">Sem lançar no caixa</option>
      {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
    </select>
  );
}

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ aba?: string; filtro?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role || !can(ctx.role, "financeiro")) return null;
  const params = await searchParams;
  const aba: Aba = params.aba === "pagar" || params.aba === "caixa" ? params.aba : "receber";
  const filtro = params.filtro ?? "abertos";
  const [bundle, finance, suppliers] = await Promise.all([
    loadBundle(ctx.clinic.id),
    loadFinance(ctx.clinic.id),
    db.select({ id: schema.clinicLists.id, name: schema.clinicLists.name }).from(schema.clinicLists)
      .where(and(eq(schema.clinicLists.clinicId, ctx.clinic.id), eq(schema.clinicLists.kind, "fornecedor"), eq(schema.clinicLists.active, true))),
  ]);
  const today = todayISO();
  const names = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const accounts = finance.accounts.filter((account) => account.active);
  const accountName = new Map(finance.accounts.map((account) => [account.id, account.name]));
  const open = bundle.payments.filter((payment) => payment.status === "previsto");
  const overdue = open.filter((payment) => payment.dueDate && payment.dueDate < today);
  const received = bundle.payments.filter((payment) => payment.status === "recebido");
  const receivables = (filtro === "recebidos" ? received : filtro === "vencidos" ? overdue : filtro === "todos" ? bundle.payments : open)
    .slice()
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const sum = (rows: { amountCents: number }[]) => rows.reduce((total, row) => total + row.amountCents, 0);
  const tab = (id: Aba, label: string) => (
    <Link prefetch={false} href={`/financeiro${id === "receber" ? "" : `?aba=${id}`}`} className={aba === id ? "is-on" : ""} data-testid={`fin-aba-${id}`}>{label}</Link>
  );

  return (
    <div>
      <PageHeader icon="account_balance_wallet" title="Gestão Financeira" description="Contas a receber, contas a pagar e caixa da clínica." />
      <div className="co-tabs">
        {tab("receber", "Contas a Receber")}
        {tab("pagar", "Contas a Pagar")}
        {tab("caixa", "Caixa e Bancos")}
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="A receber" value={formatCents(sum(open))} testid="fin-receber" />
        <Kpi label="Recebimentos vencidos" value={formatCents(sum(overdue))} tone={overdue.length ? "alert" : undefined} />
        <Kpi label="A pagar" value={formatCents(finance.payableOpenCents)} testid="fin-pagar" tone={finance.payableOverdueCents ? "alert" : undefined} />
        <Kpi label="Saldo em caixa" value={formatCents(finance.cashCents)} testid="fin-saldo" tone="ok" />
      </div>

      {aba === "receber" ? (
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-2 text-sm">
            {[["abertos", "A receber"], ["vencidos", "Vencidos"], ["recebidos", "Recebidos"], ["todos", "Todos"]].map(([id, label]) => (
              <Link prefetch={false} key={id} href={`/financeiro?filtro=${id}`} className={`rounded-full px-3 py-1 ${filtro === id ? "bg-[#2267B8] text-white" : "bg-white"}`}>{label}</Link>
            ))}
            <span className="ml-auto text-[#5C6B78]">Recebido no total: {formatCents(sum(received))}</span>
          </div>
          {receivables.length === 0 ? <EmptyState title="Sem títulos" body="Aprovar um orçamento gera os títulos do contrato, já parcelados." /> : receivables.map((payment) => {
            const late = payment.status === "previsto" && payment.dueDate && payment.dueDate < today;
            return (
              <Panel key={payment.id}>
                <div className="flex flex-wrap items-center justify-between gap-2" data-testid="titulo-receber">
                  <div>
                    <p className="font-medium">{names.get(payment.patientId)} · {formatCents(payment.amountCents)}</p>
                    <p className="text-sm text-[#5C6B78]">
                      {payment.notes}
                      {payment.dueDate ? ` · vence ${formatIsoDate(payment.dueDate)}` : ""}
                      {payment.paidAt ? ` · recebido ${formatDateTime(payment.paidAt)}` : ""}
                      {payment.bankAccountId ? ` · ${accountName.get(payment.bankAccountId) ?? ""}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {late ? <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">vencido</span> : null}
                    <StatusBadge value={payment.status} />
                  </div>
                </div>
                {payment.status === "previsto" ? (
                  <div className="mt-3">
                    <ActionForm action={receivePayment} submitLabel="Registrar recebimento">
                      <input type="hidden" name="paymentId" value={payment.id} />
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Field label="Forma">
                          <select name="method" className={controlClass} defaultValue="pix">
                            {METHODS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                          </select>
                        </Field>
                        <Field label="Entra na conta"><AccountSelect accounts={accounts} /></Field>
                      </div>
                    </ActionForm>
                  </div>
                ) : null}
              </Panel>
            );
          })}
        </div>
      ) : null}

      {aba === "pagar" ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid content-start gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Kpi label="Vencido" value={formatCents(finance.payableOverdueCents)} tone={finance.payableOverdueCents ? "alert" : undefined} />
              <Kpi label="Próximos 30 dias" value={formatCents(finance.payableNext30Cents)} />
            </div>
            {finance.payables.length === 0 ? <EmptyState title="Nenhuma conta a pagar" body="Lance aluguel, fornecedores, laboratório e demais despesas ao lado." /> : finance.payables.map((item) => {
              const late = item.status === "aberto" && item.dueDate < today;
              return (
                <Panel key={item.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2" data-testid="conta-pagar">
                    <div>
                      <p className="font-medium">{item.description} · {formatCents(item.amountCents)}</p>
                      <p className="text-sm text-[#5C6B78]">
                        {item.supplier ? `${item.supplier} · ` : ""}{CATEGORY.get(item.category) ?? item.category} · vence {formatIsoDate(item.dueDate)}
                        {item.paidAt ? ` · pago ${formatDateTime(item.paidAt)}` : ""}
                        {item.bankAccountId ? ` · ${accountName.get(item.bankAccountId) ?? ""}` : ""}
                      </p>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${item.status === "pago" ? "bg-emerald-50 text-emerald-700" : late ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>
                      {item.status === "pago" ? "pago" : late ? "vencido" : "em aberto"}
                    </span>
                  </div>
                  {item.status === "aberto" ? (
                    <div className="mt-3">
                      <ActionForm action={payPayable} submitLabel="Dar baixa">
                        <input type="hidden" name="payableId" value={item.id} />
                        <div className="grid gap-2 sm:grid-cols-3">
                          <Field label="Pago em"><input name="paidOn" defaultValue={formatIsoDate(today)} className={controlClass} /></Field>
                          <Field label="Forma">
                            <select name="method" className={controlClass} defaultValue="pix">
                              {METHODS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                            </select>
                          </Field>
                          <Field label="Sai da conta"><AccountSelect accounts={accounts} /></Field>
                        </div>
                      </ActionForm>
                    </div>
                  ) : null}
                </Panel>
              );
            })}
          </div>
          <Panel>
            <h2 className="mb-3 font-semibold text-[#0B244C]">Nova conta a pagar</h2>
            <ActionForm action={savePayable} submitLabel="Lançar conta">
              <Field label="Descrição"><input name="description" required data-testid="pagar-descricao" className={controlClass} placeholder="Ex.: Aluguel da sala" /></Field>
              <Field label="Fornecedor"><input name="supplier" list="fornecedores" data-testid="pagar-fornecedor" className={controlClass} /></Field>
              <datalist id="fornecedores">
                {suppliers.map((item) => <option key={item.id} value={item.name} />)}
              </datalist>
              <Field label="Categoria">
                <select name="category" className={controlClass} defaultValue="outros">
                  {CATEGORIES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </Field>
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Valor (R$)"><input name="amount" required inputMode="decimal" data-testid="pagar-valor" className={controlClass} /></Field>
                <Field label="Vencimento"><input name="dueDate" required placeholder="dd/mm/aaaa" data-testid="pagar-vencimento" className={controlClass} /></Field>
              </div>
              <Field label="Repetir por (meses)"><input name="repeat" type="number" min={1} max={24} defaultValue={1} className={controlClass} /></Field>
            </ActionForm>
          </Panel>
        </div>
      ) : null}

      {aba === "caixa" ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid content-start gap-3">
            <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {finance.accounts.map((account) => (
                <Panel key={account.id}>
                  <p className="text-xs uppercase text-[#5C6B78]">{account.kind === "caixa" ? "Caixa" : "Banco"}</p>
                  <p className="font-medium">{account.name}</p>
                  <p className="text-xl font-semibold text-[#0B244C]" data-testid="conta-saldo">{formatCents(finance.balances.get(account.id) ?? 0)}</p>
                </Panel>
              ))}
              {finance.accounts.length === 0 ? <EmptyState title="Nenhuma conta" body="Cadastre o caixa e as contas bancárias ao lado." /> : null}
            </div>
            <Panel>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-semibold text-[#0B244C]">Movimentos</h2>
                <span className="text-sm text-[#5C6B78]">{finance.unreconciled} a conciliar</span>
              </div>
              {finance.moves.length === 0 ? <p className="text-sm text-[#5C6B78]">Os recebimentos e pagamentos com conta escolhida entram aqui.</p> : (
                <ul className="grid gap-1 text-sm">
                  {finance.moves.slice(0, 200).map((move) => (
                    <li key={move.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef0f3] py-1.5" data-testid="movimento">
                      <span>{formatIsoDate(move.occurredOn)} · {move.description} · {accountName.get(move.accountId)}</span>
                      <span className="flex items-center gap-2">
                        <strong className={move.kind === "saida" ? "text-red-700" : "text-emerald-700"}>{move.kind === "saida" ? "−" : "+"}{formatCents(move.amountCents)}</strong>
                        <ReconcileButton moveId={move.id} reconciled={move.reconciled} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
          <div className="grid content-start gap-3">
            <Panel>
              <h2 className="mb-3 font-semibold text-[#0B244C]">Nova conta</h2>
              <ActionForm action={saveBankAccount} submitLabel="Criar conta">
                <Field label="Nome"><input name="name" required data-testid="caixa-nome" className={controlClass} placeholder="Ex.: Caixa da recepção" /></Field>
                <Field label="Tipo">
                  <select name="kind" className={controlClass} defaultValue="banco">
                    <option value="banco">Conta bancária</option>
                    <option value="caixa">Caixa (dinheiro)</option>
                  </select>
                </Field>
                <Field label="Saldo inicial (R$)"><input name="opening" inputMode="decimal" defaultValue="0,00" className={controlClass} /></Field>
              </ActionForm>
            </Panel>
            {accounts.length ? (
              <Panel>
                <h2 className="mb-3 font-semibold text-[#0B244C]">Lançamento avulso</h2>
                <ActionForm action={addBankMove} submitLabel="Lançar">
                  <Field label="Conta"><select name="accountId" className={controlClass}>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></Field>
                  <Field label="Tipo"><select name="kind" className={controlClass}><option value="entrada">Entrada</option><option value="saida">Saída</option></select></Field>
                  <Field label="Valor (R$)"><input name="amount" required inputMode="decimal" className={controlClass} /></Field>
                  <Field label="Data"><input name="occurredOn" defaultValue={formatIsoDate(today)} className={controlClass} /></Field>
                  <Field label="Descrição"><input name="description" required className={controlClass} placeholder="Ex.: Tarifa bancária" /></Field>
                </ActionForm>
              </Panel>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
