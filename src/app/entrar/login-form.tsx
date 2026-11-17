"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [show, setShow] = useState(false);

  return (
    <form
      className="grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        const form = new FormData(event.currentTarget);
        const result = await authClient.signIn.email({
          email: String(form.get("email") ?? ""),
          password: String(form.get("password") ?? ""),
          callbackURL: "/",
        });
        setPending(false);
        if (result.error) {
          setError("Não foi possível entrar. Confira o e-mail e a senha.");
          return;
        }
        window.location.href = "/";
      }}
    >
      <label className="co-field-icon">
        <span className="ms">person</span>
        <span className="sr-only">E-mail</span>
        <input name="email" type="email" autoComplete="username" required placeholder="Nome de usuário" data-testid="login-email" />
      </label>
      <label className="co-field-icon">
        <span className="ms">lock</span>
        <span className="sr-only">Senha</span>
        <input name="password" type={show ? "text" : "password"} autoComplete="current-password" required placeholder="Senha" data-testid="login-password" />
        <button type="button" className="absolute top-2 right-2 text-white/70" aria-label="Mostrar senha" onClick={() => setShow((value) => !value)}>
          <span className="ms">{show ? "visibility_off" : "visibility"}</span>
        </button>
      </label>
      <label className="flex items-start gap-2 text-xs text-white/80">
        <input type="checkbox" className="mt-0.5" />
        Eu aceito os termos de uso da plataforma para o atendimento desta clínica.
      </label>
      {error ? <p role="alert" className="rounded-lg bg-red-950/60 px-3 py-2 text-sm text-red-100">{error}</p> : null}
      <button type="submit" data-testid="login-submit" className="co-btn h-11 w-full justify-center" disabled={pending}>
        {pending ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
