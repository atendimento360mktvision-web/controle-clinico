import { describe, expect, it } from "vitest";
import { expenseCategory, matchPatient, parseMonthlySheet } from "./monthly-sheet";
import { parseLabels, parseVisitReport, visitKindFor } from "./visit-report";

const rows = [
  ["RECEBIMENTOS", null, null, null, "DESPESAS", null],
  ["Cirurgias", null, null, null, null, null],
  ["Cirurgias Unidade B", 1000, null, null, "Salário Fulana", 500],
  ["Consultas Unidade A", null, null, null, "Aluguel Unidade A", 300.5],
  [null, null, null, null, "Internet", 99],
  ["PACIENTES.", "FATURAMENTO TOTAL", "HOSP", "ANEST", "LUCRO", null],
  ["ANA TESTE", 2000, 300, 200, 1500, 500],
  ["BRUNO EXEMPLO", 700, null, null, 700, null],
  [null, null, null, null, 2200, 1399.5],
  ["TOTAL", 3700, null, null, null, null],
];

describe("planilha de fechamento", () => {
  it("separa receitas, despesas e pacientes", () => {
    const sheet = parseMonthlySheet(rows);
    expect(sheet.errors).toEqual([]);
    expect(sheet.revenues).toEqual([{ label: "Cirurgias Unidade B", cents: 100000 }]);
    expect(sheet.expenses.map((item) => item.cents)).toEqual([50000, 30050, 9900]);
    expect(sheet.patients).toEqual([
      { name: "ANA TESTE", revenueCents: 200000, hospitalCents: 30000, anesthesiaCents: 20000 },
      { name: "BRUNO EXEMPLO", revenueCents: 70000, hospitalCents: 0, anesthesiaCents: 0 },
    ]);
    expect(sheet.totalCents).toBe(370000);
  });
  it("avisa quando o total não bate", () => {
    const broken = rows.map((row) => (row[0] === "TOTAL" ? ["TOTAL", 1, null, null, null, null] : row));
    expect(parseMonthlySheet(broken).errors).toHaveLength(1);
  });
  it("categoriza despesas", () => {
    expect(expenseCategory("13º Fulana")).toBe("salarios");
    expect(expenseCategory("Comissão Fulana")).toBe("salarios");
    expect(expenseCategory("Aluguel Unidade A")).toBe("aluguel");
    expect(expenseCategory("Internet")).toBe("servicos");
    expect(expenseCategory("Plano de saúde")).toBe("outros");
  });
  it("acha paciente por nome abreviado", () => {
    const people = [{ fullName: "Ana Maria Teste da Silva" }, { fullName: "Carla Nathally Souza" }, { fullName: "Ana Paula" }];
    expect(matchPatient("ANA TESTE", people)?.fullName).toBe("Ana Maria Teste da Silva");
    expect(matchPatient("CARLA NATHALY", people)?.fullName).toBe("Carla Nathally Souza");
    expect(matchPatient("ANA", people)).toBeNull();
    expect(matchPatient("ZECA", people)).toBeNull();
  });
});

describe("siglas informadas pela clínica", () => {
  it("lê o mapa e mantém combinações descritas", () => {
    const labels = parseLabels("R=Retorno; C/CI=Consulta cirúrgica\nCI=Cirurgia");
    expect(labels).toEqual({ R: "Retorno", "C/CI": "Consulta cirúrgica", CI: "Cirurgia" });
    const xml = `<NewDataSet><Table1><Num>1</Num><Paciente>X Y</Paciente><DtVisita>01/12/2026</DtVisita><VlrPagar>R$ 0,00</VlrPagar><VlrPago>R$ 0,00</VlrPago><Atendimento>C/CI</Atendimento><Cidade>A</Cidade><Marcado>08:00</Marcado></Table1></NewDataSet>`;
    expect(parseVisitReport(xml, labels).rows[0].codes).toEqual(["C/CI"]);
    expect(visitKindFor(["C/CI"], labels)).toBe("avaliacao_clinico");
    expect(visitKindFor(["CI"], labels)).toBe("procedimento_cirurgico");
  });
});
