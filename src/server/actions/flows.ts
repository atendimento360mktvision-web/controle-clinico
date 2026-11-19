"use server";

import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { todayISO } from "@/lib/format";
import { guard, refresh } from "../guard";

const STAGES = ["abordagem", "sondagem", "apresentacao", "negociacao", "fechado"];

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function saveDeal(formData: FormData) {
  const access = await guard("pacientes");
  if (!access.ctx?.clinic) return;
  const contactName = str(formData, "contactName");
  if (contactName.length < 3) return;
  const now = new Date();
  await db.insert(schema.deals).values({
    id: crypto.randomUUID(),
    clinicId: access.ctx.clinic.id,
    patientId: str(formData, "patientId") || null,
    contactName,
    phone: str(formData, "phone") || null,
    stage: "abordagem",
    valueCents: Math.round(Number(str(formData, "value") || "0") * 100),
    ownerName: access.ctx.user.name,
    createdAt: now,
    updatedAt: now,
  });
  refresh();
}

export async function moveDeal(formData: FormData) {
  const access = await guard("pacientes");
  if (!access.ctx?.clinic) return;
  const stage = str(formData, "stage");
  if (!STAGES.includes(stage)) return;
  await db.update(schema.deals).set({ stage, updatedAt: new Date() }).where(and(eq(schema.deals.id, str(formData, "id")), eq(schema.deals.clinicId, access.ctx.clinic.id)));
  refresh();
}

export async function markProcedure(formData: FormData) {
  const access = await guard("pacientes");
  if (!access.ctx?.clinic) return;
  const itemId = str(formData, "itemId");
  const done = formData.get("done") === "on";
  const [item] = await db.select().from(schema.budgetItems).where(eq(schema.budgetItems.id, itemId)).limit(1);
  if (!item) return;
  const [budget] = await db.select().from(schema.budgets).where(and(eq(schema.budgets.id, item.budgetId), eq(schema.budgets.clinicId, access.ctx.clinic.id))).limit(1);
  if (!budget) return;
  await db.update(schema.budgetItems).set({ status: done ? "realizado" : "contratado" }).where(eq(schema.budgetItems.id, itemId));
  if (done) {
    const professional = access.ctx.professional?.id
      ?? (await db.select().from(schema.professionals).where(eq(schema.professionals.clinicId, access.ctx.clinic.id)).limit(1))[0]?.id;
    if (professional) {
      await db.insert(schema.procedureEvents).values({
        id: crypto.randomUUID(),
        clinicId: access.ctx.clinic.id,
        budgetItemId: itemId,
        professionalId: professional,
        occurredOn: todayISO(),
        status: "realizado",
        notes: "Baixa pela ficha",
      });
    }
  }
  refresh();
}

export async function receivePayment(formData: FormData) {
  const access = await guard("financeiro");
  if (!access.ctx?.clinic) return;
  await db.update(schema.payments).set({ status: "recebido", paidAt: new Date() }).where(and(eq(schema.payments.id, str(formData, "id")), eq(schema.payments.clinicId, access.ctx.clinic.id)));
  refresh();
}

export async function saveStaffReminder(formData: FormData) {
  const access = await guard("lembretes");
  if (!access.ctx?.clinic) return { ok: false as const, error: access.error ?? "Faça login para continuar." };
  const body = str(formData, "body");
  if (body.length < 3) return { ok: false as const, error: "Escreva o lembrete." };
  await db.insert(schema.staffReminders).values({
    id: crypto.randomUUID(),
    clinicId: access.ctx.clinic.id,
    authorName: access.ctx.user.name,
    body,
  });
  refresh();
  return { ok: true as const };
}

export async function saveInternalMessage(formData: FormData) {
  const access = await guard("pacientes");
  if (!access.ctx?.clinic) return;
  const body = str(formData, "body");
  const room = str(formData, "room");
  if (body.length < 1 || !["administrativo", "corpo_clinico"].includes(room)) return;
  await db.insert(schema.internalMessages).values({
    id: crypto.randomUUID(),
    clinicId: access.ctx.clinic.id,
    room,
    authorName: access.ctx.user.name,
    body,
  });
  refresh();
}
