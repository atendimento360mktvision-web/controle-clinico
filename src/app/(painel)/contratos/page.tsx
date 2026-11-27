import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { can, seesRevenue } from "@/lib/permissions";
import { formatCents, formatIsoDate, todayISO } from "@/lib/format";
import { EmptyState, PageHeader, Panel } from "@/components/fields";

export default async function ContractsPage() {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role || !can(ctx.role, "orcamentos")) return null;
  const money = seesRevenue(ctx.role);
  const [contracts, payments] = await Promise.all([
    db
      .select({ contract: schema.contracts, patientName: schema.patients.fullName })
      .from(schema.contracts)
      .leftJoin(schema.patients, eq(schema.patients.id, schema.contracts.patientId))
      .where(eq(schema.contracts.clinicId, ctx.clinic.id))
      .orderBy(desc(schema.contracts.number)),
    money
      ? db.select({ contractId: schema.payments.contractId, amountCents: schema.payments.amountCents, status: schema.payments.status, dueDate: schema.payments.dueDate }).from(schema.payments).where(eq(schema.payments.clinicId, ctx.clinic.id))
      : Promise.resolve([]),
  ]);
  const today = todayISO();
  const sums = new Map<string, { received: number; open: number; late: number }>();
  for (const payment of payments) {
    if (!payment.contractId) continue;
    const row = sums.get(payment.contractId) ?? { received: 0, open: 0, late: 0 };
    if (payment.status === "recebido") row.received += payment.amountCents;
    else {
      row.open += payment.amountCents;
      if (payment.dueDate && payment.dueDate < today) row.late += payment.amountCents;
    }
    sums.set(payment.contractId, row);
  }
  return (
    <div>
      <PageHeader title="Gestão de Contratos" description="Contratos gerados na aprovação dos orçamentos, com vigência e situação dos títulos." />
      {contracts.length === 0 ? <EmptyState title="Nenhum contrato" body="Aprove um orçamento para gerar o contrato." /> : (
        <Panel className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm" data-testid="contratos-tabela">
            <thead className="bg-[#E8EEF6] text-left text-[#0B244C]">
              <tr>
                <th className="px-3 py-2">Nº</th>
                <th className="px-3 py-2">Paciente</th>
                <th className="px-3 py-2">Vigência</th>
                <th className="px-3 py-2">Total</th>
                {money ? <><th className="px-3 py-2">Recebido</th><th className="px-3 py-2">A receber</th></> : null}
                <th className="px-3 py-2">Situação</th>
              </tr>
            </thead>
            <tbody>
              {contracts.map(({ contract, patientName }) => {
                const row = sums.get(contract.id);
                const ended = contract.endDate && contract.endDate < today;
                return (
                  <tr key={contract.id} className="border-t border-[#EEF1F4]">
                    <td className="px-3 py-2">{contract.budgetId ? <Link prefetch={false} href={`/orcamentos/${contract.budgetId}`} className="text-[#0F4A9A]">#{contract.number}</Link> : `#${contract.number}`}</td>
                    <td className="px-3 py-2">{patientName}</td>
                    <td className="px-3 py-2">{formatIsoDate(contract.startDate)} a {formatIsoDate(contract.endDate)}</td>
                    <td className="px-3 py-2">{formatCents(contract.totalCents)}</td>
                    {money ? <><td className="px-3 py-2">{formatCents(row?.received ?? 0)}</td><td className="px-3 py-2">{formatCents(row?.open ?? 0)}{row?.late ? <span className="ml-1 text-xs text-red-700">({formatCents(row.late)} vencido)</span> : null}</td></> : null}
                    <td className="px-3 py-2">{contract.status === "vigente" && ended ? "vigência encerrada" : contract.status}{contract.signed ? "" : " · sem assinatura"}</td>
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
