import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { formatCents } from "@/lib/format";
import { saveListItem } from "@/server/actions/admin";
import { saveInsurancePrices } from "@/server/actions/insurance";
import { ActionForm } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Panel, controlClass } from "@/components/fields";

export default async function InsurancePage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role || !can(ctx.role, "catalogo")) return null;
  const params = await searchParams;
  const clinicId = ctx.clinic.id;
  const [insurances, catalog, prices, patients] = await Promise.all([
    db.select().from(schema.clinicLists).where(and(eq(schema.clinicLists.clinicId, clinicId), eq(schema.clinicLists.kind, "convenio"))).orderBy(schema.clinicLists.name),
    db.select().from(schema.catalogItems).where(and(eq(schema.catalogItems.clinicId, clinicId), eq(schema.catalogItems.active, true))).orderBy(schema.catalogItems.name),
    db.select().from(schema.insurancePrices).where(eq(schema.insurancePrices.clinicId, clinicId)),
    db.select({ insurance: schema.patients.insurance }).from(schema.patients).where(eq(schema.patients.clinicId, clinicId)),
  ]);
  const count = new Map<string, number>();
  for (const patient of patients) {
    const key = patient.insurance || "Particular";
    count.set(key, (count.get(key) ?? 0) + 1);
  }
  const selected = insurances.find((item) => item.id === params.c) ?? insurances[0];
  const priceOf = new Map(prices.filter((row) => row.insuranceId === selected?.id).map((row) => [row.catalogId, row.priceCents]));
  return (
    <div>
      <PageHeader icon="health_and_safety" title="Controle de Convênios" description="Cadastro de convênios, tabela de preços por procedimento e pacientes vinculados. O orçamento usa o preço do convênio do paciente." />
      <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="grid content-start gap-3">
          <Panel>
            <h2 className="mb-2 font-semibold text-[#0B244C]">Convênios</h2>
            <ul className="grid gap-1 text-sm">
              <li className="flex justify-between px-2 py-1 text-[#5C6B78]"><span>Particular</span><span>{count.get("Particular") ?? 0} pac.</span></li>
              {insurances.map((item) => (
                <li key={item.id}>
                  <Link prefetch={false} href={`/convenios?c=${item.id}`} data-testid="convenio-item" className={`flex justify-between rounded-lg px-2 py-1 ${selected?.id === item.id ? "bg-[#2267B8] text-white" : "hover:bg-[#f1f4f8]"}`}>
                    <span>{item.name}{item.active ? "" : " (inativo)"}</span>
                    <span>{count.get(item.name) ?? 0} pac.</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <h2 className="mb-2 font-semibold text-[#0B244C]">Novo convênio</h2>
            <ActionForm action={saveListItem} submitLabel="Cadastrar convênio" redirectTo="/convenios?c={id}">
              <input type="hidden" name="kind" value="convenio" />
              <input type="hidden" name="active" value="on" />
              <Field label="Nome"><input name="name" required data-testid="convenio-nome" className={controlClass} placeholder="Ex.: Amil Dental" /></Field>
              <Field label="Registro ANS ou observação"><input name="detail" className={controlClass} /></Field>
            </ActionForm>
          </Panel>
        </div>
        <Panel>
          {!selected ? <EmptyState title="Nenhum convênio" body="Cadastre o primeiro convênio ao lado." /> : (
            <>
              <h2 className="mb-1 font-semibold text-[#0B244C]">Tabela de preços · {selected.name}</h2>
              <p className="mb-3 text-sm text-[#5C6B78]">Deixe em branco para usar o preço particular.</p>
              {catalog.length === 0 ? <p className="text-sm">Cadastre procedimentos no catálogo primeiro.</p> : (
                <ActionForm action={saveInsurancePrices} submitLabel="Salvar tabela">
                  <input type="hidden" name="insuranceId" value={selected.id} />
                  <div className="grid gap-1">
                    <div className="grid grid-cols-[minmax(0,1fr)_120px_140px] gap-2 border-b pb-1 text-xs uppercase text-[#5C6B78]"><span>Procedimento</span><span>Particular</span><span>Convênio (R$)</span></div>
                    {catalog.map((item) => (
                      <label key={item.id} className="grid grid-cols-[minmax(0,1fr)_120px_140px] items-center gap-2 border-b border-[#eef0f3] py-1 text-sm">
                        <span>{item.name}</span>
                        <span className="text-[#5C6B78]">{formatCents(item.priceCents)}</span>
                        <input name={`price_${item.id}`} defaultValue={priceOf.has(item.id) ? (priceOf.get(item.id)! / 100).toFixed(2).replace(".", ",") : ""} inputMode="decimal" data-testid="convenio-preco" className={controlClass} />
                      </label>
                    ))}
                  </div>
                </ActionForm>
              )}
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
