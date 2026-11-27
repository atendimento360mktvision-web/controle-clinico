import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { addDaysISO, todayISO } from "@/lib/format";

export async function loadFinance(clinicId: string) {
  const [accounts, payables, moves] = await Promise.all([
    db.select().from(schema.bankAccounts).where(eq(schema.bankAccounts.clinicId, clinicId)).orderBy(schema.bankAccounts.name),
    db.select().from(schema.payables).where(eq(schema.payables.clinicId, clinicId)).orderBy(schema.payables.dueDate),
    db.select().from(schema.bankMoves).where(eq(schema.bankMoves.clinicId, clinicId)).orderBy(desc(schema.bankMoves.occurredOn), desc(schema.bankMoves.createdAt)),
  ]);
  const balances = new Map<string, number>(accounts.map((account) => [account.id, account.openingCents]));
  for (const move of moves) {
    balances.set(move.accountId, (balances.get(move.accountId) ?? 0) + (move.kind === "saida" ? -move.amountCents : move.amountCents));
  }
  const today = todayISO();
  const in30 = addDaysISO(today, 30);
  const open = payables.filter((item) => item.status === "aberto");
  return {
    accounts,
    payables,
    moves,
    balances,
    cashCents: [...balances.values()].reduce((sum, value) => sum + value, 0),
    payableOpenCents: open.reduce((sum, item) => sum + item.amountCents, 0),
    payableOverdueCents: open.filter((item) => item.dueDate < today).reduce((sum, item) => sum + item.amountCents, 0),
    payableNext30Cents: open.filter((item) => item.dueDate >= today && item.dueDate <= in30).reduce((sum, item) => sum + item.amountCents, 0),
    unreconciled: moves.filter((move) => !move.reconciled).length,
  };
}
