import { describe, expect, it } from "vitest";
import { addMonthsISO, splitInstallments } from "./installments";

describe("parcelas", () => {
  it("soma sempre fecha com o total", () => {
    const rows = splitInstallments(100000, 10000, 3, "2026-12-01", "2027-01-10");
    expect(rows.map((row) => row.amountCents)).toEqual([10000, 30000, 30000, 30000]);
    expect(rows.reduce((sum, row) => sum + row.amountCents, 0)).toBe(100000);
    expect(rows.map((row) => row.dueDate)).toEqual(["2026-12-01", "2027-01-10", "2027-02-10", "2027-03-10"]);
  });
  it("centavos extras ficam na primeira parcela", () => {
    const rows = splitInstallments(1000, 0, 3, "2026-12-01", "2026-12-01");
    expect(rows.map((row) => row.amountCents)).toEqual([334, 333, 333]);
  });
  it("ajusta o fim do mês", () => {
    expect(addMonthsISO("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonthsISO("2026-12-15", 2)).toBe("2027-02-15");
  });
  it("entrada igual ao total não gera parcelas", () => {
    expect(splitInstallments(5000, 9000, 4, "2026-12-01", "2027-01-01")).toHaveLength(1);
  });
});
