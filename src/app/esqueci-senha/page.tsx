import Link from "next/link";
import { LoginShell } from "@/components/login-shell";

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ enviado?: string; erro?: string }> }) {
  const query = await searchParams;
  const sent = query.enviado === "1";
  const error = query.erro === "limite"
    ? "Muitas tentativas. Espere um minuto e tente de novo."
    : query.erro === "email"
      ? "Informe um e-mail válido."
      : null;
  return (
    <LoginShell>
      <form className="login-fields" method="post" action="/api/esqueci-senha">
        <h2 className="login-forgot-title">Esqueci minha senha</h2>
        <p className="login-forgot-copy">Informe o e-mail da conta. Se ele existir, enviamos um link que vale por 1 hora.</p>
        <label className="co-field-icon">
          <span className="ms">mail</span>
          <span className="sr-only">E-mail</span>
          <input name="email" type="email" required autoComplete="email" placeholder="Seu e-mail" data-testid="forgot-email" />
        </label>
        {sent ? <p className="login-note" data-testid="forgot-sent">Se o e-mail existir, enviamos um link.</p> : null}
        {error ? <p role="alert" className="login-error">{error}</p> : null}
        <button type="submit" className="login-enter" data-testid="forgot-submit">Enviar link</button>
        <Link href="/entrar" className="login-forgot">Voltar ao login</Link>
      </form>
    </LoginShell>
  );
}
