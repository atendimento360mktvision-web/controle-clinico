"use client";

import Link from "next/link";
import { useState } from "react";

export function LoginForm({ erro, senha }: { erro?: string; senha?: string }) {
  const [show, setShow] = useState(false);
  const error = erro === "limite"
    ? "Muitas tentativas. Espere um minuto e tente de novo."
    : erro
      ? "Não foi possível entrar. Confira o e-mail e a senha."
      : null;

  return (
    <form className="login-fields" method="post" action="/api/entrar">
      <label className="co-field-icon">
        <span className="ms">person</span>
        <span className="sr-only">E-mail</span>
        <input name="email" type="email" autoComplete="username" required placeholder="Nome de usuário" data-testid="login-email" />
      </label>
      <label className="co-field-icon">
        <span className="ms">lock</span>
        <span className="sr-only">Senha</span>
        <input name="password" type={show ? "text" : "password"} autoComplete="current-password" required placeholder="Senha" data-testid="login-password" />
        <button type="button" className="login-eye" aria-label="Mostrar senha" onClick={() => setShow((value) => !value)}>
          <span className="ms">{show ? "visibility_off" : "visibility"}</span>
        </button>
      </label>
      <label className="login-terms">
        <input type="checkbox" />
        <span>Eu aceito os Termos de Uso da plataforma.</span>
      </label>
      <p className="login-links">Leia os termos de uso da plataforma<br /><span>Termos do EULA</span> · <span>Termos de Privacidade</span></p>
      {senha === "1" ? <p className="login-note">Senha redefinida. Entre com a nova senha.</p> : null}
      {error ? <p role="alert" className="login-error">{error}</p> : null}
      <button type="submit" data-testid="login-submit" className="login-enter">Entrar</button>
      <Link href="/cadastro" className="login-forgot">Criar conta</Link>
      <Link href="/esqueci-senha" className="login-forgot">Esqueci minha senha</Link>
      <p className="login-foot">© ControleClínico · gestão de clínicas</p>
    </form>
  );
}
