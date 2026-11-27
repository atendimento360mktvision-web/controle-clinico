import { formatCents } from "@/lib/format";
import { loadGestao } from "@/server/gestao-data";

function csvCell(value: string | number) {
  const text = String(value);
  return /[;"\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const params = Object.fromEntries(url.searchParams.entries());
  const data = await loadGestao(params);
  if (!data) return new Response("Sem acesso ao Painel de Gestão.", { status: 403 });
  const lines = data.filters.aba === "producao"
    ? [["Profissional", "Atendidos", "Faltas", "Produzido", "Recebido", "Comissão", "Percentual", "Base"], ...data.rows.map((row) => [row.name, row.attended, row.absences, formatCents(row.producedCents), formatCents(row.receivedCents), formatCents(row.commissionCents), row.percent, row.basis])]
    : [["Etapa", "Quantidade", "Valor", "Percentual da anterior", "Percentual do total"], ...data.steps.map((step) => [step.name, step.count, formatCents(step.cents), step.prev, step.total])];
  const body = lines.map((line) => line.map(csvCell).join(";")).join("\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="gestao-${data.filters.aba}.csv"`,
    },
  });
}
