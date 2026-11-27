"use server";

import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { parseMoneyToCents } from "@/lib/format";
import { writeAudit } from "../audit";
import { guard, refresh, type ActionResult } from "../guard";

/** Grava a tabela de preços de um convênio. Campo vazio = usa o preço particular do catálogo. */
export async function saveInsurancePrices(formData: FormData): Promise<ActionResult> {
  const access = await guard("catalogo");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const clinic = access.ctx.clinic;
  const insuranceId = String(formData.get("insuranceId") ?? "");
  const [insurance] = await db
    .select()
    .from(schema.clinicLists)
    .where(and(eq(schema.clinicLists.id, insuranceId), eq(schema.clinicLists.clinicId, clinic.id), eq(schema.clinicLists.kind, "convenio")))
    .limit(1);
  if (!insurance) return { ok: false, error: "Convênio não encontrado." };
  const catalog = await db.select({ id: schema.catalogItems.id }).from(schema.catalogItems).where(eq(schema.catalogItems.clinicId, clinic.id));
  const existing = await db.select().from(schema.insurancePrices).where(eq(schema.insurancePrices.insuranceId, insurance.id));
  const byCatalog = new Map(existing.map((row) => [row.catalogId, row]));
  let changed = 0;
  for (const item of catalog) {
    const raw = String(formData.get(`price_${item.id}`) ?? "").trim();
    const current = byCatalog.get(item.id);
    if (!raw) {
      if (current) {
        await db.delete(schema.insurancePrices).where(eq(schema.insurancePrices.id, current.id));
        changed += 1;
      }
      continue;
    }
    const cents = parseMoneyToCents(raw);
    if (cents === null || cents <= 0) return { ok: false, error: `Valor inválido: ${raw}` };
    if (current?.priceCents === cents) continue;
    await db
      .insert(schema.insurancePrices)
      .values({ id: crypto.randomUUID(), clinicId: clinic.id, insuranceId: insurance.id, catalogId: item.id, priceCents: cents })
      .onConflictDoUpdate({ target: [schema.insurancePrices.insuranceId, schema.insurancePrices.catalogId], set: { priceCents: cents, updatedAt: new Date() } });
    changed += 1;
  }
  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "convenio.tabela",
    entity: "convenio",
    entityId: insurance.id,
    summary: `Tabela do convênio ${insurance.name}: ${changed} preço(s) alterado(s).`,
  });
  refresh();
  return { ok: true, id: insurance.id, message: `Tabela salva (${changed} alteração${changed === 1 ? "" : "es"}).` };
}
