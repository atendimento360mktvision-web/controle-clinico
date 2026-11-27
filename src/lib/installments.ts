export type Installment = { installment: number; installments: number; amountCents: number; dueDate: string; entry: boolean };

/** Soma meses a uma data aaaa-mm-dd mantendo o dia (ajusta para o último dia do mês quando faltar). */
export function addMonthsISO(iso: string, months: number) {
  const [year, month, day] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return target.toISOString().slice(0, 10);
}

/**
 * Divide o total do contrato em entrada + N parcelas mensais.
 * Os centavos que sobram da divisão vão para a primeira parcela, então a soma sempre fecha com o total.
 */
export function splitInstallments(totalCents: number, entryCents: number, count: number, entryDate: string, firstDue: string): Installment[] {
  const total = Math.max(0, Math.round(totalCents));
  const entry = Math.min(total, Math.max(0, Math.round(entryCents)));
  const rest = total - entry;
  const parts = rest > 0 ? Math.min(60, Math.max(1, Math.floor(count))) : 0;
  const out: Installment[] = [];
  if (entry > 0) out.push({ installment: 0, installments: parts, amountCents: entry, dueDate: entryDate, entry: true });
  if (parts > 0) {
    const base = Math.floor(rest / parts);
    const extra = rest - base * parts;
    for (let index = 0; index < parts; index += 1) {
      out.push({
        installment: index + 1,
        installments: parts,
        amountCents: base + (index === 0 ? extra : 0),
        dueDate: addMonthsISO(firstDue, index),
        entry: false,
      });
    }
  }
  return out;
}
