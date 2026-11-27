"use server";

import { db, schema } from "@/db";
import { parseMoneyToCents } from "@/lib/format";
import { GOAL_KINDS } from "@/lib/goals";
import { writeAudit } from "../audit";
import { guard, refresh, type ActionResult } from "../guard";

export async function saveGoals(formData: FormData): Promise<ActionResult> {
  const access = await guard("faturamento");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const month = String(formData.get("month") ?? "");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return { ok: false, error: "Mês inválido." };
  let saved = 0;
  for (const [kind, , money] of GOAL_KINDS) {
    const raw = String(formData.get(kind) ?? "").trim();
    if (!raw) continue;
    const target = money ? parseMoneyToCents(raw) : Math.round(Number(raw));
    if (target === null || !Number.isFinite(target) || target < 0) return { ok: false, error: `Valor inválido em ${kind}.` };
    await db
      .insert(schema.goals)
      .values({ id: crypto.randomUUID(), clinicId: access.ctx.clinic.id, month, kind, target })
      .onConflictDoUpdate({ target: [schema.goals.clinicId, schema.goals.month, schema.goals.kind], set: { target, updatedAt: new Date() } });
    saved += 1;
  }
  await writeAudit({
    organizationId: access.ctx.clinic.organizationId,
    clinicId: access.ctx.clinic.id,
    userId: access.ctx.user.id,
    action: "metas.salvar",
    entity: "meta",
    entityId: month,
    summary: `Metas de ${month}: ${saved} definida(s).`,
  });
  refresh();
  return { ok: true, message: "Metas salvas." };
}
