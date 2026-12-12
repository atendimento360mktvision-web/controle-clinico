"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";

const ALLOWED_COLORS = [
  "#2267B8", "#1A56A0", "#0E7490", "#047857",
  "#7C3AED", "#B45309", "#BE185D", "#374151",
  "#60A5FA", "#34D399", "#A78BFA", "#F472B6",
  "#FBBF24", "#FB923C", "#38BDF8", "#86EFAC",
];

export async function saveOnboarding(formData: FormData) {
  const ctx = await getContext();
  if (!ctx?.clinic) redirect("/entrar");

  const name = String(formData.get("clinicName") ?? "").trim();
  const color = String(formData.get("primaryColor") ?? "");
  const specialty = String(formData.get("specialty") ?? "").trim();

  if (!name || name.length < 2) return;
  if (!specialty) return;

  const logoFile = formData.get("logo") as File | null;
  let logo: string | undefined = undefined;
  if (logoFile && logoFile.size > 0 && logoFile.size <= 512 * 1024) {
    const buf = await logoFile.arrayBuffer();
    logo = `data:${logoFile.type};base64,${Buffer.from(buf).toString("base64")}`;
  }

  await db
    .update(schema.clinics)
    .set({
      name,
      primaryColor: ALLOWED_COLORS.includes(color) ? color : "#2267B8",
      specialties: [specialty],
      onboardingDone: true,
      ...(logo ? { logo } : {}),
    })
    .where(eq(schema.clinics.id, ctx.clinic.id));

  redirect("/");
}
