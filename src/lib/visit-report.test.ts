import { describe, expect, it } from "vitest";
import { codeLabel, moneyToCents, parseVisitReport, visitKindFor } from "./visit-report";

const xml = `<?xml version="1.0" standalone="yes"?>
<NewDataSet>
  <Table1><Num>Num</Num><Paciente>Paciente</Paciente><DtVisita>Dt. Visita</DtVisita><VlrPagar>Vlr. Pagar</VlrPagar><VlrPago>Vlr. Pago</VlrPago><Atendimento>Atendimento</Atendimento><Cidade>Cidade</Cidade><Marcado>Marcado</Marcado></Table1>
  <Table1><Num>000001</Num><Paciente>ANA DE TESTE</Paciente><DtVisita>01/12/2026</DtVisita><VlrPagar>R$ 1.350,50</VlrPagar><VlrPago>R$ 1.350,50</VlrPago><Atendimento>C/CI</Atendimento><Cidade>Cidade  Exemplo</Cidade><Marcado>09:30</Marcado></Table1>
  <Table1><Num>000002</Num><Paciente>Bruno Teste</Paciente><DtVisita>02/12/2026</DtVisita><VlrPagar>R$ 0,00</VlrPagar><VlrPago>R$ 0,00</VlrPago><Atendimento>A/I</Atendimento><Cidade>Outra</Cidade><Marcado>__:__</Marcado></Table1>
  <Table1><Num></Num><Paciente></Paciente><DtVisita></DtVisita><VlrPagar>R$ 1.350,50</VlrPagar><VlrPago>R$ 1.350,50</VlrPago><Atendimento></Atendimento><Cidade></Cidade><Marcado></Marcado></Table1>
</NewDataSet>`;

describe("relatório de visitas", () => {
  it("lê linhas, total e siglas", () => {
    const { rows, totalCents, errors } = parseVisitReport(xml);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(2);
    expect(totalCents).toBe(135050);
    expect(rows[0]).toMatchObject({ chart: "000001", name: "Ana de Teste", date: "2026-12-01", time: "09:30", paidCents: 135050, codes: ["C", "CI"], city: "Cidade Exemplo" });
    expect(rows[1]).toMatchObject({ time: null, codes: ["A/I"] });
  });
  it("recusa arquivo que não é o relatório", () => {
    expect(parseVisitReport("<html></html>").rows).toHaveLength(0);
  });
  it("converte valores e tipos", () => {
    expect(moneyToCents("R$ 7.700,00")).toBe(770000);
    expect(codeLabel("R")).toBe("Retorno");
    expect(visitKindFor(["R", "CI"])).toBe("avulso_retorno");
    expect(visitKindFor(["CI", "C"])).toBe("avaliacao_clinico");
    expect(visitKindFor(["M"])).toBe("avulso_outros");
  });
});
