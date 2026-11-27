"use client";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} data-testid="doc-imprimir" className="h-9 rounded-lg bg-[#0B4EA2] px-4 text-sm font-medium text-white">
      Imprimir ou salvar em PDF
    </button>
  );
}
