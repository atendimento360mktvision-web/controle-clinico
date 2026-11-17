import { and, eq, gte, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { TIMEZONE } from "@/lib/constants";
import { addDaysISO, formatDateTime, todayISO } from "@/lib/format";
import { isValidBrPhone } from "@/lib/rules";
import { getMessagingProvider, reminderBody } from "@/lib/whatsapp";
import { fromZonedTime } from "date-fns-tz";
import { writeAudit } from "./audit";

export async function runDailyMaintenance(clinicId?: string) {
  const today = todayISO();
  const tomorrow = addDaysISO(today, 1);
  const dayAfter = addDaysISO(today, 2);
  const windowStart = fromZonedTime(`${tomorrow} 00:00:00`, TIMEZONE);
  const windowEnd = fromZonedTime(`${dayAfter} 00:00:00`, TIMEZONE);

  const dueReturns = await db
    .select()
    .from(schema.returns)
    .where(
      clinicId
        ? and(eq(schema.returns.status, "pendente"), eq(schema.returns.clinicId, clinicId))
        : eq(schema.returns.status, "pendente"),
    );
  let returnsMarked = 0;
  for (const row of dueReturns) {
    if (row.dueDate < today) {
      await db.update(schema.returns).set({ status: "vencido" }).where(eq(schema.returns.id, row.id));
      returnsMarked += 1;
    }
  }

  const appointments = await db
    .select()
    .from(schema.appointments)
    .where(
      clinicId
        ? and(
            gte(schema.appointments.startAt, windowStart),
            lt(schema.appointments.startAt, windowEnd),
            eq(schema.appointments.clinicId, clinicId),
          )
        : and(gte(schema.appointments.startAt, windowStart), lt(schema.appointments.startAt, windowEnd)),
    );

  const provider = getMessagingProvider();
  let remindersCreated = 0;
  const skipped: string[] = [];

  for (const appointment of appointments) {
    if (!["agendado", "confirmado"].includes(appointment.status)) continue;
    const [existing] = await db
      .select({ id: schema.reminders.id })
      .from(schema.reminders)
      .where(eq(schema.reminders.appointmentId, appointment.id))
      .limit(1);
    if (existing) continue;
    const [patient] = await db.select().from(schema.patients).where(eq(schema.patients.id, appointment.patientId)).limit(1);
    const [professional] = await db.select().from(schema.professionals).where(eq(schema.professionals.id, appointment.professionalId)).limit(1);
    const [clinic] = await db.select().from(schema.clinics).where(eq(schema.clinics.id, appointment.clinicId)).limit(1);
    if (!patient || !professional || !clinic) continue;
    if (!patient.phone || !isValidBrPhone(patient.phone)) {
      skipped.push(patient.fullName);
      continue;
    }
    const body = reminderBody({
      patientName: patient.fullName,
      when: formatDateTime(appointment.startAt),
      clinicName: clinic.name,
      professionalName: professional.name,
    });
    const result = await provider.send({ to: patient.phone, body, clinicId: clinic.id });
    await db.insert(schema.reminders).values({
      id: crypto.randomUUID(),
      clinicId: clinic.id,
      patientId: patient.id,
      appointmentId: appointment.id,
      channel: "whatsapp",
      body,
      status: "simulado",
      providerMessageId: result.id,
      scheduledFor: appointment.startAt,
    });
    remindersCreated += 1;
  }

  await writeAudit({
    clinicId: clinicId ?? null,
    action: "cron.diario",
    entity: "lembrete",
    summary: `Rotina diária: ${returnsMarked} retorno(s) vencido(s), ${remindersCreated} lembrete(s) simulado(s).`,
  });

  return { returnsMarked, remindersCreated, skipped };
}
