"use client";

export default function PainelError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-xl bg-white p-6">
      <h1 className="text-lg font-semibold text-[#0B244C]">Não foi possível abrir esta tela</h1>
      <p className="mt-2 text-sm text-[#5C6B78]">Tente de novo. Se o problema continuar, confira a conexão com o banco.</p>
      <button type="button" className="mt-4 h-9 rounded-lg bg-[#0F4A9A] px-4 text-sm text-white" onClick={reset}>
        Tentar de novo
      </button>
    </div>
  );
}
