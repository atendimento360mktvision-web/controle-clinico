import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { LoginForm } from "./login-form";
import { LoginShowcase } from "./showcase";

export default async function LoginPage() {
  const ctx = await getContext();
  if (ctx?.clinic) redirect("/");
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
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
