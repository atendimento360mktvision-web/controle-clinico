export const APP_NAME = "ControleClínico";
export const TIMEZONE = "America/Sao_Paulo";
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
  "clinica_geral",
  "estetica_facial",
  "odontologia",
  "dermatologia",
  "nutricao",
  "psicologia",
  "fisioterapia",
  "otorrinolaringologia",
  "fonoaudiologia",
  "outra",
] as const;

export type Specialty = (typeof SPECIALTIES)[number];

export const SPECIALTY_LABEL: Record<Specialty, string> = {
  clinica_geral: "Clínica Geral",
  estetica_facial: "Estética Facial",
  odontologia: "Odontologia",
  dermatologia: "Dermatologia",
  nutricao: "Nutrição",
  psicologia: "Psicologia",
  fisioterapia: "Fisioterapia",
  otorrinolaringologia: "Otorrinolaringologia",
  fonoaudiologia: "Fonoaudiologia",
  outra: "Outra especialidade",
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
  "em_tratamento_sem_agenda",
  "orcamento_vencido_parado",
  "procedimento_sem_baixa",
  "procedimento_generico_ou_sem_regiao",
  "atendimento_sem_procedimento",
  "telefone_invalido",
  "cadastro_incompleto",
  "contrato_datas",
] as const;

export type UsageErrorCode = (typeof USAGE_ERROR_CODES)[number];

export const EXTRA_ALERT_CODES = ["falta_sem_reagendamento"] as const;

export type ExtraAlertCode = (typeof EXTRA_ALERT_CODES)[number];

export type AlertCode = UsageErrorCode | ExtraAlertCode;

export const USAGE_ERROR_LABEL: Record<AlertCode, string> = {
  em_tratamento_sem_agenda: "Em tratamento sem agenda",
  orcamento_vencido_parado: "Orçamento vencido parado",
  procedimento_sem_baixa: "Procedimento sem baixa",
  procedimento_generico_ou_sem_regiao: "Nome de procedimento genérico",
  atendimento_sem_procedimento: "Atendimento sem procedimento",
  telefone_invalido: "Telefone inválido",
  cadastro_incompleto: "Cadastro incompleto",
  contrato_datas: "Contrato e datas inconsistentes",
  falta_sem_reagendamento: "Falta sem reagendamento",
};

export const USAGE_ERROR_OWNER: Record<AlertCode, string> = {
  em_tratamento_sem_agenda: "Recepção",
  orcamento_vencido_parado: "Financeiro/comercial",
  procedimento_sem_baixa: "Profissional",
  procedimento_generico_ou_sem_regiao: "Profissional",
  atendimento_sem_procedimento: "Profissional",
  telefone_invalido: "Recepção",
  cadastro_incompleto: "Recepção",
  contrato_datas: "Recepção / financeiro / profissional",
  falta_sem_reagendamento: "Recepção",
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
