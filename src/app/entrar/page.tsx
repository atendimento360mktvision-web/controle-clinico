import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { LoginShell } from "@/components/login-shell";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string; senha?: string }> }) {
  const ctx = await getContext();
  if (ctx?.clinic) redirect("/");
  const query = await searchParams;
  return (
    <LoginShell>
      <LoginForm erro={query.erro} senha={query.senha} />
    </LoginShell>
  );
}
