import { eq } from "drizzle-orm";
import { getContext } from "@/lib/context";
import { db, schema } from "@/db";
import { loadBundle } from "@/server/queries";
import { AgendaBoard } from "@/components/agenda-board";
import { SPECIALTY_LABEL, type Specialty } from "@/lib/constants";
import { can } from "@/lib/permissions";
import { displayChartNumber, formatPhone, todayISO } from "@/lib/format";

export default async function AgendaPage() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const patients = new Map(bundle.patients.map((patient) => [patient.id, patient]));
  const blocks = await db.select().from(schema.agendaBlocks).where(eq(schema.agendaBlocks.clinicId, ctx.clinic.id));
  const [link] = await db.select().from(schema.publicScheduleLinks).where(eq(schema.publicScheduleLinks.clinicId, ctx.clinic.id)).limit(1);
  const procedureOf = new Map(bundle.links.map((linkRow) => [linkRow.appointmentId, linkRow.name]));
  return (
    <AgendaBoard
      professionals={bundle.professionals.filter((person) => person.active).map((person) => ({
        id: person.id,
        name: person.name,
        color: person.color,
        specialty: SPECIALTY_LABEL[person.specialty as Specialty] ?? person.specialty,
      }))}
      rooms={bundle.rooms.filter((room) => room.active).map((room) => ({ id: room.id, name: room.name, color: room.color }))}
      patients={bundle.patients.map((patient) => ({
        id: patient.id,
        name: patient.fullName,
        phone: patient.phone ? formatPhone(patient.phone) : "",
        phone2: patient.phone2 ? formatPhone(patient.phone2) : "",
        email: patient.email ?? "",
        birthDate: patient.birthDate ?? "",
        code: displayChartNumber(patient.chartNumber, patient.id),
        insurance: patient.insurance ?? "",
        active: patient.active,
        phoneAlert: patient.phoneOwner,
        incomplete: !patient.cpf || !patient.origin || !patient.lgpdConsent,
      }))}
      hours={bundle.hours.map((hour) => ({ professionalId: hour.professionalId, weekday: hour.weekday, startMin: hour.startMin, endMin: hour.endMin }))}
      events={bundle.appointments.map((appointment) => {
        const patient = patients.get(appointment.patientId);
        const index = bundle.patients.findIndex((item) => item.id === appointment.patientId);
        return {
          id: appointment.id,
          title: patient?.fullName ?? "Paciente",
          start: appointment.startAt.toISOString(),
          end: appointment.endAt.toISOString(),
          professionalId: appointment.professionalId,
          roomId: appointment.roomId,
          status: appointment.status,
          patientId: appointment.patientId,
          patientName: patient?.fullName ?? "Paciente",
          phone: patient?.phone ? formatPhone(patient.phone) : "",
          code: index >= 0 ? String(1000 + index) : "",
          type: appointment.type,
          notes: appointment.notes,
          convenio: patient?.origin === "plano",
          procedure: procedureOf.get(appointment.id) ?? "",
          block: false,
          visitKind: appointment.visitKind,
        };
      }).concat(blocks.map((block) => ({
        id: block.id,
        title: block.title,
        start: block.startAt.toISOString(),
        end: block.endAt.toISOString(),
        professionalId: block.professionalId,
        roomId: block.roomId,
        status: "confirmado",
        patientId: "",
        patientName: "",
        phone: "",
        code: "",
        type: "compromisso",
        notes: block.title,
        convenio: false,
        procedure: "",
        block: true,
        visitKind: null,
        allDay: block.allDay,
      })))}
      waiting={bundle.waiting.map((entry) => ({
        id: entry.id,
        patientId: entry.patientId,
        patientName: patients.get(entry.patientId)?.fullName ?? "Paciente",
        notes: entry.notes,
        preferredDate: entry.preferredDate,
        status: entry.status,
      }))}
      returns={bundle.returns.filter((item) => item.status === "pendente" || item.status === "vencido").map((item) => ({
        id: item.id,
        patientId: item.patientId,
        patientName: patients.get(item.patientId)?.fullName ?? "Paciente",
        dueDate: item.dueDate,
        reason: item.reason,
        notes: item.notes,
        status: item.status,
      }))}
      items={bundle.items.filter((item) => item.status !== "cancelado").map((item) => ({
        id: item.id,
        patientId: bundle.budgets.find((budget) => budget.id === item.budgetId)?.patientId ?? "",
        name: item.name,
        status: item.status,
      }))}
      money={[
        ...bundle.budgets.map((budget) => ({ id: budget.id, patientId: budget.patientId, title: `${budget.number} ${budget.title}`, status: budget.status, kind: "orcamento" as const })),
        ...bundle.contracts.map((contract) => ({ id: contract.id, patientId: contract.patientId, title: String(contract.number), status: contract.status, kind: "contrato" as const })),
      ]}
      payments={bundle.payments.map((payment) => ({
        id: payment.id,
        patientId: payment.patientId,
        appointmentId: payment.appointmentId,
        amountCents: payment.amountCents,
        method: payment.method,
        status: payment.status,
      }))}
      reminders={bundle.reminders.map((reminder) => ({
        appointmentId: reminder.appointmentId,
        body: reminder.body,
        when: reminder.scheduledFor.toISOString(),
      }))}
      canFinance={Boolean(ctx.role && can(ctx.role, "financeiro"))}
      dental={ctx.clinic.odontogramEnabled}
      initialDay={todayISO()}
      publicHref={link ? `/horario/${link.token}` : ""}
    />
  );
}
