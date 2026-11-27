export const DOCUMENT_KINDS = [
  ["prescricao", "Prescrição"],
  ["atestado", "Atestado"],
  ["exame", "Pedido de exame"],
  ["consentimento", "Termo de consentimento"],
] as const;

export type DocumentKind = (typeof DOCUMENT_KINDS)[number][0];

export const DOCUMENT_LABEL: Record<string, string> = Object.fromEntries(DOCUMENT_KINDS);

export function isDocumentKind(value: string): value is DocumentKind {
  return DOCUMENT_KINDS.some(([kind]) => kind === value);
}

/** Modelos padrão. A clínica pode editar; a versão editada fica gravada no banco. */
export const DEFAULT_TEMPLATES: Record<DocumentKind, { name: string; body: string }> = {
  prescricao: {
    name: "Prescrição simples",
    body: "Paciente: {{paciente}}\nCPF: {{cpf}}\n\nUso oral\n\n1. ________________________________\n   Tomar ____________________________\n\n2. ________________________________\n   Tomar ____________________________\n\n{{cidade}}, {{data}}.",
  },
  atestado: {
    name: "Atestado de comparecimento",
    body: "Atesto, para os devidos fins, que {{paciente}}, CPF {{cpf}}, esteve em atendimento nesta clínica em {{data}}, devendo permanecer afastado(a) de suas atividades por ____ dia(s).\n\nCID (opcional): ______\n\n{{cidade}}, {{data}}.",
  },
  exame: {
    name: "Pedido de exame",
    body: "Paciente: {{paciente}}\nNascimento: {{nascimento}}\n\nSolicito:\n\n- ________________________________\n- ________________________________\n\nIndicação clínica: ________________________________\n\n{{cidade}}, {{data}}.",
  },
  consentimento: {
    name: "Termo de consentimento",
    body: "Eu, {{paciente}}, CPF {{cpf}}, declaro que fui informado(a) por {{profissional}} sobre o procedimento ________________________________, seus benefícios, riscos, alternativas e cuidados após o tratamento, e que pude tirar todas as minhas dúvidas.\n\nAutorizo a realização do procedimento e a {{clinica}} a registrar fotografias para fins de prontuário.\n\n{{cidade}}, {{data}}.\n\n\n______________________________\nAssinatura do(a) paciente ou responsável",
  },
};

export const PLACEHOLDERS = ["paciente", "cpf", "nascimento", "data", "profissional", "conselho", "clinica", "cidade"] as const;

export function fillTemplate(body: string, values: Partial<Record<(typeof PLACEHOLDERS)[number], string>>) {
  return body.replace(/\{\{\s*([a-z]+)\s*\}\}/g, (match, key: string) => {
    const value = values[key as (typeof PLACEHOLDERS)[number]];
    return value === undefined ? match : value || "________";
  });
}
