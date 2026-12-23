import { and, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { collectUsageAlerts } from "@/lib/rules";

export async function loadBundle(clinicId: string) {
  const [
    patients,
    professionals,
    rooms,
    catalog,
    budgets,
    contracts,
    appointments,
    waiting,
    returnRows,
    reminderRows,
    notes,
    questionnaires,
    stock,
    payments,
    audits,
    followups,
    surgeryCases,
  ] = await Promise.all([
    db.select().from(schema.patients).where(eq(schema.patients.clinicId, clinicId)).orderBy(schema.patients.fullName),
    db.select().from(schema.professionals).where(eq(schema.professionals.clinicId, clinicId)).orderBy(schema.professionals.name),
    db.select().from(schema.rooms).where(eq(schema.rooms.clinicId, clinicId)).orderBy(schema.rooms.name),
    db.select().from(schema.catalogItems).where(eq(schema.catalogItems.clinicId, clinicId)).orderBy(schema.catalogItems.name),
    db.select().from(schema.budgets).where(eq(schema.budgets.clinicId, clinicId)).orderBy(desc(schema.budgets.number)),
    db.select().from(schema.contracts).where(eq(schema.contracts.clinicId, clinicId)).orderBy(desc(schema.contracts.number)),
    db.select().from(schema.appointments).where(eq(schema.appointments.clinicId, clinicId)).orderBy(schema.appointments.startAt),
    db.select().from(schema.waitingEntries).where(eq(schema.waitingEntries.clinicId, clinicId)).orderBy(desc(schema.waitingEntries.createdAt)),
    db.select().from(schema.returns).where(eq(schema.returns.clinicId, clinicId)).orderBy(schema.returns.dueDate),
    db.select().from(schema.reminders).where(eq(schema.reminders.clinicId, clinicId)).orderBy(desc(schema.reminders.createdAt)),
    db.select().from(schema.clinicalNotes).where(eq(schema.clinicalNotes.clinicId, clinicId)).orderBy(desc(schema.clinicalNotes.createdAt)),
    db.select().from(schema.questionnaires).where(eq(schema.questionnaires.clinicId, clinicId)).orderBy(desc(schema.questionnaires.createdAt)),
    db.select().from(schema.stockItems).where(eq(schema.stockItems.clinicId, clinicId)).orderBy(schema.stockItems.name),
    db.select().from(schema.payments).where(eq(schema.payments.clinicId, clinicId)).orderBy(schema.payments.dueDate),
    db.select().from(schema.auditLogs).where(eq(schema.auditLogs.clinicId, clinicId)).orderBy(desc(schema.auditLogs.createdAt)).limit(80),
    db
      .select({ followup: schema.budgetFollowups })
      .from(schema.budgetFollowups)
      .innerJoin(schema.budgets, eq(schema.budgetFollowups.budgetId, schema.budgets.id))
      .where(eq(schema.budgets.clinicId, clinicId))
      .orderBy(desc(schema.budgetFollowups.createdAt)),
    db.select().from(schema.surgeryCases).where(eq(schema.surgeryCases.clinicId, clinicId)).orderBy(schema.surgeryCases.createdAt),
  ]);

  const professionalIds = professionals.map((professional) => professional.id);
  const hours = professionalIds.length
    ? await db
        .select()
        .from(schema.professionalHours)
        .where(inArray(schema.professionalHours.professionalId, professionalIds))
    : [];

  const budgetIds = budgets.map((budget) => budget.id);
  const items = budgetIds.length
    ? await db.select().from(schema.budgetItems).where(inArray(schema.budgetItems.budgetId, budgetIds))
    : [];

  const appointmentIds = appointments.map((appointment) => appointment.id);
  const links = appointmentIds.length
    ? await db
        .select()
        .from(schema.appointmentProcedures)
        .where(inArray(schema.appointmentProcedures.appointmentId, appointmentIds))
    : [];

  const events = items.length
    ? await db
        .select()
        .from(schema.procedureEvents)
        .where(inArray(schema.procedureEvents.budgetItemId, items.map((item) => item.id)))
    : [];

  const charts = patients.length
    ? await db
        .select()
        .from(schema.odontograms)
        .where(and(eq(schema.odontograms.clinicId, clinicId), inArray(schema.odontograms.patientId, patients.map((patient) => patient.id))))
    : [];

  const budgetById = new Map(budgets.map((budget) => [budget.id, budget]));
  const alerts = collectUsageAlerts({
    now: new Date(),
    patients: patients.map((patient) => ({
      id: patient.id,
      fullName: patient.fullName,
      cpf: patient.cpf,
      birthDate: patient.birthDate,
      phone: patient.phone,
      phoneOwner: patient.phoneOwner,
      origin: patient.origin,
      originDetail: patient.originDetail,
      guardianName: patient.guardianName,
      guardianPhone: patient.guardianPhone,
    })),
    budgets: budgets.map((budget) => ({
      id: budget.id,
      patientId: budget.patientId,
      status: budget.status,
      validUntil: budget.validUntil,
      createdAt: budget.createdAt,
    })),
    items: items.map((item) => ({
      id: item.id,
      budgetId: item.budgetId,
      patientId: budgetById.get(item.budgetId)?.patientId ?? "",
      name: item.name,
      specialty: item.specialty,
      requiresRegion: item.requiresRegion,
      regionCode: item.regionCode,
      status: item.status,
    })),
    contracts: contracts.map((contract) => ({
      id: contract.id,
      budgetId: contract.budgetId,
      patientId: contract.patientId,
      startDate: contract.startDate,
      endDate: contract.endDate,
      signed: contract.signed,
    })),
    appointments: appointments.map((appointment) => ({
      id: appointment.id,
      patientId: appointment.patientId,
      professionalId: appointment.professionalId,
      roomId: appointment.roomId,
      start: appointment.startAt,
      end: appointment.endAt,
      status: appointment.status,
      type: appointment.type,
      absenceContact: appointment.absenceContact,
    })),
    links: links.map((link) => ({ appointmentId: link.appointmentId, budgetItemId: link.budgetItemId })),
    events: events.map((event) => ({
      budgetItemId: event.budgetItemId,
      appointmentId: event.appointmentId,
      occurredOn: event.occurredOn,
      status: event.status,
    })),
  });

  return {
    patients,
    professionals,
    hours,
    rooms,
    catalog,
    budgets,
    items,
    contracts,
    appointments,
    links,
    events,
    waiting,
    returns: returnRows,
    reminders: reminderRows,
    notes,
    questionnaires,
    stock,
    payments,
    audits,
    followups: followups.map((row) => row.followup),
    surgeryCases,
    charts,
    alerts,
  };
}

export type ClinicBundle = Awaited<ReturnType<typeof loadBundle>>;
