"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/fields";

export function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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
      <Field label="E-mail">
        <Input name="email" type="email" autoComplete="username" required data-testid="login-email" className="h-9 bg-white" />
      </Field>
      <Field label="Senha">
        <Input name="password" type="password" autoComplete="current-password" required data-testid="login-password" className="h-9 bg-white" />
      </Field>
      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <Button type="submit" data-testid="login-submit" className="h-9 bg-[#0F4A9A] hover:bg-[#0B244C]" disabled={pending}>
        {pending ? "Entrando..." : "Entrar"}
      </Button>
    </form>
  );
}
