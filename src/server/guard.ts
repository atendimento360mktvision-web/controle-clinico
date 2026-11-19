import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getContext, type AppContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { db, schema } from "@/db";

export type ActionResult = { ok: true; message?: string; id?: string; ids?: string[]; href?: string } | { ok: false; error: string };

export async function guard(action: string): Promise<{ ctx: AppContext; error: null } | { ctx: null; error: string }> {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role) return { ctx: null, error: "Faça login para continuar." };
  if (!can(ctx.role, action)) return { ctx: null, error: "Seu perfil não pode fazer esta ação." };
  return { ctx, error: null };
}

export function refresh() {
  revalidatePath("/", "layout");
}

export async function patientInClinic(clinicId: string, patientId: string) {
  const [row] = await db
    .select()
    .from(schema.patients)
    .where(and(eq(schema.patients.id, patientId), eq(schema.patients.clinicId, clinicId)))
    .limit(1);
  return row ?? null;
}
