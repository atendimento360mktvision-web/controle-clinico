"use server";

import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

export async function confirmPublicAppointment(token: string) {
  const clean = token.trim();
  if (!/^[a-z0-9]+$/i.test(clean)) return { ok: false as const, error: "Link inválido." };
  const [row] = await db.select().from(schema.appointmentConfirmations).where(eq(schema.appointmentConfirmations.token, clean)).limit(1);
  if (!row) return { ok: false as const, error: "Este link não existe." };
  const [appointment] = await db.select().from(schema.appointments).where(eq(schema.appointments.id, row.appointmentId)).limit(1);
  if (!appointment || ["cancelado", "faltou", "concluido"].includes(appointment.status)) {
    return { ok: false as const, error: "Este horário não está mais disponível para confirmação." };
  }
  await db.update(schema.appointments).set({ status: "confirmado", updatedAt: new Date() }).where(eq(schema.appointments.id, appointment.id));
  return { ok: true as const };
}
