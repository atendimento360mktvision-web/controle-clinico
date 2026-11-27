"use server";

import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { parseMoneyToCents, todayISO, toIsoDate } from "@/lib/format";
import { addMonthsISO } from "@/lib/installments";
import { writeAudit } from "../audit";
import { guard, refresh, type ActionResult } from "../guard";

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

async function ownAccount(clinicId: string, accountId: string) {
  if (!accountId) return null;
  const [account] = await db
    .select()
    .from(schema.bankAccounts)
    .where(and(eq(schema.bankAccounts.id, accountId), eq(schema.bankAccounts.clinicId, clinicId)))
    .limit(1);
  return account ?? null;
}

export async function saveBankAccount(formData: FormData): Promise<ActionResult> {
  const access = await guard("financeiro");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const name = str(formData, "name");
  if (name.length < 2) return { ok: false, error: "Informe o nome da conta." };
  const opening = parseMoneyToCents(str(formData, "opening") || "0");
  if (opening === null) return { ok: false, error: "Saldo inicial inválido." };
  const id = crypto.randomUUID();
  await db.insert(schema.bankAccounts).values({
    id,
    clinicId: access.ctx.clinic.id,
    name,
    kind: str(formData, "kind") === "caixa" ? "caixa" : "banco",
    openingCents: opening,
  });
  await writeAudit({
    organizationId: access.ctx.clinic.organizationId,
    clinicId: access.ctx.clinic.id,
    userId: access.ctx.user.id,
    action: "caixa.conta",
    entity: "conta_bancaria",
    entityId: id,
    summary: `Conta ${name} criada.`,
  });
  refresh();
  return { ok: true, id, message: "Conta criada." };
}

export async function savePayable(formData: FormData): Promise<ActionResult> {
  const access = await guard("financeiro");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const description = str(formData, "description");
  if (description.length < 3) return { ok: false, error: "Descreva a conta." };
  const amount = parseMoneyToCents(str(formData, "amount"));
  if (!amount || amount <= 0) return { ok: false, error: "Informe o valor." };
  const dueDate = toIsoDate(str(formData, "dueDate"));
  if (!dueDate) return { ok: false, error: "Informe o vencimento (dd/mm/aaaa)." };
  const repeat = Math.min(24, Math.max(1, Math.floor(Number(str(formData, "repeat") || 1)) || 1));
  const rows = Array.from({ length: repeat }, (_, index) => ({
    id: crypto.randomUUID(),
    clinicId: access.ctx!.clinic!.id,
    supplier: str(formData, "supplier"),
    category: str(formData, "category") || "outros",
    description: repeat > 1 ? `${description} (${index + 1}/${repeat})` : description,
    amountCents: amount,
    dueDate: addMonthsISO(dueDate, index),
    status: "aberto",
  }));
  await db.insert(schema.payables).values(rows);
  await writeAudit({
    organizationId: access.ctx.clinic.organizationId,
    clinicId: access.ctx.clinic.id,
    userId: access.ctx.user.id,
    action: "pagar.lancar",
    entity: "conta_pagar",
    entityId: rows[0].id,
    summary: `${repeat} conta(s) a pagar: ${description}.`,
  });
  refresh();
  return { ok: true, id: rows[0].id, message: repeat > 1 ? `${repeat} contas lançadas.` : "Conta lançada." };
}

export async function payPayable(formData: FormData): Promise<ActionResult> {
  const access = await guard("financeiro");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const clinic = access.ctx.clinic;
  const id = str(formData, "payableId");
  const [payable] = await db
    .select()
    .from(schema.payables)
    .where(and(eq(schema.payables.id, id), eq(schema.payables.clinicId, clinic.id)))
    .limit(1);
  if (!payable) return { ok: false, error: "Conta não encontrada." };
  if (payable.status === "pago") return { ok: false, error: "Esta conta já foi paga." };
  const account = await ownAccount(clinic.id, str(formData, "accountId"));
  const paidOn = toIsoDate(str(formData, "paidOn")) || todayISO();
  const updated = await db
    .update(schema.payables)
    .set({ status: "pago", paidAt: new Date(`${paidOn}T12:00:00-03:00`), method: str(formData, "method") || "pix", bankAccountId: account?.id ?? null })
    .where(and(eq(schema.payables.id, id), eq(schema.payables.status, "aberto")))
    .returning({ id: schema.payables.id });
  if (!updated.length) return { ok: false, error: "Esta conta já foi paga." };
  if (account) {
    await db.insert(schema.bankMoves).values({
      id: crypto.randomUUID(),
      clinicId: clinic.id,
      accountId: account.id,
      kind: "saida",
      amountCents: payable.amountCents,
      occurredOn: paidOn,
      description: `Pagamento: ${payable.description}${payable.supplier ? ` · ${payable.supplier}` : ""}`,
      payableId: payable.id,
    });
  }
  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "pagar.baixa",
    entity: "conta_pagar",
    entityId: id,
    summary: `Baixa de ${payable.description}.`,
  });
  refresh();
  return { ok: true, id, message: "Baixa registrada." };
}

export async function addBankMove(formData: FormData): Promise<ActionResult> {
  const access = await guard("financeiro");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const account = await ownAccount(access.ctx.clinic.id, str(formData, "accountId"));
  if (!account) return { ok: false, error: "Escolha a conta." };
  const amount = parseMoneyToCents(str(formData, "amount"));
  if (!amount || amount <= 0) return { ok: false, error: "Informe o valor." };
  const description = str(formData, "description");
  if (description.length < 3) return { ok: false, error: "Descreva o movimento." };
  const id = crypto.randomUUID();
  await db.insert(schema.bankMoves).values({
    id,
    clinicId: access.ctx.clinic.id,
    accountId: account.id,
    kind: str(formData, "kind") === "saida" ? "saida" : "entrada",
    amountCents: amount,
    occurredOn: toIsoDate(str(formData, "occurredOn")) || todayISO(),
    description,
  });
  refresh();
  return { ok: true, id, message: "Movimento lançado." };
}

export async function toggleReconciled(formData: FormData): Promise<ActionResult> {
  const access = await guard("financeiro");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const id = str(formData, "moveId");
  const [move] = await db
    .select()
    .from(schema.bankMoves)
    .where(and(eq(schema.bankMoves.id, id), eq(schema.bankMoves.clinicId, access.ctx.clinic.id)))
    .limit(1);
  if (!move) return { ok: false, error: "Movimento não encontrado." };
  await db.update(schema.bankMoves).set({ reconciled: !move.reconciled }).where(eq(schema.bankMoves.id, id));
  refresh();
  return { ok: true, id, message: move.reconciled ? "Conciliação desfeita." : "Conciliado com o extrato." };
}
