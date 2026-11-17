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
