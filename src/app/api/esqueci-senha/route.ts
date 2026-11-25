import { authPost, redirectTo } from "@/server/auth-http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!email.includes("@")) return redirectTo(request, "/esqueci-senha?erro=email");
  const reset = await authPost(request, "/api/auth/request-password-reset", { email });
  if (reset.status === 429) return redirectTo(request, "/esqueci-senha?erro=limite");
  return redirectTo(request, "/esqueci-senha?enviado=1");
}
