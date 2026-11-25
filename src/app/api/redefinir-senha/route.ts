import { passwordIssues } from "@/lib/password";
import { authPost, redirectTo } from "@/server/auth-http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const form = await request.formData();
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const back = `/redefinir-senha?token=${encodeURIComponent(token)}`;
  if (!token) return redirectTo(request, "/redefinir-senha?erro=token");
  if (passwordIssues(password, confirm).length) return redirectTo(request, `${back}&erro=senha`);
  const reset = await authPost(request, "/api/auth/reset-password", { newPassword: password, token });
  if (reset.status === 429) return redirectTo(request, `${back}&erro=limite`);
  if (!reset.ok) return redirectTo(request, `${back}&erro=token`);
  return redirectTo(request, "/entrar?senha=1");
}
