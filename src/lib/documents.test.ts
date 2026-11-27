import { describe, expect, it } from "vitest";
import { DEFAULT_TEMPLATES, fillTemplate } from "./documents";

describe("documentos", () => {
  it("preenche os campos do modelo", () => {
    expect(fillTemplate("{{paciente}} · {{cpf}} · {{data}}", { paciente: "Ana", cpf: "", data: "27/11/2026" })).toBe("Ana · ________ · 27/11/2026");
  });
  it("mantém campos desconhecidos", () => {
    expect(fillTemplate("{{outro}}", { paciente: "Ana" })).toBe("{{outro}}");
  });
  it("todos os modelos padrão citam o paciente", () => {
    for (const template of Object.values(DEFAULT_TEMPLATES)) expect(template.body).toContain("{{paciente}}");
  });
});
