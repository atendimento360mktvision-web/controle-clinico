"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { saveChart } from "@/server/actions/clinical";

export function OdontogramPanel({
  patientId,
  initial,
}: {
  patientId: string;
  initial: Record<string, unknown> | null;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [Chart, setChart] = useState<React.ComponentType<{
    language?: "pt-br";
    numberingSystem?: "FDI";
    darkMode?: boolean;
    enableNotes?: boolean;
  }> | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  async function load() {
    try {
      const mod = await import("react-advanced-odontogram");
      await import("react-advanced-odontogram/style.css");
      if (initial) mod.importStatus(initial);
      setChart(() => mod.OdontogramShell);
    } catch (error) {
      setFailed(error instanceof Error ? error.message : "Falha ao abrir o odontograma.");
    }
  }

  if (failed) return <p className="text-sm text-red-700">{failed}</p>;
  if (!Chart) {
    return (
      <div className="grid gap-2">
        <p className="text-sm text-[#5C6B78]">
          Odontograma FDI em português, ativo porque esta unidade atende odontologia.
        </p>
        <Button type="button" className="h-9 w-fit bg-[#0F4A9A]" onClick={load}>
          Abrir odontograma
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <Chart language="pt-br" numberingSystem="FDI" darkMode={false} enableNotes />
      <Button
        type="button"
        className="h-9 w-fit bg-[#0F4A9A]"
        onClick={async () => {
          const mod = await import("react-advanced-odontogram");
          const chart = mod.getStatusChart() as Record<string, unknown>;
          const result = await saveChart(patientId, chart ?? {});
          setMessage(result.ok ? "Odontograma salvo no prontuário." : result.error);
        }}
      >
        Salvar odontograma
      </Button>
      {message ? <p className="text-sm text-[#173942]">{message}</p> : null}
    </div>
  );
}
