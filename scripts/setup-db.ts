import "dotenv/config";
import { readFileSync } from "node:fs";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { hashPassword } from "better-auth/crypto";
import { and, count, eq } from "drizzle-orm";
import { db, sql } from "../src/db";
import * as schema from "../src/db/schema";
import { addDaysISO, clinicInstant, clinicParts, todayISO } from "../src/lib/format";
import { makeCpf } from "../src/lib/rules";

const DEMO_PASSWORD = "Horizonte-Demo-2026";
// Na Vercel (produção e prévias) a demonstração nunca ganha a senha pública do README.
if (process.env.VERCEL) process.env.SEED_SEM_SENHAS = "1";

function at(offset: number, hour: number, minute = 0) {
  return clinicInstant(addDaysISO(todayISO(), offset), hour, minute);
}

function shifts(professionalId: string, weekdays: number[], windows: [number, number][]) {
  return weekdays.flatMap((weekday) =>
    windows.map(([startMin, endMin]) => ({
      id: `ph_${professionalId}_${weekday}_${startMin}`,
      professionalId,
      weekday,
      startMin,
      endMin,
    })),
  );
}

async function resetData() {
  await sql.unsafe(`
    TRUNCATE TABLE
      audit_logs, reminders, returns, procedure_events, appointment_procedures,
      appointments, waiting_entries, payments, stock_moves, stock_items,
      odontograms, clinical_notes, questionnaires, budget_followups, budget_items,
      contracts, budgets, catalog_items, professional_hours, professionals,
      rooms, clinic_members, patients, clinics, organizations,
      session, account, verification, "user"
    RESTART IDENTITY CASCADE
  `);
}

async function seed() {
  const now = new Date();
  const password = await hashPassword(DEMO_PASSWORD);
  const users = [
    ["usr_otavio", "Otávio Lemos", "otavio.lemos@horizonte.exemplo"],
    ["usr_marina", "Marina Duarte", "marina.duarte@horizonte.exemplo"],
    ["usr_helena", "Helena Martins", "helena.martins@horizonte.exemplo"],
    ["usr_caio", "Caio Nogueira", "caio.nogueira@horizonte.exemplo"],
    ["usr_renata", "Renata Figueiredo", "renata.figueiredo@horizonte.exemplo"],
    ["usr_livia", "Lívia Pacheco", "livia.pacheco@horizonte.exemplo"],
    ["usr_paulo", "Paulo Nunes", "paulo.nunes@horizonte.exemplo"],
  ] as const;

  await db.insert(schema.user).values(
    users.map(([id, name, email]) => ({
      id,
      name,
      email,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    })),
  );
  // Em produção (SEED_SEM_SENHAS=1) os usuários fictícios existem só como equipe,
  // sem senha: ninguém entra com a senha de demonstração que está no README.
  if (!process.env.SEED_SEM_SENHAS) await db.insert(schema.account).values(
    users.map(([id]) => ({
      id: `acc_${id}`,
      accountId: id,
      providerId: "credential",
      userId: id,
      password,
      createdAt: now,
      updatedAt: now,
    })),
  );

  await db.insert(schema.organizations).values({
    id: "org_horizonte",
    name: "Rede Horizonte",
  });
  await db.insert(schema.clinics).values([
    {
      id: "clinic_centro",
      organizationId: "org_horizonte",
      name: "Clínica Horizonte Centro",
      city: "Campinas",
      phone: "(19) 3200-1000",
      specialties: ["odontologia", "clinica_geral"],
      odontogramEnabled: true,
      onboardingDone: true,
    },
    {
      id: "clinic_estetica",
      organizationId: "org_horizonte",
      name: "Clínica Horizonte Estética",
      city: "Campinas",
      phone: "(19) 3200-2000",
      specialties: ["estetica_facial"],
      odontogramEnabled: false,
      onboardingDone: true,
    },
  ]);

  const members = [
    ["mem_otavio_c", "clinic_centro", "usr_otavio", "administrador"],
    ["mem_otavio_e", "clinic_estetica", "usr_otavio", "administrador"],
    ["mem_paulo", "clinic_centro", "usr_paulo", "gestor"],
    ["mem_marina", "clinic_centro", "usr_marina", "recepcao"],
    ["mem_helena", "clinic_centro", "usr_helena", "profissional"],
    ["mem_caio", "clinic_centro", "usr_caio", "profissional"],
    ["mem_renata", "clinic_centro", "usr_renata", "financeiro"],
    ["mem_livia", "clinic_estetica", "usr_livia", "profissional"],
  ] as const;
  await db.insert(schema.clinicMembers).values(
    members.map(([id, clinicId, userId, role]) => ({ id, clinicId, userId, role, active: true })),
  );

  await db.insert(schema.rooms).values([
    { id: "room_1", clinicId: "clinic_centro", name: "Consultório 1", active: true },
    { id: "room_2", clinicId: "clinic_centro", name: "Consultório 2", active: true },
    { id: "room_estetica", clinicId: "clinic_estetica", name: "Sala de estética", active: true },
  ]);

  await db.insert(schema.professionals).values([
    {
      id: "pro_helena",
      clinicId: "clinic_centro",
      userId: "usr_helena",
      name: "Helena Martins",
      specialty: "odontologia",
      council: "CRO-SP 000001",
      color: "#2267B8",
      active: true,
    },
    {
      id: "pro_caio",
      clinicId: "clinic_centro",
      userId: "usr_caio",
      name: "Caio Nogueira",
      specialty: "clinica_geral",
      council: "CRM-SP 000002",
      color: "#0F4A9A",
      active: true,
    },
    {
      id: "pro_livia",
      clinicId: "clinic_estetica",
      userId: "usr_livia",
      name: "Lívia Pacheco",
      specialty: "estetica",
      council: "Registro demonstração",
      color: "#7A4E8A",
      active: true,
    },
  ]);
  await db.insert(schema.professionalHours).values([
    ...shifts("pro_helena", [1, 2, 3, 4, 5], [
      [8 * 60, 12 * 60],
      [14 * 60, 18 * 60],
    ]),
    ...shifts("pro_caio", [1, 2, 3, 4, 5], [[8 * 60, 12 * 60]]),
    ...shifts("pro_livia", [2, 3, 4, 5, 6], [[9 * 60, 17 * 60]]),
  ]);

  const catalog = [
    ["cat_avaliacao", "clinic_centro", "Consulta de avaliação", "odontologia", false, 15000, 40],
    ["cat_retorno", "clinic_centro", "Consulta de retorno", "odontologia", false, 8000, 20],
    ["cat_resina", "clinic_centro", "Restauração em resina composta", "odontologia", true, 28000, 40],
    ["cat_canal", "clinic_centro", "Tratamento de canal", "odontologia", true, 90000, 60],
    ["cat_profilaxia", "clinic_centro", "Profilaxia", "odontologia", false, 18000, 40],
    ["cat_clinico", "clinic_centro", "Consulta clínica geral", "clinica_geral", false, 22000, 30],
    ["cat_est_aval", "clinic_estetica", "Consulta de avaliação estética", "estetica", false, 20000, 40],
    ["cat_pele", "clinic_estetica", "Limpeza de pele profunda", "estetica", true, 25000, 50],
  ] as const;
  await db.insert(schema.catalogItems).values(
    catalog.map(([id, clinicId, name, specialty, requiresRegion, priceCents, durationMin]) => ({
      id,
      clinicId,
      name,
      specialty,
      requiresRegion,
      priceCents,
      durationMin,
      active: true,
    })),
  );

  const today = todayISO();
  const month = today.slice(5, 7);
  const dayNum = Number(today.slice(8, 10));
  const dayInMonth = (offset: number) => String(((dayNum - 1 + offset) % 28) + 1).padStart(2, "0");
  const cpf = {
    ana: makeCpf("100200300"),
    bruno: makeCpf("100200301"),
    camila: makeCpf("100200302"),
    diego: makeCpf("100200303"),
    elisa: makeCpf("100200304"),
    renato: makeCpf("100200305"),
    sofia: makeCpf("100200306"),
    miguel: makeCpf("100200307"),
    tiago: makeCpf("100200308"),
    joana: makeCpf("100200309"),
    nara: makeCpf("100200311"),
    otavio8: makeCpf("100200312"),
    familia: makeCpf("100200313"),
    celia: makeCpf("100200314"),
    legado: makeCpf("100200315"),
  };
  const spHour = clinicParts(new Date()).hour;
  const soon = Math.min(21, spHour + 2);

  await db.insert(schema.patients).values([
    patient("pat_ana", "clinic_centro", "Ana Beatriz Souza", cpf.ana, `1992-${month}-${dayInMonth(3)}`, "19991001001", "indicacao", "Campinas"),
    patient("pat_bruno", "clinic_centro", "Bruno Carvalho", cpf.bruno, "1990-05-05", "19991001002", "fachada", "Campinas"),
    patient("pat_camila", "clinic_centro", "Camila Ferreira", cpf.camila, `1992-${month}-${today.slice(8, 10)}`, "19991001003", "google", "Valinhos"),
    patient("pat_diego", "clinic_centro", "Diego Almeida", cpf.diego, "1986-03-12", "19991001004", "instagram", "Campinas"),
    patient("pat_elisa", "clinic_centro", "Elisa Monteiro", cpf.elisa, "1994-07-07", "19991001005", "instagram", "Paulínia"),
    patient("pat_renato", "clinic_centro", "Renato Vieira", cpf.renato, "1988-02-02", "19991001006", "google", "Campinas"),
    patient("pat_sofia", "clinic_centro", "Sofia Ramos", cpf.sofia, "1998-01-19", "19991001007", "site", "Campinas"),
    {
      ...patient("pat_miguel", "clinic_centro", "Miguel Tavares", cpf.miguel, `2015-${month}-${dayInMonth(5)}`, "19991001008", "indicacao", "Campinas"),
      guardianName: "Clara Tavares",
      guardianPhone: "19991001018",
    },
    patient("pat_tiago", "clinic_centro", "Tiago Mendes", cpf.tiago, "1984-09-09", "19991001009", "plano", "Hortolândia"),
    patient("pat_joana", "clinic_estetica", "Joana Pires", cpf.joana, "1993-06-14", "19992002001", "indicacao", "Campinas"),
    patient("pat_nara", "clinic_centro", "Nara Oliveira", cpf.nara, "1991-04-04", "19991001333", "google", "Campinas"),
    patient("pat_oito", "clinic_centro", "Otto Lima", cpf.otavio8, "1982-08-08", "19991001444", "fachada", "Sumaré"),
    {
      ...patient("pat_familia", "clinic_centro", "Fabiana Costa", cpf.familia, "1995-09-09", "19995554433", "indicacao", "Campinas"),
      guardianName: "Helena Costa",
      guardianPhone: "19991001555",
      phoneOwner: "paciente",
    },
    patient("pat_celia", "clinic_centro", "Célia Prado", cpf.celia, "1989-12-12", "19991001414", "site", "Campinas"),
    {
      ...patient("pat_legado", "clinic_centro", "Helena Duarte", cpf.legado ?? makeCpf("100200315"), "1987-03-03", "19991001110", "indicacao", "Campinas"),
      notes: "Cadastro regularizado depois da importação.",
    },
  ]);

  await db.insert(schema.questionnaires).values({
    id: "q_ana",
    clinicId: "clinic_centro",
    patientId: "pat_ana",
    kind: "anamnese_geral",
    answers: {
      alergia: "Não",
      cronica: "Não",
      medicacao: "Não",
      gestante: "Não",
      queixa: "Sensibilidade no dente 26 ao frio",
      sangramento: "Às vezes",
    },
    authorUserId: "usr_helena",
  });
  await db.insert(schema.clinicalNotes).values({
    id: "note_ana",
    clinicId: "clinic_centro",
    patientId: "pat_ana",
    authorName: "Helena Martins",
    body: "Avaliação inicial: sensibilidade em 26, indicada restauração em resina. Paciente orientada sobre higiene.",
  });

  const stale = new Date(now.getTime() - 12 * 24 * 60 * 60 * 1000);
  await db.insert(schema.budgets).values([
    budget("bud_ana", "clinic_centro", "pat_ana", "pro_helena", 1001, "Restauração do 26", "contratado", addDaysISO(todayISO(), 30), now),
    budget("bud_diego", "clinic_centro", "pat_diego", "pro_helena", 1002, "Canal do 36", "contratado", addDaysISO(todayISO(), 40), now),
    budget("bud_renato", "clinic_centro", "pat_renato", "pro_helena", 1003, "Restauração do 16", "contratado", addDaysISO(todayISO(), 20), now),
    budget("bud_elisa", "clinic_centro", "pat_elisa", "pro_helena", 1004, "Profilaxia antiga", "cancelado", addDaysISO(todayISO(), -20), stale),
    budget("bud_elisa_novo", "clinic_centro", "pat_elisa", "pro_helena", 1007, "Novo plano de profilaxia", "aguardando_aprovacao", addDaysISO(todayISO(), 20), now),
    budget("bud_sofia", "clinic_centro", "pat_sofia", "pro_caio", 1005, "Avaliação clínica", "em_aberto", addDaysISO(todayISO(), 15), now),
    budget("bud_celia", "clinic_centro", "pat_celia", "pro_helena", 1008, "Avaliação da Célia", "em_aberto", addDaysISO(todayISO(), 25), now),
    budget("bud_camila", "clinic_centro", "pat_camila", "pro_caio", 1009, "Avaliação da Camila", "em_aberto", addDaysISO(todayISO(), 20), now),
    budget("bud_legado", "clinic_centro", "pat_legado", "pro_helena", 1006, "Importação antiga", "contratado", addDaysISO(todayISO(), 10), now),
    budget("bud_joana", "clinic_estetica", "pat_joana", "pro_livia", 2001, "Limpeza de pele", "contratado", addDaysISO(todayISO(), 20), now),
  ]);

  await db.insert(schema.budgetItems).values([
    item("item_ana", "bud_ana", "cat_resina", "Restauração em resina composta", "odontologia", true, "26", 28000, "contratado"),
    item("item_diego", "bud_diego", "cat_canal", "Tratamento de canal", "odontologia", true, "36", 90000, "realizado"),
    item("item_renato", "bud_renato", "cat_resina", "Restauração em resina composta", "odontologia", true, "16", 28000, "contratado"),
    item("item_elisa", "bud_elisa", "cat_profilaxia", "Profilaxia", "odontologia", false, null, 18000, "em_aberto"),
    item("item_elisa_novo", "bud_elisa_novo", "cat_avaliacao", "Consulta de avaliação", "odontologia", false, null, 15000, "em_aberto"),
    item("item_sofia", "bud_sofia", "cat_clinico", "Consulta clínica geral", "clinica_geral", false, null, 22000, "em_aberto"),
    item("item_generico", "bud_legado", "cat_profilaxia", "Profilaxia", "odontologia", false, null, 18000, "em_aberto"),
    item("item_lente", "bud_legado", "cat_resina", "Restauração em resina composta", "odontologia", true, "11", 28000, "em_aberto"),
    item("item_sem_dente", "bud_legado", "cat_resina", "Restauração em resina composta", "odontologia", true, "21", 28000, "realizado"),
    item("item_joana", "bud_joana", "cat_pele", "Limpeza de pele profunda", "estetica", true, "face", 25000, "contratado"),
    item("item_celia", "bud_celia", "cat_avaliacao", "Consulta de avaliação", "odontologia", false, null, 15000, "em_aberto"),
    item("item_camila", "bud_camila", "cat_avaliacao", "Consulta de avaliação", "odontologia", false, null, 15000, "em_aberto"),
  ]);

  await db.insert(schema.contracts).values([
    contract("con_ana", "clinic_centro", "bud_ana", "pat_ana", 501, addDaysISO(todayISO(), -10), addDaysISO(todayISO(), 80), 28000),
    contract("con_diego", "clinic_centro", "bud_diego", "pat_diego", 502, addDaysISO(todayISO(), -15), addDaysISO(todayISO(), 90), 90000),
    contract("con_renato", "clinic_centro", "bud_renato", "pat_renato", 503, addDaysISO(todayISO(), -20), addDaysISO(todayISO(), 70), 28000, true),
    contract("con_legado", "clinic_centro", "bud_legado", "pat_legado", 504, addDaysISO(todayISO(), -30), addDaysISO(todayISO(), 60), 38000, true),
    contract("con_joana", "clinic_estetica", "bud_joana", "pat_joana", 601, addDaysISO(todayISO(), -5), addDaysISO(todayISO(), 40), 25000),
  ]);

  await db.insert(schema.appointments).values([
    appt("apt_ana_hoje", "clinic_centro", "pat_ana", "pro_helena", "room_1", 0, soon, 0, soon, 40, "procedimento", "confirmado", "Restauração do 26"),
    appt("apt_ana_prox", "clinic_centro", "pat_ana", "pro_helena", "room_1", 3, 9, 0, 9, 30, "retorno", "agendado", "Controle da restauração"),
    appt("apt_camila", "clinic_centro", "pat_camila", "pro_caio", "room_2", 0, Math.min(23, soon + 1), 0, Math.min(23, soon + 1), 30, "avaliacao", "chegou", "Aguardando chamada"),
    appt("apt_diego_hoje", "clinic_centro", "pat_diego", "pro_helena", "room_1", 0, Math.min(23, soon + 2), 0, Math.min(23, soon + 2), 40, "procedimento", "em_atendimento", "Sessão de canal"),
    appt("apt_diego_prox", "clinic_centro", "pat_diego", "pro_helena", "room_1", 2, 15, 0, 16, 0, "procedimento", "agendado", "Continuação do canal"),
    appt("apt_diego_ontem", "clinic_centro", "pat_diego", "pro_helena", "room_1", -1, 15, 0, 16, 0, "procedimento", "concluido", "Sessão realizada sem baixa"),
    appt("apt_bruno_falta", "clinic_centro", "pat_bruno", "pro_caio", "room_2", -1, 9, 0, 9, 30, "avaliacao", "faltou", null),
    appt("apt_sofia", "clinic_centro", "pat_sofia", "pro_caio", "room_2", 5, 9, 0, 9, 30, "avaliacao", "agendado", null),
    appt("apt_legado", "clinic_centro", "pat_legado", "pro_helena", "room_1", -1, 11, 0, 11, 30, "procedimento", "concluido", "Restauração concluída com baixa"),
    appt("apt_joana", "clinic_estetica", "pat_joana", "pro_livia", "room_estetica", 0, 10, 0, 11, 0, "procedimento", "confirmado", "Limpeza de pele"),
    appt("apt_celia", "clinic_centro", "pat_celia", "pro_helena", "room_1", -1, 16, 0, 16, 30, "avaliacao", "concluido", "Avaliação com orçamento aberto"),
    appt("apt_tiago_pendente", "clinic_centro", "pat_tiago", "pro_caio", "room_2", -2, 11, 0, 11, 30, "avaliacao", "cancelado", "Horário desmarcado"),
    ...["pro_helena", "pro_caio"].flatMap((professionalId, professionalIndex) =>
      Array.from({ length: 10 }, (_, hour) => {
        const clockHour = 8 + hour;
        const patientId = ["pat_ana", "pat_diego", "pat_sofia", "pat_celia", "pat_elisa"][(hour + professionalIndex) % 5];
        let type = "avaliacao";
        let status = "confirmado";
        let notes = "Confirmado no dia";
        if (clockHour === 8) {
          type = "compromisso";
          status = "confirmado";
          notes = "reunião de equipe";
        } else if (professionalId === "pro_helena" && clockHour === 9) {
          status = "faltou";
          notes = "Faltou";
        } else if (professionalId === "pro_helena" && clockHour === 14) {
          status = "concluido";
          notes = "Atendido";
        } else if (professionalId === "pro_caio" && clockHour === 16) {
          status = "agendado";
          notes = "A confirmar";
        }
        return appt(
          `apt_fill_${professionalId}_${clockHour}`,
          "clinic_centro",
          patientId,
          professionalId,
          professionalId === "pro_helena" ? "room_1" : "room_2",
          0,
          clockHour,
          type === "compromisso" ? 0 : 15,
          clockHour,
          45,
          type,
          status,
          notes,
        );
      }),
    ),
    ...[-1, 1, 2, 3, 4].flatMap((day) =>
      ["pro_helena", "pro_caio"].flatMap((professionalId, professionalIndex) =>
        [9, 11, 15].map((clockHour) => appt(
          `apt_week_${professionalId}_${day}_${clockHour}`,
          "clinic_centro",
          ["pat_ana", "pat_diego", "pat_sofia", "pat_celia", "pat_elisa"][(clockHour + professionalIndex + Math.abs(day)) % 5],
          professionalId,
          professionalId === "pro_helena" ? "room_1" : "room_2",
          day,
          clockHour,
          0,
          clockHour,
          40,
          "avaliacao",
          day < 0 ? "concluido" : "confirmado",
          day < 0 ? "Atendido" : "Confirmado no dia",
        )),
      ),
    ),
    ...(() => {
      const dow = clinicParts(new Date()).weekday;
      const monday = dow === 0 ? -6 : 1 - dow;
      if (monday === 0) return [];
      return [
        appt("apt_week_comp", "clinic_centro", "pat_ana", "pro_helena", "room_1", monday, 8, 0, 8, 45, "compromisso", "confirmado", "reunião de equipe"),
        appt("apt_week_comp_caio", "clinic_centro", "pat_sofia", "pro_caio", "room_2", monday, 8, 0, 8, 45, "compromisso", "confirmado", "reunião de equipe"),
      ];
    })(),
  ]);

  await db.insert(schema.appointmentProcedures).values([
    { id: "lnk_ana", appointmentId: "apt_ana_hoje", budgetItemId: "item_ana", name: "Restauração em resina composta" },
    { id: "lnk_diego", appointmentId: "apt_diego_ontem", budgetItemId: "item_diego", name: "Tratamento de canal" },
    { id: "lnk_joana", appointmentId: "apt_joana", budgetItemId: "item_joana", name: "Limpeza de pele profunda" },
    { id: "lnk_legado", appointmentId: "apt_legado", budgetItemId: "item_sem_dente", name: "Restauração em resina composta" },
    { id: "lnk_camila", appointmentId: "apt_camila", budgetItemId: "item_camila", name: "Consulta de avaliação" },
    { id: "lnk_celia_11", appointmentId: "apt_fill_pro_helena_11", budgetItemId: "item_celia", name: "Consulta de avaliação" },
    { id: "lnk_celia_16", appointmentId: "apt_fill_pro_helena_16", budgetItemId: "item_celia", name: "Consulta de avaliação" },
    { id: "lnk_celia_10", appointmentId: "apt_fill_pro_caio_10", budgetItemId: "item_celia", name: "Consulta de avaliação" },
    { id: "lnk_celia_15", appointmentId: "apt_fill_pro_caio_15", budgetItemId: "item_celia", name: "Consulta de avaliação" },
  ]);

  await db.insert(schema.procedureEvents).values({
    id: "evt_ana_data",
    clinicId: "clinic_centro",
    budgetItemId: "item_ana",
    appointmentId: "apt_ana_hoje",
    professionalId: "pro_helena",
    occurredOn: todayISO(),
    status: "realizado",
    notes: "Baixa no mesmo dia do atendimento.",
  });

  await db.insert(schema.waitingEntries).values({
    id: "wait_tiago",
    clinicId: "clinic_centro",
    patientId: "pat_tiago",
    professionalId: "pro_helena",
    preferredDate: addDaysISO(todayISO(), 1),
    notes: "Prefere manhã. Encaixe se abrir horário.",
    status: "aguardando",
  });

  await db.insert(schema.returns).values([
    {
      id: "ret_ana",
      clinicId: "clinic_centro",
      patientId: "pat_ana",
      professionalId: "pro_helena",
      dueDate: todayISO(),
      reason: "Controle pós-restauração",
      status: "agendado",
      appointmentId: "apt_ana_prox",
      notes: null,
    },
    {
      id: "ret_miguel",
      clinicId: "clinic_centro",
      patientId: "pat_miguel",
      professionalId: "pro_helena",
      dueDate: addDaysISO(todayISO(), -2),
      reason: "Revisão de selante",
      status: "vencido",
      appointmentId: null,
      notes: "Responsável ainda não retornou a ligação.",
    },
    {
      id: "ret_sofia",
      clinicId: "clinic_centro",
      patientId: "pat_sofia",
      professionalId: "pro_caio",
      dueDate: addDaysISO(todayISO(), 4),
      reason: "Trazer exames",
      status: "pendente",
      appointmentId: null,
      notes: null,
    },
  ]);

  await db.insert(schema.reminders).values([{
    id: "rem_camila",
    clinicId: "clinic_centro",
    patientId: "pat_camila",
    appointmentId: "apt_camila",
    channel: "whatsapp",
    body: "Olá, Camila Ferreira. Lembramos do seu horário de hoje na Clínica Horizonte Centro. Esta mensagem é simulada e não foi enviada pelo WhatsApp.",
    status: "simulado",
    providerMessageId: "mock_seed_camila",
    scheduledFor: at(0, 8, 0),
  }, {
    id: "rem_coord",
    clinicId: "clinic_centro",
    patientId: "pat_ana",
    appointmentId: null,
    channel: "whatsapp",
    body: "Aviso da coordenação: conferir o retorno da Ana Beatriz antes de fechar a agenda.",
    status: "simulado",
    providerMessageId: "mock_seed_coord",
    scheduledFor: at(0, 9, 0),
  }, {
    id: "rem_ok",
    clinicId: "clinic_centro",
    patientId: "pat_sofia",
    appointmentId: null,
    channel: "whatsapp",
    body: "Lembrete já tratado pela recepção.",
    status: "resolvido",
    providerMessageId: "mock_seed_ok",
    scheduledFor: at(-1, 9, 0),
  }]);

  await db.insert(schema.payments).values([
    {
      id: "pay_renato_1",
      clinicId: "clinic_centro",
      patientId: "pat_renato",
      contractId: "con_renato",
      amountCents: 10000,
      method: "pix",
      status: "recebido",
      dueDate: addDaysISO(todayISO(), -10),
      paidAt: at(-10, 16, 0),
      notes: "Entrada",
    },
    {
      id: "pay_renato_2",
      clinicId: "clinic_centro",
      patientId: "pat_renato",
      contractId: "con_renato",
      amountCents: 18000,
      method: "pix",
      status: "previsto",
      dueDate: addDaysISO(todayISO(), 12),
      paidAt: null,
      notes: "Saldo da restauração",
    },
    {
      id: "pay_joana",
      clinicId: "clinic_estetica",
      patientId: "pat_joana",
      contractId: "con_joana",
      amountCents: 25000,
      method: "cartao",
      status: "previsto",
      dueDate: todayISO(),
      paidAt: null,
      notes: null,
    },
  ]);

  await db.insert(schema.stockItems).values([
    { id: "stk_resina", clinicId: "clinic_centro", name: "Resina composta A2", unit: "seringa", quantity: 4, minQuantity: 10 },
    { id: "stk_luvas", clinicId: "clinic_centro", name: "Luvas de procedimento M", unit: "caixa", quantity: 18, minQuantity: 6 },
    { id: "stk_anest", clinicId: "clinic_centro", name: "Anestésico local", unit: "caixa", quantity: 7, minQuantity: 4 },
    { id: "stk_gel", clinicId: "clinic_estetica", name: "Gel de limpeza", unit: "frasco", quantity: 3, minQuantity: 2 },
  ]);

  await seedSeries();

  await db.insert(schema.auditLogs).values({
    id: "aud_seed",
    organizationId: "org_horizonte",
    clinicId: "clinic_centro",
    userId: "usr_otavio",
    action: "seed",
    entity: "organizacao",
    entityId: "org_horizonte",
    summary: "Carga inicial de demonstração com dados fictícios.",
  });
}

function patient(
  id: string,
  clinicId: string,
  fullName: string,
  cpf: string,
  birthDate: string,
  phone: string,
  origin: string,
  city: string,
) {
  const now = new Date();
  return {
    id,
    clinicId,
    fullName,
    cpf,
    birthDate,
    phone,
    email: null,
    sex: null,
    origin,
    originDetail: null,
    guardianName: null,
    guardianPhone: null,
    city,
    notes: null,
    lgpdConsent: true,
    createdAt: now,
    updatedAt: now,
  };
}

function budget(
  id: string,
  clinicId: string,
  patientId: string,
  professionalId: string,
  number: number,
  title: string,
  status: string,
  validUntil: string,
  lastFollowUpAt: Date,
) {
  const now = new Date();
  return {
    id,
    clinicId,
    patientId,
    professionalId,
    number,
    title,
    status,
    validUntil,
    notes: null,
    lastFollowUpAt,
    createdAt: lastFollowUpAt,
    updatedAt: now,
  };
}

function item(
  id: string,
  budgetId: string,
  catalogId: string | null,
  name: string,
  specialty: string,
  requiresRegion: boolean,
  regionCode: string | null,
  priceCents: number,
  status: string,
) {
  return { id, budgetId, catalogId, name, specialty, requiresRegion, regionCode, priceCents, status };
}

function contract(
  id: string,
  clinicId: string,
  budgetId: string,
  patientId: string,
  number: number,
  startDate: string,
  endDate: string,
  totalCents: number,
  signed = true,
) {
  return {
    id,
    clinicId,
    budgetId,
    patientId,
    number,
    startDate,
    endDate,
    totalCents,
    signed,
    status: "vigente",
  };
}

function appt(
  id: string,
  clinicId: string,
  patientId: string,
  professionalId: string,
  roomId: string,
  day: number,
  sh: number,
  sm: number,
  eh: number,
  em: number,
  type: string,
  status: string,
  notes: string | null,
) {
  const now = new Date();
  return {
    id,
    clinicId,
    patientId,
    professionalId,
    roomId,
    startAt: at(day, sh, sm),
    endAt: at(day, eh, em),
    type,
    status,
    notes,
    absenceContact: null,
    createdAt: now,
    updatedAt: now,
  };
}

async function seedSeries() {
  const names = [
    ["pat_serie_02", "Igor Santana", "masculino", "google"],
    ["pat_serie_03", "Julia Campos", "feminino", "instagram"],
    ["pat_serie_04", "Kaique Rocha", "masculino", "fachada"],
    ["pat_serie_05", "Lara Benites", "feminino", "plano"],
    ["pat_serie_06", "Marcelo Dias", "masculino", "indicacao"],
    ["pat_serie_07", "Nina Fogaça", "feminino", "google"],
    ["pat_serie_08", "Otávio Prado", "masculino", "instagram"],
  ] as const;
  const now = new Date();
  await db.insert(schema.patients).values(names.map(([id, fullName, sex, origin], index) => ({
    ...patient(id, "clinic_centro", fullName, makeCpf(`20030030${index}`), `198${index}-0${(index % 8) + 1}-1${index}`, `1999888000${index}`, origin, "Campinas"),
    sex,
    lgpdConsent: index % 2 === 0,
    email: `${id}@horizonte.exemplo`,
  })));
  const nowBudget = new Date();
  await db.insert(schema.budgets).values(names.map(([id, fullName], index) => budget(
    `bud_serie_${index}`,
    "clinic_centro",
    id,
    index % 2 === 0 ? "pro_helena" : "pro_caio",
    1800 + index,
    `Avaliação de ${fullName}`,
    "em_aberto",
    addDaysISO(todayISO(), 40),
    nowBudget,
  )));
  await db.insert(schema.appointments).values([
    ...names.map(([id], index) => appt(
      `apt_serie_past_${index}`,
      "clinic_centro",
      id,
      index % 2 === 0 ? "pro_helena" : "pro_caio",
      index % 2 === 0 ? "room_1" : "room_2",
      -((index + 1) * 3),
      10,
      0,
      10,
      30,
      "avaliacao",
      "concluido",
      null,
    )),
    ...names.map(([id], index) => appt(
      `apt_serie_next_${index}`,
      "clinic_centro",
      id,
      index % 2 === 0 ? "pro_helena" : "pro_caio",
      index % 2 === 0 ? "room_1" : "room_2",
      index + 2,
      11,
      0,
      11,
      30,
      "retorno",
      "confirmado",
      null,
    )),
  ]);
  await db.insert(schema.questionnaires).values({
    id: "q_serie_01",
    clinicId: "clinic_centro",
    patientId: "pat_serie_02",
    kind: "anamnese",
    answers: { queixa: "Sensibilidade ao frio", alergia: "Não" },
    authorUserId: "usr_helena",
    createdAt: now,
  });
}

async function seedFluxos() {
  const now = new Date();
  await db.insert(schema.deals).values([
    { id: "deal_igor", clinicId: "clinic_centro", patientId: "pat_serie_02", contactName: "Igor Santana", phone: "19998880001", stage: "abordagem", valueCents: 180000, ownerName: "Marina Duarte", createdAt: now, updatedAt: now },
    { id: "deal_julia", clinicId: "clinic_centro", patientId: "pat_serie_03", contactName: "Julia Campos", phone: "19998880002", stage: "sondagem", valueCents: 240000, ownerName: "Marina Duarte", createdAt: now, updatedAt: now },
    { id: "deal_lara", clinicId: "clinic_centro", patientId: "pat_serie_05", contactName: "Lara Benites", phone: "19998880004", stage: "negociacao", valueCents: 96000, ownerName: "Otávio Lemos", createdAt: now, updatedAt: now },
    { id: "deal_ana", clinicId: "clinic_centro", patientId: "pat_ana", contactName: "Ana Beatriz Souza", phone: "19991001001", stage: "fechado", valueCents: 420000, ownerName: "Helena Martins", createdAt: now, updatedAt: now },
  ]).onConflictDoNothing();
  await db.insert(schema.staffReminders).values({
    id: "lem_equipe_01",
    clinicId: "clinic_centro",
    authorName: "Marina Duarte",
    body: "Confirmar os retornos da semana na recepção.",
    createdAt: now,
  }).onConflictDoNothing();
  await sql.unsafe(readFileSync("drizzle/0007_orto_horario.sql", "utf8"));
  await sql.unsafe(`
    UPDATE patients SET nickname = v.nickname
    FROM (VALUES
      ('pat_ana', 'Bia'),
      ('pat_camila', 'Cami'),
      ('pat_diego', 'Diego'),
      ('pat_miguel', 'Miguel'),
      ('pat_serie_02', 'Igor'),
      ('pat_serie_06', 'Marcelo')
    ) AS v(id, nickname)
    WHERE patients.id = v.id AND (patients.nickname IS NULL OR patients.nickname = '')
  `);
  await db.insert(schema.internalMessages).values([
    { id: "chat_adm_01", clinicId: "clinic_centro", room: "administrativo", authorName: "Marina Duarte", body: "A sala 1 fica para avaliação até as 11h.", createdAt: now },
    { id: "chat_cli_01", clinicId: "clinic_centro", room: "corpo_clinico", authorName: "Helena Martins", body: "O canal da Camila continua na próxima sessão.", createdAt: now },
  ]).onConflictDoNothing();
}

async function ensureLuiz() {
  const secret = process.env.LUIZ_PASSWORD;
  if (!secret) {
    console.warn("LUIZ_PASSWORD ausente: a conta luizfellipe@horizonte.exemplo não foi criada nem atualizada.");
    return;
  }
  const email = "luizfellipe@horizonte.exemplo";
  const existing = await db.select().from(schema.user).where(eq(schema.user.email, email));
  if (existing[0]) return;
  const now = new Date();
  const password = await hashPassword(secret);
  const id = "usr_luiz";
  await db.insert(schema.user).values({ id, name: "Luiz Fellipe", email, emailVerified: true, createdAt: now, updatedAt: now });
  await db.insert(schema.account).values({
    id: "acc_usr_luiz",
    accountId: id,
    providerId: "credential",
    userId: id,
    password,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.clinicMembers).values([
    { id: "mem_luiz_c", clinicId: "clinic_centro", userId: id, role: "administrador", active: true },
    { id: "mem_luiz_e", clinicId: "clinic_estetica", userId: id, role: "administrador", active: true },
  ]);
  console.log("Conta luizfellipe@horizonte.exemplo criada como administrador nas duas clínicas.");
}

/**
 * Conta do dono da plataforma (OWNER_EMAIL / OWNER_NAME). Criada sem senha:
 * o primeiro acesso é pelo "Esqueci minha senha", e quem define a senha é o dono.
 * Fica como administrador das clínicas da demonstração; sem elas, ganha uma clínica própria.
 */
async function ensureOwner() {
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (!email) return;
  const name = process.env.OWNER_NAME?.trim() || email.split("@")[0];
  const now = new Date();
  let [owner] = await db.select().from(schema.user).where(eq(schema.user.email, email)).limit(1);
  if (!owner) {
    [owner] = await db.insert(schema.user).values({
      id: `usr_${crypto.randomUUID()}`,
      name,
      email,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    }).returning();
    console.log(`Conta do dono criada: ${email}. Defina a senha em /esqueci-senha.`);
  }
  const demo = await db.select({ id: schema.clinics.id }).from(schema.clinics).where(eq(schema.clinics.organizationId, "org_horizonte"));
  const memberships = await db.select().from(schema.clinicMembers).where(eq(schema.clinicMembers.userId, owner.id));
  if (demo.length) {
    for (const clinic of demo) {
      const current = memberships.find((item) => item.clinicId === clinic.id);
      if (!current) {
        await db.insert(schema.clinicMembers).values({ id: `mem_${crypto.randomUUID()}`, clinicId: clinic.id, userId: owner.id, role: "administrador", active: true });
      } else if (!current.active || current.role !== "administrador") {
        await db.update(schema.clinicMembers).set({ role: "administrador", active: true }).where(eq(schema.clinicMembers.id, current.id));
      }
    }
    console.log(`Dono ${email} é administrador das ${demo.length} clínicas da demonstração.`);
  } else if (!memberships.length) {
    const organizationId = `org_${crypto.randomUUID()}`;
    const clinicId = `clinic_${crypto.randomUUID()}`;
    await db.insert(schema.organizations).values({ id: organizationId, name: "Marketing Vision", createdAt: now });
    await db.insert(schema.clinics).values({ id: clinicId, organizationId, name: "Clínica Marketing Vision", city: "Não informada", phone: "Não informado", specialties: ["clinica_geral"], odontogramEnabled: false, createdAt: now });
    await db.insert(schema.clinicMembers).values({ id: `mem_${crypto.randomUUID()}`, clinicId, userId: owner.id, role: "administrador", active: true });
    console.log(`Dono ${email} ganhou a clínica própria Clínica Marketing Vision.`);
  }
  await ensureOwnerClinics(owner.id, now);
}

/**
 * Clínicas reais administradas pelo dono (OWNER_CLINICS="Nome|Cidade;Outra|Cidade").
 * Cria a clínica na primeira vez e garante o dono como administrador. Só nome e cidade
 * passam por aqui; dados de pacientes entram pela tela Administração > Importar.
 */
async function ensureOwnerClinics(ownerId: string, now: Date) {
  const entries = (process.env.OWNER_CLINICS ?? "").split(";").map((item) => item.trim()).filter(Boolean);
  for (const entry of entries) {
    const [name, city = "Não informada"] = entry.split("|").map((item) => item.trim());
    if (!name) continue;
    const mine = await db
      .select({ id: schema.clinics.id })
      .from(schema.clinics)
      .innerJoin(schema.clinicMembers, eq(schema.clinicMembers.clinicId, schema.clinics.id))
      .where(and(eq(schema.clinics.name, name), eq(schema.clinicMembers.userId, ownerId)))
      .limit(1);
    if (mine.length) continue;
    const organizationId = `org_${crypto.randomUUID()}`;
    const clinicId = `clinic_${crypto.randomUUID()}`;
    await db.insert(schema.organizations).values({ id: organizationId, name, createdAt: now });
    await db.insert(schema.clinics).values({ id: clinicId, organizationId, name, city, phone: "Não informado", specialties: ["estetica_facial", "clinica_geral"], odontogramEnabled: false, onboardingDone: true, createdAt: now });
    await db.insert(schema.clinicMembers).values({ id: `mem_${crypto.randomUUID()}`, clinicId, userId: ownerId, role: "administrador", active: true });
    console.log(`Clínica ${name} criada com o dono como administrador.`);
  }
}

async function main() {
  await migrate(db, { migrationsFolder: "./drizzle" });
  await sql.unsafe(
    "CREATE UNIQUE INDEX IF NOT EXISTS patients_clinic_cpf ON patients (clinic_id, cpf) WHERE cpf IS NOT NULL",
  );
  const reset = process.argv.includes("--reset");
  if (reset) await resetData();
  const [row] = await db.select({ value: count() }).from(schema.organizations);
  const [clinicRow] = await db.select({ value: count() }).from(schema.clinics);
  const [userRow] = await db.select({ value: count() }).from(schema.user);
  console.log(`Banco: ${row?.value ?? 0} organização(ões), ${clinicRow?.value ?? 0} clínica(s), ${userRow?.value ?? 0} usuário(s).`);
  if ((clinicRow?.value ?? 0) === 0 && ((row?.value ?? 0) > 0 || (userRow?.value ?? 0) > 0)) {
    // Sobras de um seed ou cadastro que quebrou no meio (sem nenhuma clínica criada).
    // Remove só a demonstração e as organizações vazias; contas de pessoas reais ficam.
    console.log("Seed incompleto encontrado: limpando as sobras da demonstração.");
    await sql.unsafe(`
      DELETE FROM session WHERE user_id IN (SELECT id FROM "user" WHERE email LIKE '%@horizonte.exemplo');
      DELETE FROM account WHERE user_id IN (SELECT id FROM "user" WHERE email LIKE '%@horizonte.exemplo');
      DELETE FROM "user" WHERE email LIKE '%@horizonte.exemplo';
      DELETE FROM organizations WHERE id NOT IN (SELECT organization_id FROM clinics);
    `);
  }
  const [again] = await db.select({ value: count() }).from(schema.clinics);
  if ((again?.value ?? 0) === 0) {
    await seed();
    console.log("Schema aplicado e dados fictícios carregados.");
  } else {
    console.log("Schema aplicado. Seed ignorado porque já existem clínicas. Use --reset para recarregar a demonstração.");
  }
  await seedFluxos();
  await sql.unsafe(`
    INSERT INTO public_schedule_links (clinic_id, token) VALUES
      ('clinic_centro', 'horizonte-centro'),
      ('clinic_estetica', 'horizonte-estetica')
    ON CONFLICT (clinic_id) DO NOTHING
  `);
  await sql.unsafe(`UPDATE patients SET chart_number = chart_from_id(id) WHERE chart_number IS NULL OR chart_number = '' OR chart_number = '000000'`);
  if (process.env.SEED_SEM_SENHAS) {
    // A senha de demonstração está no README de um repositório público: em produção ela não pode abrir conta nenhuma.
    const removed = await sql.unsafe(`
      DELETE FROM account
      WHERE provider_id = 'credential'
        AND user_id IN (SELECT id FROM "user" WHERE email LIKE '%@horizonte.exemplo' AND email <> 'luizfellipe@horizonte.exemplo')
      RETURNING id
    `);
    if (removed.length) console.log(`Senha de demonstração desativada em ${removed.length} conta(s) fictícia(s).`);
  }
  await ensureLuiz();
  await ensureOwner();
  await sql.end();
}

main().catch(async (error) => {
  console.error(error);
  await sql.end({ timeout: 1 }).catch(() => undefined);
  process.exit(1);
});
