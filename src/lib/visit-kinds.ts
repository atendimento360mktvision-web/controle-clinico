const CLINIC_GROUPS = [
  {
    label: "Atendimento",
    color: "#2267B8",
    items: [
      ["avaliacao_clinico", "Consulta"],
      ["avulso_retorno", "Retorno"],
      ["avulso_negociacao", "Negociação"],
      ["avulso_outros", "Outros"],
    ],
  },
  {
    label: "Procedimento",
    color: "#3BAC4D",
    items: [
      ["procedimento_clinico", "Clínico"],
      ["procedimento_cirurgico", "Cirúrgico"],
    ],
  },
] as const;

const DENTAL_GROUPS = [
  {
    label: "Odontologia",
    color: "#7C3AED",
    items: [
      ["avaliacao_cirurgia", "Avaliação cirúrgica"],
      ["avaliacao_protese", "Prótese"],
      ["avaliacao_implante", "Implante"],
      ["avaliacao_ortodontia", "Ortodontia"],
      ["procedimento_protese", "Procedimento de prótese"],
      ["procedimento_implante", "Procedimento de implante"],
      ["procedimento_endodontia", "Endodontia"],
      ["orto_fixa", "Montagem fixa"],
      ["orto_movel", "Montagem móvel"],
      ["orto_contencao", "Contenção"],
      ["orto_manutencao_fixa", "Manutenção fixa"],
      ["orto_manutencao_movel", "Manutenção móvel"],
    ],
  },
] as const;

export const VISIT_GROUPS = [...CLINIC_GROUPS, ...DENTAL_GROUPS];

export function visitGroups(dental: boolean) {
  return dental ? VISIT_GROUPS : CLINIC_GROUPS;
}

export const VISIT_KINDS = VISIT_GROUPS.flatMap((group) => group.items.map(([value]) => value));

export function visitLabel(kind: string | null | undefined) {
  for (const group of VISIT_GROUPS) {
    const found = group.items.find(([value]) => value === kind);
    if (found) return `${group.label}: ${found[1]}`;
  }
  return "";
}

export function visitColor(kind: string | null | undefined, type: string) {
  for (const group of VISIT_GROUPS) {
    if (group.items.some(([value]) => value === kind)) return group.color;
  }
  if (type === "avaliacao") return "#2267B8";
  if (type === "retorno") return "#E39B3B";
  if (type === "urgencia") return "#CC1233";
  if (type === "encaixe") return "#808080";
  return "#3BAC4D";
}

export function coarseType(kind: string) {
  if (kind.startsWith("avaliacao")) return "avaliacao";
  if (kind === "avulso_retorno") return "retorno";
  return "procedimento";
}

export const CONVENIOS = ["Particular", "Unimed", "Bradesco", "SulAmérica", "Amil", "Porto"];

export const QUICK_TAGS = ["Primeira consulta", "Retorno", "Urgência", "Acompanhamento", "Pré-operatório", "Pós-operatório"];

export const PAYMENT_METHODS = [
  ["dinheiro", "Dinheiro"],
  ["pix", "Pix"],
  ["credito", "Cartão de crédito"],
  ["debito", "Cartão de débito"],
  ["boleto", "Boleto"],
  ["nao_informado", "Não informada"],
] as const;
