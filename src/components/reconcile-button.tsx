"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleReconciled } from "@/server/actions/finance";

export function ReconcileButton({ moveId, reconciled }: { moveId: string; reconciled: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <button
      type="button"
      disabled={pending}
      title={error ?? (reconciled ? "Desfazer conciliação" : "Marcar como conferido no extrato")}
      className={`h-8 rounded-lg px-3 text-xs font-medium ${reconciled ? "bg-emerald-50 text-emerald-800" : "bg-[#0B4EA2] text-white"}`}
      onClick={() => start(async () => {
        const form = new FormData();
        form.set("moveId", moveId);
        const result = await toggleReconciled(form);
        setError(result.ok ? null : result.error);
        router.refresh();
      })}
    >
      {reconciled ? "Conciliado ✓" : "Conciliar"}
    </button>
  );
}
