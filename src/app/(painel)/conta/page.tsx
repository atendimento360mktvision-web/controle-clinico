import { ActionForm } from "@/components/action-form";
import { PASSWORD_RULES } from "@/lib/password";
import { changeOwnPassword } from "@/server/actions/account";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ troca?: string }> }) {
  const forced = (await searchParams).troca === "1";
  return (
    <section className="mx-auto grid max-w-lg gap-4">
      <h1 className="co-title">Meu perfil</h1>
      <p className="text-sm text-[#5C6B78]">Plano CLINIC. Altere a senha da sua conta. As outras sessões são encerradas.</p>
      {forced ? <p className="rounded-lg bg-[#fff6e8] px-3 py-2 text-sm text-[#7a4b00]">Defina uma nova senha para continuar.</p> : null}
      <article className="rounded-2xl bg-white p-4 shadow-[0_4px_30px_rgba(34,36,85,0.07)]">
        <h2 className="mb-3 font-semibold">Alterar senha</h2>
        <ActionForm action={changeOwnPassword} submitLabel="Alterar senha" redirectTo="/">
          <label className="grid gap-1 text-sm">Senha atual<input name="current" type="password" required autoComplete="current-password" className="h-9 rounded-lg border px-2" data-testid="current-password" /></label>
          <label className="grid gap-1 text-sm">Nova senha<input name="password" type="password" required minLength={8} autoComplete="new-password" className="h-9 rounded-lg border px-2" data-testid="new-password" /></label>
          <label className="grid gap-1 text-sm">Confirmação<input name="confirm" type="password" required minLength={8} autoComplete="new-password" className="h-9 rounded-lg border px-2" data-testid="confirm-password" /></label>
          <ul className="password-rules">
            {PASSWORD_RULES.map((rule) => <li key={rule}>{rule}</li>)}
          </ul>
        </ActionForm>
      </article>
    </section>
  );
}
