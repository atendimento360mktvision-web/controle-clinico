import type { Role } from "./constants";

const MATRIX: Record<Role, string[]> = {
  administrador: ["*"],
  gestor: [
    "pacientes",
    "agenda",
    "fluxo",
    "orcamentos",
    "baixa",
    "retornos",
    "lembretes",
    "estoque",
    "financeiro",
    "auditoria",
    "catalogo",
    "faturamento",
    "gestao",
    "clinico",
    "aprovar",
  ],
  recepcao: ["pacientes", "agenda", "fluxo", "orcamentos", "retornos", "lembretes"],
  profissional: ["pacientes", "agenda", "fluxo", "orcamentos", "baixa", "retornos", "prontuario", "clinico", "gestao"],
  financeiro: ["financeiro", "orcamentos", "pacientes", "faturamento", "gestao"],
};

export function can(role: Role, action: string) {
  const granted = MATRIX[role];
  return granted.includes("*") || granted.includes(action);
}

const ROUTE_GUARDS: { prefix: string; action: string; title: string }[] = [
  { prefix: "/financeiro", action: "financeiro", title: "Financeiro" },
  { prefix: "/estoque", action: "estoque", title: "Compras e estoque" },
  { prefix: "/admin", action: "auditoria", title: "Administração" },
  { prefix: "/gestao", action: "gestao", title: "Painel de Gestão" },
  { prefix: "/convenios", action: "catalogo", title: "Controle de Convênios" },
  { prefix: "/metas", action: "faturamento", title: "Metas" },
  { prefix: "/documentos", action: "clinico", title: "Modelos de documentos" },
];

export function deniedRoute(pathname: string, role: Role | null) {
  const match = ROUTE_GUARDS.find((route) => pathname === route.prefix || pathname.startsWith(`${route.prefix}/`));
  if (!match) return null;
  if (role && can(role, match.action)) return null;
  return match.title;
}

/** Vê valores de faturamento (produção, recebido, comissão, pipeline). */
export function seesRevenue(role: Role | null | undefined) {
  return Boolean(role && can(role, "faturamento"));
}

/** Vê e grava anamnese, anotações e odontograma. */
export function seesClinical(role: Role | null | undefined) {
  return Boolean(role && can(role, "clinico"));
}
