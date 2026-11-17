import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const ctx = await getContext();
  if (ctx?.clinic) redirect("/");
  return (
    <main className="co-login">
      <section className="co-login-story">
        <p className="text-sm font-semibold tracking-[0.2em] text-white/70">NOVIDADES</p>
        <p className="mt-3 text-xs font-bold uppercase text-emerald-300">ControleClínico</p>
        <h1 className="mt-1 max-w-xl text-4xl font-extrabold leading-tight">A clínica inteira no mesmo lugar</h1>
        <p className="mt-3 max-w-lg text-sm text-white/75">
          Agenda, fluxo do dia, prontuário e orçamentos. O lembrete de WhatsApp fica simulado até a clínica ligar um provedor.
        </p>
        <div className="mt-6 max-w-xl overflow-hidden rounded-2xl bg-white/10 p-6 ring-1 ring-white/15">
          <p className="font-semibold">Rotina do dia, sem os oito furos de registro</p>
          <p className="mt-2 text-sm text-white/70">Quem sai da consulta marca o próximo horário. Orçamento vencido não fica aberto. Telefone de familiar não entra como se fosse o do paciente.</p>
        </div>
      </section>
      <section className="co-login-panel">
        <div className="co-login-card">
          <div className="mb-6 flex items-center justify-center gap-2">
            <span className="co-mark" aria-hidden="true"><i /><i /><i /><i /></span>
            <div className="leading-none">
              <div className="text-sm font-semibold">controle</div>
              <div className="text-lg font-extrabold tracking-wide">CLÍNICO</div>
            </div>
          </div>
          <LoginForm />
          <p className="mt-6 text-center text-[11px] text-white/50">ControleClínico · gestão de clínicas</p>
        </div>
      </section>
    </main>
  );
}
