import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const ctx = await getContext();
  if (ctx?.clinic) redirect("/");
  return (
    <main className="grid min-h-screen bg-[#F2F3F5] md:grid-cols-2">
      <section className="cc-sidebar hidden flex-col justify-between p-10 text-white md:flex">
        <div>
          <p className="text-2xl font-semibold">ControleClínico</p>
          <p className="mt-2 max-w-sm text-sm text-white/75">
            Agenda, fluxo do dia, prontuário, orçamentos e retornos para clínicas de qualquer especialidade.
          </p>
        </div>
        <p className="text-sm text-white/60">O odontograma só aparece quando a especialidade da unidade pede.</p>
      </section>
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
          <h1 className="text-xl font-semibold text-[#0B244C]">Entrar</h1>
          <p className="mt-1 mb-5 text-sm text-[#5C6B78]">
            Use o usuário que a clínica liberou para o seu perfil. O cadastro público está fechado.
          </p>
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
