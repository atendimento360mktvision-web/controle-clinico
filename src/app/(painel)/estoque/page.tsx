import { getContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { loadBundle } from "@/server/queries";
import { adjustStock, createStockItem } from "@/server/actions/admin";
import { ActionForm } from "@/components/action-form";
import { Field, PageHeader, Panel, controlClass } from "@/components/fields";

export default async function StockPage() {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role || !can(ctx.role, "estoque")) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  return (
    <div>
      <PageHeader icon="inventory" title="Estoque" description="Controle básico de saldo. Compras, lotes e fornecedores ficam na fase 2." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-3">
          {bundle.stock.map((item) => (
            <Panel key={item.id} className={item.quantity < item.minQuantity ? "ring-amber-400" : ""}>
              <p className="font-medium text-[#173942]">{item.name}</p>
              <p className="text-sm text-[#5C6B78]">{item.quantity} {item.unit} · mínimo {item.minQuantity}</p>
              {item.quantity < item.minQuantity ? <p className="text-sm text-amber-800">Abaixo do mínimo.</p> : null}
              <div className="mt-3">
                <ActionForm action={adjustStock} submitLabel="Movimentar">
                  <input type="hidden" name="itemId" value={item.id} />
                  <Field label="Quantidade (use negativo para saída)"><input name="delta" type="number" className={controlClass} /></Field>
                  <Field label="Motivo"><input name="reason" className={controlClass} /></Field>
                </ActionForm>
              </div>
            </Panel>
          ))}
        </div>
        <Panel>
          <h2 className="mb-3 font-semibold">Novo produto</h2>
          <ActionForm action={createStockItem} submitLabel="Cadastrar">
            <Field label="Nome"><input name="name" className={controlClass} /></Field>
            <Field label="Unidade"><input name="unit" className={controlClass} defaultValue="un" /></Field>
            <Field label="Quantidade"><input name="quantity" type="number" className={controlClass} defaultValue={0} /></Field>
            <Field label="Mínimo"><input name="minQuantity" type="number" className={controlClass} defaultValue={1} /></Field>
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
