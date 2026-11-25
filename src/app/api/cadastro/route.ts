import { passwordIssues } from "@/lib/password";
import { authPost, rememberClinic, redirectTo } from "@/server/auth-http";
import { provisionClinic } from "@/server/provision-clinic";

export const dynamic = "force-dynamic";

function field(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

export async function POST(request: Request) {
  const form = await request.formData();
  const name = field(form, "name");
  const email = field(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const clinic = field(form, "clinic");
  if (name.length < 2 || !email.includes("@") || clinic.length < 2) {
    return redirectTo(request, "/cadastro?erro=dados");
  }
  const issues = passwordIssues(password, confirm);
  if (issues.length) return redirectTo(request, "/cadastro?erro=senha");

  const signUp = await authPost(request, "/api/auth/sign-up/email", {
    name,
    email,
    password,
    callbackURL: "/",
  });
  if (signUp.status === 429) return redirectTo(request, "/cadastro?erro=limite");
  if (!signUp.ok) {
    const body = await signUp.json().catch(() => null) as { code?: string } | null;
    const duplicate = signUp.status === 422 || body?.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL";
    return redirectTo(request, duplicate ? "/cadastro?erro=duplicado" : "/cadastro?erro=dados");
  }
  const payload = await signUp.json().catch(() => null) as { user?: { id?: string } } | null;
  const userId = payload?.user?.id;
  if (!userId) return redirectTo(request, "/cadastro?erro=dados");
  const clinicId = await provisionClinic(userId, clinic);
  const response = redirectTo(request, "/api/pos-entrar", signUp);
  rememberClinic(response, request, clinicId);
  return response;
}
