/**
 * Leitura da planilha de fechamento mensal "Receita e Despesa" (uma aba por mês):
 * bloco RECEBIMENTOS (colunas A e B), bloco DESPESAS (colunas E e F) e o bloco
 * PACIENTES com faturamento, hospital e anestesia por paciente.
 */

export type SheetCell = string | number | boolean | Date | null;

export type MonthlySheet = {
  revenues: { label: string; cents: number }[];
  expenses: { label: string; cents: number }[];
  patients: { name: string; revenueCents: number; hospitalCents: number; anesthesiaCents: number }[];
  totalCents: number | null;
  errors: string[];
};

export const MONTHS_PT = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];

export function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function text(cell: SheetCell | undefined) {
  if (cell === null || cell === undefined) return "";
  return String(cell).replace(/\s+/g, " ").trim();
}

function cents(cell: SheetCell | undefined) {
  if (typeof cell === "number" && Number.isFinite(cell)) return Math.round(cell * 100);
  if (typeof cell === "string" && /\d/.test(cell)) {
    const number = Number(cell.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", "."));
    return Number.isFinite(number) ? Math.round(number * 100) : null;
  }
  return null;
}

export function parseMonthlySheet(rows: SheetCell[][]): MonthlySheet {
  const result: MonthlySheet = { revenues: [], expenses: [], patients: [], totalCents: null, errors: [] };
  const header = rows.findIndex((row) => normalizeText(text(row[0])) === "recebimentos");
  if (header < 0) {
    result.errors.push("A aba não tem o bloco RECEBIMENTOS.");
    return result;
  }
  let inPatients = false;
  for (const row of rows.slice(header + 1)) {
    const first = normalizeText(text(row[0]));
    if (first.startsWith("pacientes")) {
      inPatients = true;
      continue;
    }
    if (first === "total") {
      result.totalCents = cents(row[1]);
      break;
    }
    if (inPatients) {
      const name = text(row[0]);
      const revenue = cents(row[1]);
      if (name && revenue) {
        result.patients.push({ name, revenueCents: revenue, hospitalCents: cents(row[2]) ?? 0, anesthesiaCents: cents(row[3]) ?? 0 });
      }
      continue;
    }
    const revenueLabel = text(row[0]);
    const revenue = cents(row[1]);
    if (revenueLabel && revenue) result.revenues.push({ label: revenueLabel, cents: revenue });
    const expenseLabel = text(row[4]);
    const expense = cents(row[5]);
    if (expenseLabel && expense) result.expenses.push({ label: expenseLabel, cents: expense });
  }
  const sum = [...result.revenues.map((item) => item.cents), ...result.patients.map((item) => item.revenueCents)].reduce((a, b) => a + b, 0);
  if (result.totalCents !== null && result.totalCents !== sum) {
    result.errors.push(`O total da planilha (${result.totalCents / 100}) não bate com a soma das receitas (${sum / 100}).`);
  }
  return result;
}

/** Categoria de Contas a Pagar a partir do nome da despesa. */
export function expenseCategory(label: string) {
  const value = normalizeText(label);
  if (/salario|comissao|ferias|13|decimo|fgts|inss|pro labore/.test(value)) return "salarios";
  if (/aluguel|condominio/.test(value)) return "aluguel";
  if (/internet|telefone|energia|luz|agua|contador|contabil|sistema|software/.test(value)) return "servicos";
  if (/imposto|das|iss|simples/.test(value)) return "impostos";
  if (/marketing|anuncio|trafego/.test(value)) return "marketing";
  if (/material|insumo/.test(value)) return "materiais";
  return "outros";
}

/**
 * Acha o paciente pelo nome da planilha, que costuma vir abreviado ("WILLIAM JUNIOR").
 * Aceita quando todas as palavras do nome da planilha estão no cadastro e há um único candidato.
 */
export function matchPatient<T extends { fullName: string }>(name: string, patients: T[]): T | null {
  const small = new Set(["da", "de", "do", "das", "dos", "e"]);
  const words = normalizeText(name).split(" ").filter((word) => word && !small.has(word));
  if (!words.length) return null;
  const exact = patients.filter((patient) => normalizeText(patient.fullName) === normalizeText(name));
  if (exact.length === 1) return exact[0];
  const candidates = patients.filter((patient) => {
    const full = normalizeText(patient.fullName).split(" ");
    return words.every((word) => full.some((part) => part === word || (word.length >= 4 && part.startsWith(word.slice(0, Math.max(4, word.length - 1))))));
  });
  return candidates.length === 1 ? candidates[0] : null;
}
