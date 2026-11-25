"use server";

import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { passwordIssues } from "@/lib/password";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { refresh, type ActionResult } from "../guard";

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

export async function changeOwnPassword(formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  if (!ctx) return { ok: false, error: "Entre de novo para alterar a senha." };
  const current = str(formData, "current");
  const password = str(formData, "password");
  const confirm = str(formData, "confirm");
  const issues = passwordIssues(password, confirm);
  if (issues.length) return { ok: false, error: issues[0] };
  if (password === current) return { ok: false, error: "A nova senha precisa ser diferente da atual." };
  try {
    await auth.api.changePassword({
      body: { currentPassword: current, newPassword: password, revokeOtherSessions: true },
      headers: await headers(),
    });
  } catch {
    return { ok: false, error: "A senha atual não confere." };
  }
  await db.update(schema.user).set({ mustChangePassword: false, updatedAt: new Date() }).where(eq(schema.user.id, ctx.user.id));
  refresh();
  return { ok: true, message: "Senha alterada. As outras sessões foram encerradas." };
}
