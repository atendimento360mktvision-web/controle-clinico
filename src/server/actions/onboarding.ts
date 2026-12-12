"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";

const ALLOWED_COLORS = [
  "#2267B8", "#1A7A5E", "#7B2FBE", "#C0392B",
  "#D35400", "#16A085", "#2C3E50", "#8E44AD",
];

export async function saveOnboarding(formData: FormData) {
  const ctx = await getContext();
  if (!ctx?.clinic) redirect("/entrar");

  const name = String(formData.get("clinicName") ?? "").trim();
  const color = String(formData.get("primaryColor") ?? "");
  const specialty = String(formData.get("specialty") ?? "").trim();

  if (!name || name.length < 2) return;
  if (!ALLOWED_COLORS.includes(color)) return;
  if (!specialty) return;

  await db
    .update(schema.clinics)
    .set({
      name,
      primaryColor: color,
      specialties: [specialty],
      onboardingDone: true,
    })
    .where(eq(schema.clinics.id, ctx.clinic.id));

  redirect("/");
}
