import {
  BODY_REGIONS,
  DENTAL_REGIONS,
  USAGE_ERROR_CODES,
  USAGE_ERROR_LABEL,
  USAGE_ERROR_OWNER,
  type AlertCode,
} from "./constants";
import { ageOn, onlyDigits, todayISO, zonedParts } from "./format";

export type PatientInput = {
  fullName: string;
  cpf: string;
  birthDate: string;
  phone: string;
  phoneOwner?: string;
  email?: string;
  origin: string;
  originDetail?: string;
  guardianName?: string;
  guardianPhone?: string;
  lgpdConsent?: boolean;
};

export type UsageAlert = {
  code: AlertCode;
  official: boolean;
  owner: string;
  title: string;
  message: string;
  patientId: string | null;
  patientName: string | null;
  href: string;
};

const GENERIC_NAMES = new Set([
  "procedimento",
  "procedimentos",
  "tratamento",
  "tratamentos",
  "consulta",
  "servico",
  "servicos",
  "outros",
  "outras",
  "diversos",
  "diversas",
  "geral",
  "a definir",
  "definir",
  "pendente",
  "avulso",
  "procedimento odontologico",
  "procedimento clinico",
  "tratamento odontologico",
  "tratamento clinico",
  "retorno",
]);

const TOOTH_SPECIFIC =
  /restaur|resina|canal|endodont|extrac|exodont|coroa|obtur|nucleo|faceta|implante|pino|selante|restauracao/;

export function normalizeText(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ");
}

export function cpfDigits(value: string) {
  const digits = onlyDigits(value);
  if (digits.length !== 11 || /^(\d)\1+$/.test(digits)) return null;
  const numbers = digits.split("").map(Number);
  const digit = (length: number) => {
    let sum = 0;
    for (let index = 0; index < length; index += 1) {
      sum += numbers[index] * (length + 1 - index);
    }
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  if (digit(9) !== numbers[9] || digit(10) !== numbers[10]) return null;
  return digits;
}

export function isValidCpf(value: string) {
  return cpfDigits(value) !== null;
}

export function makeCpf(base9: string) {
  const numbers = base9.split("").map(Number);
  if (numbers.length !== 9 || numbers.some((n) => Number.isNaN(n))) {
    throw new Error("Base de CPF inválida");
  }
  const digit = (length: number) => {
    let sum = 0;
    for (let index = 0; index < length; index += 1) {
      sum += numbers[index] * (length + 1 - index);
    }
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  numbers.push(digit(9));
  numbers.push(digit(10));
  return numbers.join("");
}

export function isValidBrPhone(value: string) {
  const digits = onlyDigits(value);
  if (digits.length !== 11 || digits[2] !== "9") return false;
  if (/^(\d)\1+$/.test(digits) || /0{5,}/.test(digits)) return false;
  const ddd = Number(digits.slice(0, 2));
  return ddd >= 11 && ddd <= 99;
}

export function phoneIssues(input: { phone: string; phoneOwner?: string; guardianPhone?: string }) {
  const issues: string[] = [];
  const digits = onlyDigits(input.phone ?? "");
  const guardian = onlyDigits(input.guardianPhone ?? "");
  if (!digits) {
    issues.push("Telefone do paciente ausente. Confira o celular na recepção.");
  } else if (/^0+$/.test(digits) || /0{5,}/.test(digits)) {
    issues.push("Telefone inválido: número zerado. Confira o celular com o paciente.");
  } else if (digits.length === 8 || digits.length === 10 || digits.length < 11) {
    issues.push("Telefone inválido: número antigo ou com 8 dígitos. O celular precisa ter 11 dígitos, com o 9.");
  } else if (!isValidBrPhone(digits)) {
    issues.push("Telefone inválido. Use DDD e celular com 11 dígitos, começando com 9.");
  }
  if (input.phoneOwner === "familiar") {
    issues.push("Telefone de familiar não pode ficar como telefone do paciente. Lance no responsável.");
  }
  if (digits && guardian && digits === guardian) {
    issues.push("O número informado é o do familiar. Peça o celular do paciente e deixe o do familiar no responsável.");
  }
  return issues;
}

export function isGenericProcedureName(name: string) {
  const normalized = normalizeText(name);
  if (normalized.length < 8) return true;
  if (GENERIC_NAMES.has(normalized)) return true;
  if (name.includes("|")) return true;
  if (/\d+\s+procedimentos/.test(normalized)) return true;
  if (/secao\s*\d/.test(normalized)) return true;
  if (/procedimentos clinicos/.test(normalized)) return true;
  return false;
}

export function isValidFdi(code: string) {
  if (!/^\d{2}$/.test(code)) return false;
  const quadrant = Number(code[0]);
  const tooth = Number(code[1]);
  if (quadrant >= 1 && quadrant <= 4) return tooth >= 1 && tooth <= 8;
  if (quadrant >= 5 && quadrant <= 8) return tooth >= 1 && tooth <= 5;
  return false;
}

export function procedureNeedsRegion(name: string, requiresRegion: boolean) {
  return requiresRegion || TOOTH_SPECIFIC.test(normalizeText(name));
}

export function regionIssues(input: {
  name: string;
  specialty: string;
  requiresRegion: boolean;
  regionCode: string;
}) {
  const issues: string[] = [];
  if (isGenericProcedureName(input.name)) {
    issues.push(
      "Procedimento com nome genérico. Descreva o ato clínico, por exemplo Restauração em resina composta.",
    );
  }
  if (!procedureNeedsRegion(input.name, input.requiresRegion)) return issues;
  const code = normalizeText(input.regionCode);
  const dental = input.specialty === "odontologia" || TOOTH_SPECIFIC.test(normalizeText(input.name));
  if (dental) {
    const ok = isValidFdi(input.regionCode.trim()) || DENTAL_REGIONS.includes(code);
    if (!ok) {
      issues.push(
        "Informe o dente no padrão FDI (por exemplo 16) ou uma região: maxila, mandíbula, arcada ou sextante.",
      );
    }
  } else if (!BODY_REGIONS.includes(code) && code.length < 3) {
    issues.push("Informe a região do corpo atendida, por exemplo face ou lombar.");
  }
  return issues;
}

export function registrationIssues(input: PatientInput, now = new Date()) {
  const issues: string[] = [];
  if (input.fullName.trim().length < 5) issues.push("Informe o nome completo do paciente.");
  if (!cpfDigits(input.cpf)) issues.push("CPF ausente ou inválido.");
  if (!input.birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.birthDate)) {
    issues.push("Data de nascimento completa é obrigatória.");
  } else {
    const [year, month, day] = input.birthDate.split("-").map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    const real =
      parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
    if (!real) issues.push("Data de nascimento incompleta ou inválida.");
    else {
      const today = todayISO(now);
      if (input.birthDate > today) issues.push("Data de nascimento não pode ser futura.");
      const age = ageOn(input.birthDate, today);
      if (age > 120) issues.push("Data de nascimento fora do intervalo esperado.");
      if (age < 18) {
        if (!input.guardianName || input.guardianName.trim().length < 5) {
          issues.push("Paciente menor de idade precisa do nome do responsável.");
        }
        if (!input.guardianPhone || !isValidBrPhone(input.guardianPhone)) {
          issues.push("Paciente menor de idade precisa do celular válido do responsável.");
        }
      }
    }
  }
  if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    issues.push("E-mail inválido.");
  }
  if (!input.origin) issues.push("Origem ou captação do paciente é obrigatória.");
  if (input.origin === "outro" && !input.originDetail?.trim()) {
    issues.push("Descreva a origem quando escolher Outra.");
  }
  if (input.lgpdConsent === false) {
    issues.push("Registre o consentimento de uso dos dados para o atendimento.");
  }
  return issues;
}

export function patientIssues(input: PatientInput, now = new Date()) {
  return [...registrationIssues(input, now), ...phoneIssues(input)];
}

export function contractDateIssues(start: string, end: string) {
  const issues: string[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    issues.push("Informe a data inicial e a data final do contrato.");
    return issues;
  }
  if (end < start) issues.push("A data final do contrato não pode ser anterior à data inicial.");
  return issues;
}

export function baixaIssues(input: {
  hasContract: boolean;
  contractSigned?: boolean | null;
  contractStart: string | null;
  contractEnd: string | null;
  occurredOn: string;
  appointmentDate?: string | null;
  contractDatesValid: boolean;
}) {
  const issues: string[] = [];
  if (!input.hasContract) {
    issues.push("Não é possível dar baixa em procedimento sem contrato vigente.");
  }
  if (input.hasContract && input.contractSigned === false) {
    issues.push("Contrato não assinado. Não dê baixa com o tratamento em andamento sem assinatura.");
  }
  if (!input.contractDatesValid) {
    issues.push("Corrija as datas do contrato antes de registrar a baixa.");
  }
  if (
    input.contractStart &&
    input.contractEnd &&
    input.contractDatesValid &&
    (input.occurredOn < input.contractStart || input.occurredOn > input.contractEnd)
  ) {
    issues.push("A data da baixa precisa estar dentro da vigência do contrato.");
  }
  if (input.appointmentDate && input.occurredOn !== input.appointmentDate) {
    issues.push("A data da baixa precisa ser a data real do atendimento.");
  }
  return issues;
}

export function conclusionIssues(input: {
  appointmentType: string;
  procedureCount: number;
  hasBudget: boolean;
  openContractedRemaining: number;
  hasNextAppointment: boolean;
  discharge: boolean;
  contractUnsigned: boolean;
}) {
  // Concluir é sempre permitido, com ou sem procedimento e sem exigir próximo horário.
  // Só bloqueia quando há tratamento contratado com contrato ainda não assinado.
  const issues: string[] = [];
  if (input.contractUnsigned && input.procedureCount > 0) {
    issues.push("Contrato não assinado. Não dê baixa no procedimento com o tratamento já em andamento.");
  }
  return issues;
}

// Avisos que aparecem ao concluir, sem impedir a conclusão.
export function conclusionWarnings(input: { openContractedRemaining: number; hasNextAppointment: boolean; discharge: boolean }) {
  if (input.openContractedRemaining > 0 && !input.hasNextAppointment && !input.discharge) {
    return ["O paciente ainda tem procedimento contratado e saiu sem próximo horário. Lembre de agendar."];
  }
  return [];
}

export function absenceIssues(input: { hasReschedule: boolean; contactNote: string }) {
  if (input.hasReschedule || input.contactNote.trim().length >= 5) return [];
  return [
    "Para marcar falta, reagende um horário ou registre a tentativa de contato com o paciente.",
  ];
}

export type HourWindow = { weekday: number; startMin: number; endMin: number };

export function withinWorkingHours(hours: HourWindow[], start: Date, end: Date) {
  if (end <= start) return false;
  const a = zonedParts(start);
  const b = zonedParts(end);
  if (a.isoDate !== b.isoDate) return false;
  return hours.some(
    (hour) =>
      hour.weekday === a.weekday &&
      a.minutes >= hour.startMin &&
      b.minutes <= hour.endMin &&
      hour.endMin > hour.startMin,
  );
}

export function intervalsOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
) {
  return aStart < bEnd && aEnd > bStart;
}

type PatientSnap = {
  id: string;
  fullName: string;
  cpf: string | null;
  birthDate: string | null;
  phone: string | null;
  phoneOwner?: string | null;
  origin: string | null;
  originDetail: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
};

type BudgetSnap = {
  id: string;
  patientId: string;
  status: string;
  validUntil: string | null;
  createdAt: Date;
};

type ItemSnap = {
  id: string;
  budgetId: string;
  patientId: string;
  name: string;
  specialty: string;
  requiresRegion: boolean;
  regionCode: string | null;
  status: string;
};

type ContractSnap = {
  id: string;
  budgetId: string;
  patientId: string;
  startDate: string;
  endDate: string;
  signed: boolean;
};

type AppointmentSnap = {
  id: string;
  patientId: string;
  professionalId: string;
  roomId: string | null;
  start: Date;
  end: Date;
  status: string;
  type: string;
  absenceContact: string | null;
};

type LinkSnap = { appointmentId: string; budgetItemId: string | null };
type EventSnap = {
  budgetItemId: string;
  appointmentId: string | null;
  occurredOn: string;
  status: string;
};

export function collectUsageAlerts(input: {
  now: Date;
  patients: PatientSnap[];
  budgets: BudgetSnap[];
  items: ItemSnap[];
  contracts: ContractSnap[];
  appointments: AppointmentSnap[];
  links: LinkSnap[];
  events: EventSnap[];
}): UsageAlert[] {
  const alerts: UsageAlert[] = [];
  const patientName = new Map(input.patients.map((patient) => [patient.id, patient.fullName]));
  const push = (code: AlertCode, message: string, patientId: string | null, href: string) => {
    const official = (USAGE_ERROR_CODES as readonly string[]).includes(code);
    alerts.push({
      code,
      official,
      owner: USAGE_ERROR_OWNER[code],
      title: USAGE_ERROR_LABEL[code],
      message,
      patientId,
      patientName: patientId ? patientName.get(patientId) ?? null : null,
      href,
    });
  };
  const today = todayISO(input.now);
  const openBudget = (status: string) => status === "em_aberto" || status === "aguardando_aprovacao";

  for (const patient of input.patients) {
    const registration = registrationIssues({
      fullName: patient.fullName,
      cpf: patient.cpf ?? "",
      birthDate: patient.birthDate ?? "",
      phone: patient.phone ?? "",
      origin: patient.origin ?? "",
      originDetail: patient.originDetail ?? "",
      guardianName: patient.guardianName ?? "",
      guardianPhone: patient.guardianPhone ?? "",
      lgpdConsent: true,
    }, input.now).filter((issue) => !issue.startsWith("Informe o nome") && !issue.startsWith("E-mail") && !issue.startsWith("Registre o consentimento") && !issue.startsWith("Descreva a origem"));
    if (registration.length) {
      push("cadastro_incompleto", registration.join(" "), patient.id, `/pacientes/${patient.id}`);
    }
    const phones = phoneIssues({
      phone: patient.phone ?? "",
      phoneOwner: patient.phoneOwner ?? "paciente",
      guardianPhone: patient.guardianPhone ?? "",
    });
    if (phones.length) {
      push("telefone_invalido", phones.join(" "), patient.id, `/pacientes/${patient.id}`);
    }
  }

  for (const budget of input.budgets) {
    if (!openBudget(budget.status)) continue;
    const newer = input.budgets.some(
      (other) =>
        other.patientId === budget.patientId &&
        other.id !== budget.id &&
        other.createdAt.getTime() > budget.createdAt.getTime() &&
        !["recusado", "cancelado"].includes(other.status),
    );
    if (budget.validUntil && budget.validUntil < today) {
      push(
        "orcamento_vencido_parado",
        newer
          ? "Orçamento vencido continuou aberto depois que um plano novo foi criado. Renegocie ou cancele o antigo."
          : "Orçamento vencido. Renegocie ou cancele.",
        budget.patientId,
        `/orcamentos/${budget.id}`,
      );
    } else if (newer) {
      push(
        "orcamento_vencido_parado",
        "Há um plano mais novo e este orçamento antigo continuou em aberto. Cancele ou renegocie.",
        budget.patientId,
        `/orcamentos/${budget.id}`,
      );
    }
  }

  const contractByBudget = new Map(input.contracts.map((contract) => [contract.budgetId, contract]));
  for (const item of input.items) {
    const region = regionIssues({
      name: item.name,
      specialty: item.specialty,
      requiresRegion: item.requiresRegion,
      regionCode: item.regionCode ?? "",
    });
    if (region.length && item.status !== "cancelado") {
      push(
        "procedimento_generico_ou_sem_regiao",
        `${item.name}: ${region.join(" ")}`,
        item.patientId,
        `/orcamentos/${item.budgetId}`,
      );
    }
    const contract = contractByBudget.get(item.budgetId);
    if (item.status === "realizado" && !contract) {
      push(
        "contrato_datas",
        `Procedimento realizado sem contrato: ${item.name}.`,
        item.patientId,
        `/orcamentos/${item.budgetId}`,
      );
    }
    if ((item.status === "contratado" || item.status === "realizado") && contract && !contract.signed) {
      push(
        "contrato_datas",
        "Contrato não assinado e o tratamento já está em andamento.",
        item.patientId,
        `/orcamentos/${item.budgetId}`,
      );
    }
  }

  for (const contract of input.contracts) {
    if (contract.endDate < contract.startDate) {
      push(
        "contrato_datas",
        "A data final do contrato é anterior à data inicial.",
        contract.patientId,
        `/orcamentos/${contract.budgetId}`,
      );
    }
  }

  for (const event of input.events) {
    if (event.status !== "realizado") continue;
    const item = input.items.find((candidate) => candidate.id === event.budgetItemId);
    if (!item) continue;
    const contract = contractByBudget.get(item.budgetId);
    if (!contract) continue;
    if (contract.endDate < contract.startDate) continue;
    if (event.occurredOn < contract.startDate || event.occurredOn > contract.endDate) {
      push(
        "contrato_datas",
        "Há baixa fora da vigência do contrato.",
        item.patientId,
        `/orcamentos/${item.budgetId}`,
      );
    }
    if (event.appointmentId) {
      const appointment = input.appointments.find((candidate) => candidate.id === event.appointmentId);
      if (appointment && zonedParts(appointment.start).isoDate !== event.occurredOn) {
        push(
          "contrato_datas",
          "A baixa está com data diferente do atendimento real.",
          item.patientId,
          `/orcamentos/${item.budgetId}`,
        );
      }
    }
  }

  const linksByAppointment = new Map<string, LinkSnap[]>();
  for (const link of input.links) {
    const list = linksByAppointment.get(link.appointmentId) ?? [];
    list.push(link);
    linksByAppointment.set(link.appointmentId, list);
  }
  const realized = new Set(
    input.events.filter((event) => event.status === "realizado").map((event) => event.budgetItemId),
  );

  for (const appointment of input.appointments) {
    if (appointment.type === "compromisso") continue;
    if (appointment.status === "concluido") {
      const links = linksByAppointment.get(appointment.id) ?? [];
      const hasBudget = input.budgets.some(
        (budget) => budget.patientId === appointment.patientId && !["recusado", "cancelado"].includes(budget.status),
      );
      if (appointment.type === "avaliacao" && !hasBudget) {
        push(
          "atendimento_sem_procedimento",
          "Avaliação concluída sem orçamento lançado.",
          appointment.patientId,
          `/orcamentos/novo`,
        );
      } else if (appointment.type !== "avaliacao" && links.length === 0) {
        push(
          "atendimento_sem_procedimento",
          "Atendimento concluído sem procedimento lançado.",
          appointment.patientId,
          `/agenda?foco=${appointment.id}`,
        );
      }
      for (const link of links) {
        if (!link.budgetItemId) continue;
        const item = input.items.find((candidate) => candidate.id === link.budgetItemId);
        if (!item || item.status === "cancelado") continue;
        if (item.status !== "realizado" && !realized.has(item.id)) {
          push(
            "procedimento_sem_baixa",
            `O atendimento foi concluído e ${item.name} continua sem baixa. Dê a baixa no dia ou registre a alta.`,
            appointment.patientId,
            `/procedimentos?foco=${item.id}`,
          );
        }
      }
    }
    if (
      appointment.status === "faltou" &&
      appointment.start < input.now &&
      !appointment.absenceContact?.trim() &&
      !input.appointments.some(
        (other) =>
          other.patientId === appointment.patientId &&
          other.id !== appointment.id &&
          other.start > appointment.start &&
          !["cancelado", "faltou"].includes(other.status),
      )
    ) {
      push(
        "falta_sem_reagendamento",
        "Paciente faltou e não houve reagendamento nem registro de contato. Alerta extra do ControleClínico, fora da lista oficial.",
        appointment.patientId,
        `/agenda?foco=${appointment.id}`,
      );
    }
    if (
      zonedParts(appointment.start).isoDate < today &&
      ["agendado", "confirmado", "chegou", "em_atendimento"].includes(appointment.status)
    ) {
      push(
        "contrato_datas",
        "Agendamento pendente que nunca foi baixado.",
        appointment.patientId,
        `/agenda?foco=${appointment.id}`,
      );
    }
  }

  const futureByPatient = new Set(
    input.appointments
      .filter(
        (appointment) =>
          appointment.start > input.now &&
          !["cancelado", "faltou"].includes(appointment.status),
      )
      .map((appointment) => appointment.patientId),
  );
  const patientsWithOpen = new Set(
    input.items
      .filter((item) => item.status === "contratado" && !realized.has(item.id))
      .map((item) => item.patientId),
  );
  for (const patientId of patientsWithOpen) {
    if (!futureByPatient.has(patientId)) {
      const concluded = input.appointments.some(
      (appointment) => appointment.patientId === patientId && appointment.status === "concluido",
    );
    if (concluded) {
      push(
        "procedimento_sem_baixa",
        "Tratamento sem alta: ainda há procedimento em aberto e nenhum horário futuro.",
        patientId,
        `/pacientes/${patientId}`,
      );
    }
    push(
      "em_tratamento_sem_agenda",
      "Paciente em tratamento ou aguardando início saiu sem o próximo horário.",
      patientId,
      `/agenda`,
    );
    }
  }

  return alerts;
}
