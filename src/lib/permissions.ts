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
  ],
  recepcao: ["pacientes", "agenda", "fluxo", "orcamentos", "retornos", "lembretes"],
  profissional: ["pacientes", "agenda", "fluxo", "orcamentos", "baixa", "retornos", "prontuario"],
  financeiro: ["financeiro", "orcamentos", "pacientes"],
};

export function can(role: Role, action: string) {
  const granted = MATRIX[role];
  return granted.includes("*") || granted.includes(action);
}

const ROUTE_GUARDS: { prefix: string; action: string; title: string }[] = [
  { prefix: "/financeiro", action: "financeiro", title: "Financeiro" },
  { prefix: "/estoque", action: "estoque", title: "Compras e estoque" },
  { prefix: "/admin", action: "auditoria", title: "Administração" },
];

export function deniedRoute(pathname: string, role: Role | null) {
  const match = ROUTE_GUARDS.find((route) => pathname === route.prefix || pathname.startsWith(`${route.prefix}/`));
  if (!match) return null;
  if (role && can(role, match.action)) return null;
  return match.title;
}
