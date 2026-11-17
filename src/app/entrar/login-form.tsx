"use client";

import { useState } from "react";

export function LoginForm({ erro }: { erro?: string }) {
  const [show, setShow] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [sent, setSent] = useState(false);
  const error = erro === "limite"
    ? "Muitas tentativas. Espere um minuto e tente de novo."
    : erro
      ? "Não foi possível entrar. Confira o e-mail e a senha."
      : null;

  if (forgot) {
    return (
      <form
        className="login-fields"
        onSubmit={(event) => {
          event.preventDefault();
          setSent(true);
        }}
      >
        <h2 className="login-forgot-title">Esqueci minha senha</h2>
        <p className="login-forgot-copy">Informe o e-mail de acesso. Nesta versão de demonstração a mensagem fica registrada e não é enviada.</p>
        <label className="co-field-icon">
          <span className="ms">mail</span>
          <span className="sr-only">E-mail</span>
          <input name="email" type="email" required placeholder="Seu e-mail" />
        </label>
        {sent ? <p className="login-note">Se este e-mail estiver na clínica, a orientação de acesso aparece para a recepção.</p> : null}
        <button type="submit" className="login-enter">Enviar</button>
        <button type="button" className="login-forgot" onClick={() => { setForgot(false); setSent(false); }}>Voltar ao login</button>
      </form>
    );
  }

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
      {error ? <p role="alert" className="login-error">{error}</p> : null}
      <button type="submit" data-testid="login-submit" className="login-enter">Entrar</button>
      <button type="button" className="login-forgot" onClick={() => setForgot(true)}>Esqueci minha senha</button>
      <p className="login-foot">© ControleClínico · gestão de clínicas</p>
    </form>
  );
}
