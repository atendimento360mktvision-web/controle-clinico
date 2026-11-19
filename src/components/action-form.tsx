"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/server/guard";

export function ActionForm({
  action,
  children,
  submitLabel = "Salvar",
  redirectTo,
  hideSubmit = false,
  besideSubmit,
  onSuccess,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  submitLabel?: string;
  redirectTo?: string;
  hideSubmit?: boolean;
  besideSubmit?: React.ReactNode;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        setMessage(null);
        const result = await action(new FormData(event.currentTarget));
        setPending(false);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        if (redirectTo && result.id) {
          window.location.assign(redirectTo.replace("{id}", result.id));
          return;
        }
        if (onSuccess) {
          onSuccess();
          router.refresh();
          return;
        }
        setMessage(result.message ?? "Registro salvo.");
        router.refresh();
        if (redirectTo) router.push(redirectTo);
      }}
    >
      <fieldset disabled={pending} className="grid gap-3">
        {children}
        {error ? (
          <p role="alert" data-testid="form-error" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}
        {message ? <p className="text-sm text-emerald-800">{message}</p> : null}
        {hideSubmit ? null : (
          <div className="form-actions">
            {besideSubmit}
            <Button type="submit" className="h-9 w-fit bg-[#0F4A9A] px-4 hover:bg-[#0B244C]">
              {pending ? "Salvando..." : submitLabel}
            </Button>
          </div>
        )}
      </fieldset>
    </form>
  );
}

export function fieldClass(extra = "") {
  return `h-9 w-full rounded-lg border border-[#C9D0D6] bg-white px-2.5 text-sm text-[#173942] outline-none focus:border-[#2267B8] focus:ring-2 focus:ring-[#2267B8]/30 ${extra}`;
}
