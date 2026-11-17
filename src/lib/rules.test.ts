import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fromZonedTime } from "date-fns-tz";
import { TIMEZONE } from "./constants";
import { zonedParts } from "./format";
import {
  absenceIssues,
  baixaIssues,
  collectUsageAlerts,
  conclusionIssues,
  contractDateIssues,
  intervalsOverlap,
  isGenericProcedureName,
  isValidBrPhone,
  isValidCpf,
  isValidFdi,
  makeCpf,
  patientIssues,
  phoneIssues,
  regionIssues,
  withinWorkingHours,
} from "./rules";

const now = new Date("2026-11-17T18:00:00.000Z");

describe("documentos brasileiros", () => {
  it("valida CPF gerado e rejeita sequência repetida", () => {
    const cpf = makeCpf("529982247");
    expect(isValidCpf(cpf)).toBe(true);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
  });

  it("exige celular de 11 dígitos e rejeita número zerado ou antigo", () => {
    expect(isValidBrPhone("(19) 99100-1001")).toBe(true);
    expect(isValidBrPhone("1932001000")).toBe(false);
    expect(isValidBrPhone("32323232")).toBe(false);
    expect(isValidBrPhone("19000000000")).toBe(false);
    expect(isValidBrPhone("11111111111")).toBe(false);
  });
});

describe("procedimentos e contratos", () => {
  it("bloqueia nome genérico e dente ausente", () => {
    expect(isGenericProcedureName("Procedimento")).toBe(true);
    expect(isGenericProcedureName("Lente | Faceta | Coroa")).toBe(true);
    expect(isGenericProcedureName("10 procedimentos clínicos")).toBe(true);
    expect(isGenericProcedureName("Seção 1-18")).toBe(true);
    expect(isGenericProcedureName("Restauração em resina composta")).toBe(false);
    expect(isValidFdi("16")).toBe(true);
    expect(isValidFdi("19")).toBe(false);
    expect(isValidFdi("56")).toBe(false);
    expect(
      regionIssues({
        name: "Restauração em resina composta",
        specialty: "odontologia",
        requiresRegion: true,
        regionCode: "",
      }).length,
    ).toBeGreaterThan(0);
    expect(
      regionIssues({
        name: "Restauração em resina composta",
        specialty: "odontologia",
        requiresRegion: true,
        regionCode: "16",
      }),
    ).toEqual([]);
    expect(
      regionIssues({
        name: "Limpeza de pele profunda",
        specialty: "estetica",
        requiresRegion: true,
        regionCode: "face",
      }),
    ).toEqual([]);
  });

  it("exige datas coerentes e baixa dentro do contrato", () => {
    expect(contractDateIssues("2026-11-20", "2026-11-01")).toContain(
      "A data final do contrato não pode ser anterior à data inicial.",
    );
    expect(contractDateIssues("2026-11-01", "2026-12-01")).toEqual([]);
    expect(
      baixaIssues({
        hasContract: false,
        contractStart: null,
        contractEnd: null,
        occurredOn: "2026-11-17",
        contractDatesValid: false,
      }).join(" "),
    ).toMatch(/sem contrato/);
    expect(
      baixaIssues({
        hasContract: true,
        contractStart: "2026-11-01",
        contractEnd: "2026-11-30",
        occurredOn: "2026-10-01",
        contractDatesValid: true,
      }).join(" "),
    ).toMatch(/vigência/);
  });

  it("impede conclusão sem procedimento, avaliação sem orçamento e saída sem próximo horário", () => {
    expect(conclusionIssues({
      appointmentType: "procedimento",
      procedureCount: 0,
      hasBudget: true,
      openContractedRemaining: 0,
      hasNextAppointment: true,
      discharge: false,
      contractUnsigned: false,
    }).join(" ")).toMatch(/sem lançar um procedimento/);
    expect(conclusionIssues({
      appointmentType: "avaliacao",
      procedureCount: 0,
      hasBudget: false,
      openContractedRemaining: 0,
      hasNextAppointment: true,
      discharge: false,
      contractUnsigned: false,
    }).join(" ")).toMatch(/orçamento/);
    expect(conclusionIssues({
      appointmentType: "procedimento",
      procedureCount: 1,
      hasBudget: true,
      openContractedRemaining: 1,
      hasNextAppointment: false,
      discharge: false,
      contractUnsigned: false,
    }).join(" ")).toMatch(/próximo horário/);
  });

  it("exige reagendamento ou contato na falta", () => {
    expect(absenceIssues({ hasReschedule: false, contactNote: "" })).toHaveLength(1);
    expect(absenceIssues({ hasReschedule: false, contactNote: "Ligou e remarcou" })).toEqual([]);
  });
});

describe("cadastro", () => {
  it("separa telefone inválido de CPF, nascimento e origem", () => {
    const issues = patientIssues({
      fullName: "Ana Beatriz Souza",
      cpf: "",
      birthDate: "",
      phone: "123",
      origin: "",
      lgpdConsent: true,
    });
    expect(issues.join(" ")).toMatch(/CPF/);
    expect(issues.join(" ")).toMatch(/nascimento/);
    expect(issues.join(" ")).toMatch(/8 dígitos|Telefone/);
    expect(issues.join(" ")).toMatch(/Origem/);
    expect(phoneIssues({ phone: "19991001001", guardianPhone: "19991001001" }).join(" ")).toMatch(/familiar/);
    expect(phoneIssues({ phone: "19000000000" }).join(" ")).toMatch(/zerado/);
    expect(
      patientIssues({
        fullName: "Miguel Tavares Filho",
        cpf: makeCpf("390533447"),
        birthDate: "2016-04-02",
        phone: "19991001009",
        origin: "indicacao",
        guardianName: "",
        guardianPhone: "",
        lgpdConsent: true,
      }, now).join(" "),
    ).toMatch(/responsável/);
  });
});

describe("agenda", () => {
  it("reconhece expediente e sobreposição no fuso da clínica", () => {
    const start = fromZonedTime("2026-11-17 08:30:00", TIMEZONE);
    const end = fromZonedTime("2026-11-17 09:00:00", TIMEZONE);
    expect(zonedParts(start)).toMatchObject({ weekday: 2, minutes: 8 * 60 + 30 });
    const hours = [{ weekday: 2, startMin: 8 * 60, endMin: 12 * 60 }];
    expect(withinWorkingHours(hours, start, end)).toBe(true);
    expect(
      withinWorkingHours(hours, start, fromZonedTime("2026-11-17 13:00:00", TIMEZONE)),
    ).toBe(false);
    expect(intervalsOverlap(start, end, start, end)).toBe(true);
    expect(
      intervalsOverlap(
        start,
        end,
        fromZonedTime("2026-11-17 09:00:00", TIMEZONE),
        fromZonedTime("2026-11-17 09:30:00", TIMEZONE),
      ),
    ).toBe(false);
  });
});

describe("os 8 erros de uso", () => {
  it("aponta a lista oficial e deixa a falta como alerta extra", () => {
    const cpf = makeCpf("111444777");
    const alerts = collectUsageAlerts({
      now,
      patients: [
        {
          id: "p1",
          fullName: "Renato Vieira",
          cpf,
          birthDate: "1988-02-02",
          phone: "19991001002",
          phoneOwner: "paciente",
          origin: "google",
          originDetail: null,
          guardianName: null,
          guardianPhone: null,
        },
        {
          id: "p2",
          fullName: "Paciente Importado Legado",
          cpf: null,
          birthDate: null,
          phone: "19991001110",
          phoneOwner: "paciente",
          origin: null,
          originDetail: null,
          guardianName: null,
          guardianPhone: null,
        },
        {
          id: "p3",
          fullName: "Bruno Carvalho",
          cpf: makeCpf("222333444"),
          birthDate: "1990-05-05",
          phone: "19991001003",
          origin: "fachada",
          originDetail: null,
          guardianName: null,
          guardianPhone: null,
        },
        {
          id: "p4",
          fullName: "Elisa Monteiro",
          cpf: makeCpf("333444555"),
          birthDate: "1994-07-07",
          phone: "19991001004",
          phoneOwner: "paciente",
          origin: "instagram",
          originDetail: null,
          guardianName: null,
          guardianPhone: null,
        },
        {
          id: "p5",
          fullName: "Nara Oliveira",
          cpf: makeCpf("444555666"),
          birthDate: "1991-01-01",
          phone: "19000000000",
          phoneOwner: "paciente",
          origin: "google",
          originDetail: null,
          guardianName: null,
          guardianPhone: null,
        },
      ],
      budgets: [
        {
          id: "b-renato",
          patientId: "p1",
          status: "contratado",
          validUntil: "2026-12-31",
          createdAt: now,
        },
        {
          id: "b-elisa",
          patientId: "p4",
          status: "aguardando_aprovacao",
          validUntil: "2026-01-01",
          createdAt: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
        },
        {
          id: "b-elisa-novo",
          patientId: "p4",
          status: "em_aberto",
          validUntil: "2026-12-31",
          createdAt: now,
        },
        {
          id: "b-legado",
          patientId: "p2",
          status: "em_aberto",
          validUntil: "2026-12-31",
          createdAt: now,
        },
      ],
      items: [
        {
          id: "i-renato",
          budgetId: "b-renato",
          patientId: "p1",
          name: "Restauração em resina composta",
          specialty: "odontologia",
          requiresRegion: true,
          regionCode: "16",
          status: "contratado",
        },
        {
          id: "i-generico",
          budgetId: "b-legado",
          patientId: "p2",
          name: "10 procedimentos clínicos",
          specialty: "odontologia",
          requiresRegion: false,
          regionCode: null,
          status: "em_aberto",
        },
        {
          id: "i-sem-dente",
          budgetId: "b-legado",
          patientId: "p2",
          name: "Restauração em resina composta",
          specialty: "odontologia",
          requiresRegion: true,
          regionCode: null,
          status: "contratado",
        },
      ],
      contracts: [
        {
          id: "c1",
          budgetId: "b-renato",
          patientId: "p1",
          startDate: "2026-11-01",
          endDate: "2026-12-31",
          signed: false,
        },
        {
          id: "c2",
          budgetId: "b-legado",
          patientId: "p2",
          startDate: "2026-11-20",
          endDate: "2026-11-01",
          signed: false,
        },
      ],
      appointments: [
        {
          id: "a-sem",
          patientId: "p2",
          professionalId: "pro",
          roomId: "r",
          start: new Date("2026-11-16T12:00:00.000Z"),
          end: new Date("2026-11-16T13:00:00.000Z"),
          status: "concluido",
          type: "procedimento",
          absenceContact: null,
        },
        {
          id: "a-baixa",
          patientId: "p1",
          professionalId: "pro",
          roomId: "r",
          start: new Date("2026-11-16T15:00:00.000Z"),
          end: new Date("2026-11-16T16:00:00.000Z"),
          status: "concluido",
          type: "procedimento",
          absenceContact: null,
        },
        {
          id: "a-falta",
          patientId: "p3",
          professionalId: "pro",
          roomId: "r",
          start: new Date("2026-11-16T18:00:00.000Z"),
          end: new Date("2026-11-16T19:00:00.000Z"),
          status: "faltou",
          type: "avaliacao",
          absenceContact: null,
        },
      ],
      links: [{ appointmentId: "a-baixa", budgetItemId: "i-renato" }],
      events: [],
    });
    const official = new Set(alerts.filter((alert) => alert.official).map((alert) => alert.code));
    const extra = alerts.filter((alert) => !alert.official);
    expect(official).toEqual(
      new Set([
        "em_tratamento_sem_agenda",
        "orcamento_vencido_parado",
        "procedimento_sem_baixa",
        "procedimento_generico_ou_sem_regiao",
        "atendimento_sem_procedimento",
        "telefone_invalido",
        "cadastro_incompleto",
        "contrato_datas",
      ]),
    );
    expect(extra.map((alert) => alert.code)).toContain("falta_sem_reagendamento");
    expect(official.has("falta_sem_reagendamento" as never)).toBe(false);
    expect(alerts.find((alert) => alert.code === "cadastro_incompleto")?.owner).toBe("Recepção");
    expect(alerts.find((alert) => alert.code === "orcamento_vencido_parado")?.owner).toBe("Financeiro/comercial");
  });
});

describe("agenda do dia", () => {
  it("não marca confirmação de hoje como baixa pendente e ignora compromisso", () => {
    const alerts = collectUsageAlerts({
      now,
      patients: [],
      budgets: [],
      items: [],
      contracts: [],
      appointments: [
        {
          id: "hoje",
          patientId: "p",
          professionalId: "pro",
          roomId: null,
          start: new Date("2026-11-17T12:00:00.000Z"),
          end: new Date("2026-11-17T13:00:00.000Z"),
          status: "confirmado",
          type: "avaliacao",
          absenceContact: null,
        },
        {
          id: "ontem",
          patientId: "p",
          professionalId: "pro",
          roomId: null,
          start: new Date("2026-11-16T12:00:00.000Z"),
          end: new Date("2026-11-16T13:00:00.000Z"),
          status: "confirmado",
          type: "avaliacao",
          absenceContact: null,
        },
        {
          id: "comp",
          patientId: "p",
          professionalId: "pro",
          roomId: null,
          start: new Date("2026-11-16T15:00:00.000Z"),
          end: new Date("2026-11-16T16:00:00.000Z"),
          status: "confirmado",
          type: "compromisso",
          absenceContact: null,
        },
      ],
      links: [],
      events: [],
    });
    const pending = alerts.filter((alert) => alert.message.includes("nunca foi baixado"));
    expect(pending.map((alert) => alert.patientId)).toEqual(["p"]);
    expect(pending).toHaveLength(1);
    expect(alerts.some((alert) => alert.message.includes("compromisso"))).toBe(false);
  });
});

describe("segredo de demonstração", () => {
  it("não aparece na interface", () => {
    const readme = readFileSync(path.join(process.cwd(), "README.md"), "utf8");
    const match = readme.match(/Senha de demonstração: `([^`]+)`/);
    expect(match?.[1]).toBeTruthy();
    const password = match![1];
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const full = path.join(dir, entry);
        if (statSync(full).isDirectory()) walk(full);
        else if (/\.(tsx|ts|jsx|js)$/.test(entry) && readFileSync(full, "utf8").includes(password)) {
          hits.push(full);
        }
      }
    };
    walk(path.join(process.cwd(), "src"));
    expect(hits).toEqual([]);
  });
});
