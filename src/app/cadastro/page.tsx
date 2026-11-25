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
      <form className="login-fields" method="post" action="/api/cadastro">
        <h2 className="login-forgot-title">Criar conta</h2>
        <label className="co-field-icon">
          <span className="ms">person</span>
          <span className="sr-only">Nome</span>
          <input name="name" required minLength={2} autoComplete="name" placeholder="Seu nome" data-testid="signup-name" />
        </label>
        <label className="co-field-icon">
          <span className="ms">mail</span>
          <span className="sr-only">E-mail</span>
          <input name="email" type="email" required autoComplete="email" placeholder="Seu e-mail" data-testid="signup-email" />
        </label>
        <label className="co-field-icon">
          <span className="ms">lock</span>
          <span className="sr-only">Senha</span>
          <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Senha" data-testid="signup-password" />
        </label>
        <label className="co-field-icon">
          <span className="ms">lock</span>
          <span className="sr-only">Confirmar senha</span>
          <input name="confirm" type="password" required minLength={8} autoComplete="new-password" placeholder="Confirme a senha" data-testid="signup-confirm" />
        </label>
        <ul className="login-rules">
          {PASSWORD_RULES.map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
        <label className="co-field-icon">
          <span className="ms">home</span>
          <span className="sr-only">Nome da clínica</span>
          <input name="clinic" required minLength={2} placeholder="Nome da clínica" data-testid="signup-clinic" />
        </label>
        {erro && ERRORS[erro] ? <p role="alert" className="login-error">{ERRORS[erro]}</p> : null}
        <button type="submit" className="login-enter" data-testid="signup-submit">Criar conta e entrar</button>
        <Link href="/entrar" className="login-forgot">Já tenho conta</Link>
      </form>
    </LoginShell>
  );
}
