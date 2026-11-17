import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { LoginForm } from "./login-form";
import { LoginShowcase } from "./showcase";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const ctx = await getContext();
  if (ctx?.clinic) redirect("/");
  const erro = (await searchParams).erro;
  return (
    <main className="co-login">
      <LoginShowcase />
      <section className="co-login-panel">
        <div className="co-login-card">
          <div className="login-card-logo">
            <span className="co-mark" aria-hidden="true"><i /><i /><i /><i /></span>
            <div>
              <span>controle</span>
              <strong>CLÍNICO</strong>
            </div>
          </div>
          <LoginForm erro={erro} />
          <div className="login-seals" aria-label="Selos da clínica">
            <div className="login-seal">
              <svg width="42" height="42" viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="20" fill="#12315f" stroke="#7dffe0" /><path d="M12 22l6 6 12-14" fill="none" stroke="#fff" strokeWidth="3" /></svg>
              Dados protegidos
            </div>
            <div className="login-seal">
              <svg width="42" height="42" viewBox="0 0 42 42" aria-hidden="true"><rect x="6" y="6" width="30" height="30" rx="8" fill="#0f4a9a" /><path d="M14 22h14M21 15v14" stroke="#fff" strokeWidth="3" /></svg>
              Clínica verificada
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
