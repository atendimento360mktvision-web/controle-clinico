import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { LoginShell } from "@/components/login-shell";
import { SignupForm } from "./signup-form";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const ctx = await getContext();
  if (ctx?.clinic) redirect("/");
  const erro = (await searchParams).erro;
  return (
    <LoginShell>
      <SignupForm erro={erro} />
    </LoginShell>
  );
}
