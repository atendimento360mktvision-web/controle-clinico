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

  it("valida telefone com DDD", () => {
    expect(isValidBrPhone("(19) 99100-1001")).toBe(true);
    expect(isValidBrPhone("1932001000")).toBe(true);
    expect(isValidBrPhone("1191234567")).toBe(false);
    expect(isValidBrPhone("00123456789")).toBe(false);
    expect(isValidBrPhone("11111111111")).toBe(false);
  });
});

describe("procedimentos e contratos", () => {
  it("bloqueia nome genérico e dente ausente", () => {
    expect(isGenericProcedureName("Procedimento")).toBe(true);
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

  it("impede conclusão sem procedimento e tratamento sem próximo horário", () => {
    expect(conclusionIssues({
      procedureCount: 0,
      openContractedRemaining: 0,
      hasNextAppointment: false,
      discharge: false,
    }).join(" ")).toMatch(/sem vincular um procedimento/);
    expect(conclusionIssues({
      procedureCount: 1,
      openContractedRemaining: 1,
      hasNextAppointment: false,
      discharge: false,
    }).join(" ")).toMatch(/próximo horário/);
    expect(conclusionIssues({
      procedureCount: 1,
      openContractedRemaining: 1,
      hasNextAppointment: true,
      discharge: false,
    })).toEqual([]);
  });

  it("exige reagendamento ou contato na falta", () => {
    expect(absenceIssues({ hasReschedule: false, contactNote: "" })).toHaveLength(1);
    expect(absenceIssues({ hasReschedule: false, contactNote: "Ligou e remarcou" })).toEqual([]);
  });
});

describe("cadastro", () => {
  it("cobra CPF, nascimento, telefone, origem e responsável de menor", () => {
    const issues = patientIssues({
      fullName: "Ana",
      cpf: "",
      birthDate: "",
      phone: "123",
      origin: "",
      lgpdConsent: false,
    });
    expect(issues.join(" ")).toMatch(/CPF/);
    expect(issues.join(" ")).toMatch(/nascimento/);
    expect(issues.join(" ")).toMatch(/Telefone inválido/);
    expect(issues.join(" ")).toMatch(/Origem/);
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
  it("aponta um alerta para cada erro a partir de um legado", () => {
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
          phone: null,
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
          origin: "instagram",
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
          lastFollowUpAt: now,
        },
        {
          id: "b-elisa",
          patientId: "p4",
          status: "aguardando_aprovacao",
          lastFollowUpAt: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
        },
        {
          id: "b-legado",
          patientId: "p2",
          status: "em_aberto",
          lastFollowUpAt: now,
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
          name: "Procedimento",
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
        },
        {
          id: "c2",
          budgetId: "b-legado",
          patientId: "p2",
          startDate: "2026-11-20",
          endDate: "2026-11-01",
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
          absenceContact: null,
        },
      ],
      links: [{ appointmentId: "a-baixa", budgetItemId: "i-renato" }],
      events: [],
    });
    const codes = new Set(alerts.map((alert) => alert.code));
    expect(codes).toEqual(
      new Set([
        "tratamento_sem_proximo_agendamento",
        "orcamento_parado",
        "procedimento_sem_baixa",
        "procedimento_generico_ou_sem_regiao",
        "atendimento_sem_procedimento",
        "cadastro_incompleto",
        "contrato_datas",
        "falta_sem_reagendamento",
      ]),
    );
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
