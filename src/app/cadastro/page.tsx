import Link from "next/link";
import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { PASSWORD_RULES } from "@/lib/password";
import { LoginShell } from "@/components/login-shell";

const ERRORS: Record<string, string> = {
  duplicado: "Este e-mail já tem uma conta. Entre ou redefina a senha.",
  senha: "A senha precisa ter pelo menos 8 caracteres e a confirmação precisa ser igual.",
  limite: "Muitas tentativas. Espere um minuto e tente de novo.",
  dados: "Confira nome, e-mail, senha e o nome da clínica.",
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const ctx = await getContext();
  if (ctx?.clinic) redirect("/");
  const erro = (await searchParams).erro;
  return (
    <LoginShell>
      <form className="signup-form" method="post" action="/api/cadastro">
        <h2 className="login-forgot-title">Criar conta</h2>
        <label className="signup-field">
          <span>Nome</span>
          <span className="co-field-icon">
            <span className="ms" aria-hidden="true">person</span>
            <input className="login-input" name="name" type="text" required minLength={2} autoComplete="name" placeholder="Seu nome" data-testid="signup-name" />
          </span>
        </label>
        <label className="signup-field">
          <span>E-mail</span>
          <span className="co-field-icon">
            <span className="ms" aria-hidden="true">mail</span>
            <input className="login-input" name="email" type="email" required autoComplete="email" placeholder="Seu e-mail" data-testid="signup-email" />
          </span>
        </label>
        <label className="signup-field">
          <span>Senha</span>
          <span className="co-field-icon">
            <span className="ms" aria-hidden="true">lock</span>
            <input className="login-input" name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Senha" data-testid="signup-password" />
          </span>
        </label>
        <label className="signup-field">
          <span>Confirme a senha</span>
          <span className="co-field-icon">
            <span className="ms" aria-hidden="true">lock</span>
            <input className="login-input" name="confirm" type="password" required minLength={8} autoComplete="new-password" placeholder="Confirme a senha" data-testid="signup-confirm" />
          </span>
        </label>
        <ul className="login-rules">
          {PASSWORD_RULES.map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
        <label className="signup-field">
          <span>Nome da clínica</span>
          <span className="co-field-icon">
            <span className="ms" aria-hidden="true">apartment</span>
            <input className="login-input" name="clinic" type="text" required minLength={2} placeholder="Nome da clínica" data-testid="signup-clinic" />
          </span>
        </label>
        {erro && ERRORS[erro] ? <p role="alert" className="login-error">{ERRORS[erro]}</p> : null}
        <button type="submit" className="login-enter" data-testid="signup-submit">Criar conta e entrar</button>
        <Link href="/entrar" className="login-forgot">Já tenho conta</Link>
      </form>
    </LoginShell>
  );
}
