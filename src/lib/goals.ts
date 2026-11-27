/** [tipo, rótulo, é dinheiro] */
export const GOAL_KINDS = [
  ["recebido", "Recebimentos", true],
  ["contratos", "Novos contratos (valor)", true],
  ["novos_pacientes", "Novos pacientes", false],
  ["atendimentos", "Atendimentos concluídos", false],
] as const;
