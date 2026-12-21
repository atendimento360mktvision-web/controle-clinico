"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileInput } from "./file-input";

export function FileUploader({ patientId, accept }: { patientId: string; accept: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<{ pending: boolean; error: string | null; done: string | null }>({ pending: false, error: null, done: null });
  return (
    <form
      className="grid gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const file = input.current?.files?.[0];
        if (!file) return setState({ pending: false, error: "Escolha um arquivo.", done: null });
        if (file.size > 2 * 1024 * 1024) return setState({ pending: false, error: "Arquivo maior que 2 MB.", done: null });
        setState({ pending: true, error: null, done: null });
        const body = new FormData();
        body.set("patientId", patientId);
        body.set("file", file);
        const response = await fetch("/api/arquivos", { method: "POST", body });
        const result = (await response.json().catch(() => ({ ok: false, error: "Falha no envio." }))) as { ok: boolean; error?: string };
        if (!result.ok) return setState({ pending: false, error: result.error ?? "Falha no envio.", done: null });
        if (input.current) input.current.value = "";
        setState({ pending: false, error: null, done: `${file.name} anexado.` });
        router.refresh();
      }}
    >
      <FileInput ref={input} name="file" accept={accept} testId="arquivo-input" />
      <p className="text-xs text-[#5e6278]">Fotos (JPG, PNG, WEBP) ou PDF, até 2 MB.</p>
      <div>
        <button type="submit" disabled={state.pending} className="h-9 rounded-lg bg-[#0B4EA2] px-4 text-sm font-medium text-white disabled:opacity-60">
          {state.pending ? "Enviando..." : "Anexar ao prontuário"}
        </button>
      </div>
      {state.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      {state.done ? <p role="status" className="text-sm text-emerald-700">{state.done}</p> : null}
    </form>
  );
}
