import Link from "next/link";
import { PASSWORD_RULES } from "@/lib/password";
import { LoginShell } from "@/components/login-shell";

const ERRORS: Record<string, string> = {
  token: "Este link expirou ou já foi usado. Peça outro.",
  senha: "A senha precisa ter pelo menos 8 caracteres e a confirmação precisa ser igual.",
  limite: "Muitas tentativas. Espere um minuto e tente de novo.",
};

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string; erro?: string }> }) {
  const query = await searchParams;
  const token = query.token ?? "";
  return (
    <LoginShell>
      <form className="login-fields" method="post" action="/api/redefinir-senha">
        <h2 className="login-forgot-title">Nova senha</h2>
        <input type="hidden" name="token" value={token} />
        <label className="co-field-icon">
          <span className="ms">lock</span>
          <span className="sr-only">Nova senha</span>
          <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Nova senha" data-testid="reset-password" />
        </label>
        <label className="co-field-icon">
          <span className="ms">lock</span>
          <span className="sr-only">Confirmar senha</span>
          <input name="confirm" type="password" required minLength={8} autoComplete="new-password" placeholder="Confirme a senha" data-testid="reset-confirm" />
        </label>
        <ul className="login-rules">
          {PASSWORD_RULES.map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
        {query.erro && ERRORS[query.erro] ? <p role="alert" className="login-error" data-testid="reset-error">{ERRORS[query.erro]}</p> : null}
        <button type="submit" className="login-enter" data-testid="reset-submit" disabled={!token}>Salvar senha</button>
        {!token ? <p className="login-note">Abra o link recebido por e-mail para continuar.</p> : null}
        <Link href="/esqueci-senha" className="login-forgot">Pedir outro link</Link>
      </form>
    </LoginShell>
  );
}
