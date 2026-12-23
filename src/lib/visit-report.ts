/**
 * Leitura do "Relatório de visitas" exportado em XML (formato NewDataSet/Table1),
 * com as colunas Num, Paciente, DtVisita, VlrPagar, VlrPago, Atendimento, Cidade e Marcado.
 * Usado para trazer o histórico de uma clínica que vem de outro sistema.
 */

export type VisitRow = {
  chart: string;
  name: string;
  date: string; // AAAA-MM-DD
  time: string | null; // HH:MM, ou null quando o relatório traz __:__
  dueCents: number;
  paidCents: number;
  codes: string[];
  rawCode: string;
  city: string;
};

const FIELDS = ["Num", "Paciente", "DtVisita", "VlrPagar", "VlrPago", "Atendimento", "Cidade", "Marcado"] as const;

function decode(text: string) {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function moneyToCents(value: string) {
  const clean = value.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  const number = Number(clean);
  return Number.isFinite(number) ? Math.round(number * 100) : 0;
}

function brDateToISO(value: string) {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : null;
}

/** Nome próprio com a primeira letra de cada palavra em maiúscula (preposições em minúscula). */
export function tidyName(value: string) {
  const small = new Set(["da", "de", "do", "das", "dos", "e"]);
  return value
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((word, index) => (index > 0 && small.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");
}

/**
 * "R/CI" vira ["R", "CI"]. Fica inteira a sigla "A/I" e qualquer combinação
 * que a clínica descreveu por inteiro (ex.: "C/CI=Consulta cirúrgica").
 */
const WHOLE_CODES = ["A/I"];
function splitCodes(value: string, labels: Labels) {
  const upper = value.toUpperCase().replace(/\s+/g, "");
  if (WHOLE_CODES.includes(upper) || labels[upper]) return [upper];
  return upper.split("/").filter(Boolean);
}

export type Labels = Record<string, string>;

/** Lê "R=Retorno; C=Consulta" (separado por ponto e vírgula ou quebra de linha). */
export function parseLabels(value: string | null | undefined): Labels {
  const labels: Labels = {};
  for (const part of (value ?? "").split(/[;\n]/)) {
    const [code, ...rest] = part.split("=");
    const label = rest.join("=").trim();
    if (code?.trim() && label) labels[code.trim().toUpperCase().replace(/\s+/g, "")] = label;
  }
  return labels;
}

export function parseVisitReport(xml: string, labels: Labels = {}): { rows: VisitRow[]; totalCents: number | null; errors: string[] } {
  if (!/<NewDataSet[\s>]/.test(xml)) return { rows: [], totalCents: null, errors: ["O arquivo não é o relatório de visitas em XML."] };
  const rows: VisitRow[] = [];
  const errors: string[] = [];
  let totalCents: number | null = null;
  const blocks = [...xml.matchAll(/<Table1>([\s\S]*?)<\/Table1>/g)].map((match) => match[1]);
  for (const [index, block] of blocks.entries()) {
    const cell: Record<string, string> = {};
    for (const field of FIELDS) {
      const found = block.match(new RegExp(`<${field}>([\\s\\S]*?)</${field}>`));
      cell[field] = found ? decode(found[1]) : "";
    }
    if (cell.Num === "Num" || cell.Paciente === "Paciente") continue; // linha de títulos
    if (!cell.Paciente) {
      if (cell.VlrPago) totalCents = moneyToCents(cell.VlrPago); // linha de total
      continue;
    }
    const date = brDateToISO(cell.DtVisita);
    if (!date) {
      errors.push(`Linha ${index + 1}: data inválida para ${cell.Paciente}.`);
      continue;
    }
    const time = /^\d{2}:\d{2}$/.test(cell.Marcado) ? cell.Marcado : null;
    rows.push({
      chart: cell.Num,
      name: tidyName(cell.Paciente),
      date,
      time,
      dueCents: moneyToCents(cell.VlrPagar),
      paidCents: moneyToCents(cell.VlrPago),
      codes: splitCodes(cell.Atendimento, labels),
      rawCode: cell.Atendimento.toUpperCase(),
      city: cell.Cidade.replace(/\s+/g, " ").trim(),
    });
  }
  return { rows, totalCents, errors };
}

/** Siglas do relatório. Só R (retorno) e C (consulta) têm significado claro; as demais ficam pela sigla. */
export const REPORT_CODE_LABEL: Record<string, string> = {
  R: "Retorno",
  C: "Consulta",
};

export function codeLabel(code: string, labels: Labels = {}) {
  return labels[code] ?? REPORT_CODE_LABEL[code] ?? code;
}

/** Tipo de visita do sistema a partir das siglas (ou do nome que a clínica deu a elas). */
export function visitKindFor(codes: string[], labels: Labels = {}) {
  const names = codes.map((code) => codeLabel(code, labels).toLowerCase());
  if (codes.includes("C") || names.some((name) => name.startsWith("consulta"))) return "avaliacao_clinico";
  if (codes[0] === "R" || names[0]?.startsWith("retorno")) return "avulso_retorno";
  if (names.some((name) => name.startsWith("cirurgia"))) return "procedimento_cirurgico";
  return "avulso_outros";
}
