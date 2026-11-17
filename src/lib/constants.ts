export const APP_NAME = "ControleClínico";
export const TIMEZONE = "America/Sao_Paulo";
export const STALE_BUDGET_DAYS = 7;

export const ROLES = [
  "administrador",
  "gestor",
  "recepcao",
  "profissional",
  "financeiro",
] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  administrador: "Administrador",
  gestor: "Gestor",
  recepcao: "Recepção",
  profissional: "Profissional",
  financeiro: "Financeiro",
};

export const SPECIALTIES = [
  "odontologia",
  "clinica_geral",
  "estetica",
  "fisioterapia",
  "psicologia",
  "outro",
] as const;

export type Specialty = (typeof SPECIALTIES)[number];

export const SPECIALTY_LABEL: Record<Specialty, string> = {
  odontologia: "Odontologia",
  clinica_geral: "Clínica geral",
  estetica: "Estética",
  fisioterapia: "Fisioterapia",
  psicologia: "Psicologia",
  outro: "Outra",
};

export const ORIGINS = [
  "indicacao",
  "google",
  "instagram",
  "facebook",
  "site",
  "plano",
  "fachada",
  "outro",
] as const;

export type Origin = (typeof ORIGINS)[number];

export const ORIGIN_LABEL: Record<Origin, string> = {
  indicacao: "Indicação",
  google: "Google",
  instagram: "Instagram",
  facebook: "Facebook",
  site: "Site",
  plano: "Plano / convênio",
  fachada: "Fachada",
  outro: "Outra",
};

export const APPOINTMENT_TYPES = [
  "avaliacao",
  "procedimento",
  "retorno",
  "urgencia",
  "encaixe",
] as const;

export type AppointmentType = (typeof APPOINTMENT_TYPES)[number];

export const APPOINTMENT_TYPE_LABEL: Record<AppointmentType, string> = {
  avaliacao: "Avaliação",
  procedimento: "Procedimento",
  retorno: "Retorno",
  urgencia: "Urgência",
  encaixe: "Encaixe",
};

export const APPOINTMENT_STATUSES = [
  "agendado",
  "confirmado",
  "chegou",
  "em_atendimento",
  "concluido",
  "faltou",
  "cancelado",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const BUDGET_STATUSES = [
  "em_aberto",
  "aguardando_aprovacao",
  "contratado",
  "recusado",
] as const;

export type BudgetStatus = (typeof BUDGET_STATUSES)[number];

export const ITEM_STATUSES = [
  "em_aberto",
  "contratado",
  "realizado",
  "cancelado",
] as const;

export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const OPEN_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  "agendado",
  "confirmado",
  "chegou",
  "em_atendimento",
];

export const USAGE_ERROR_CODES = [
  "tratamento_sem_proximo_agendamento",
  "orcamento_parado",
  "procedimento_sem_baixa",
  "procedimento_generico_ou_sem_regiao",
  "atendimento_sem_procedimento",
  "cadastro_incompleto",
  "contrato_datas",
  "falta_sem_reagendamento",
] as const;

export type UsageErrorCode = (typeof USAGE_ERROR_CODES)[number];

export const USAGE_ERROR_LABEL: Record<UsageErrorCode, string> = {
  tratamento_sem_proximo_agendamento: "Tratamento sem próximo agendamento",
  orcamento_parado: "Orçamento parado",
  procedimento_sem_baixa: "Procedimento sem baixa",
  procedimento_generico_ou_sem_regiao: "Procedimento genérico ou sem região",
  atendimento_sem_procedimento: "Atendimento sem procedimento",
  cadastro_incompleto: "Cadastro incompleto",
  contrato_datas: "Contrato e datas",
  falta_sem_reagendamento: "Falta sem reagendamento",
};

export const DENTAL_REGIONS = [
  "maxila",
  "mandibula",
  "arcada superior",
  "arcada inferior",
  "sextante 1",
  "sextante 2",
  "sextante 3",
  "sextante 4",
  "sextante 5",
  "sextante 6",
  "boca",
];

export const BODY_REGIONS = [
  "face",
  "testa",
  "olheira",
  "pescoco",
  "cervical",
  "ombro",
  "lombar",
  "joelho direito",
  "joelho esquerdo",
  "corpo",
];
