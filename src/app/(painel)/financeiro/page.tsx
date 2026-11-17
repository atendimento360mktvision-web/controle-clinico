import { getContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { loadBundle } from "@/server/queries";
import { formatCents, formatDateTime } from "@/lib/format";
import { receivePayment } from "@/server/actions/admin";
import { ActionForm } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Panel, controlClass } from "@/components/fields";
import { StatusBadge } from "@/components/status-badge";

export default async function FinancePage() {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role || !can(ctx.role, "financeiro")) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const names = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const open = bundle.payments.filter((payment) => payment.status === "previsto").reduce((sum, payment) => sum + payment.amountCents, 0);
  const received = bundle.payments.filter((payment) => payment.status === "recebido").reduce((sum, payment) => sum + payment.amountCents, 0);
  return (
    <div>
      <PageHeader title="Movimentações" description="Controle de cobrança: títulos a receber e recebidos. Boletos, NFS-e e comissões são fase 2." />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Panel><p className="text-xs uppercase text-[#5C6B78]">A receber</p><p className="text-2xl font-semibold text-[#0B244C]">{formatCents(open)}</p></Panel>
        <Panel><p className="text-xs uppercase text-[#5C6B78]">Recebido</p><p className="text-2xl font-semibold text-[#0B244C]">{formatCents(received)}</p></Panel>
      </div>
      {bundle.payments.length === 0 ? <EmptyState title="Sem títulos" body="Aprovar um orçamento gera um título previsto." /> : (
        <div className="grid gap-3">
          {bundle.payments.map((payment) => (
            <Panel key={payment.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{names.get(payment.patientId)} · {formatCents(payment.amountCents)}</p>
                  <p className="text-sm text-[#5C6B78]">{payment.notes} {payment.paidAt ? `· recebido ${formatDateTime(payment.paidAt)}` : ""}</p>
                </div>
                <StatusBadge value={payment.status} />
              </div>
              {payment.status === "previsto" ? (
                <div className="mt-3">
                  <ActionForm action={receivePayment} submitLabel="Registrar recebimento">
                    <input type="hidden" name="paymentId" value={payment.id} />
                    <Field label="Forma">
                      <select name="method" className={controlClass} defaultValue="pix">
                        <option value="pix">Pix</option>
                        <option value="dinheiro">Dinheiro</option>
                        <option value="cartao">Cartão</option>
                      </select>
                    </Field>
                  </ActionForm>
                </div>
              ) : null}
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
