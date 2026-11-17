import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { AgendaBoard } from "@/components/agenda-board";
import { SPECIALTY_LABEL, type Specialty } from "@/lib/constants";
import { formatPhone, todayISO } from "@/lib/format";

export default async function AgendaPage() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const patients = new Map(bundle.patients.map((patient) => [patient.id, patient]));
  return (
    <AgendaBoard
      professionals={bundle.professionals.filter((person) => person.active).map((person) => ({
        id: person.id,
        name: person.name,
        color: person.color,
        specialty: SPECIALTY_LABEL[person.specialty as Specialty] ?? person.specialty,
      }))}
      rooms={bundle.rooms.filter((room) => room.active).map((room) => ({ id: room.id, name: room.name }))}
      patients={bundle.patients.map((patient, index) => ({
        id: patient.id,
        name: patient.fullName,
        phone: patient.phone ? formatPhone(patient.phone) : "",
        code: String(1000 + index),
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
        };
      })}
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
        patientName: patients.get(item.patientId)?.fullName ?? "Paciente",
        dueDate: item.dueDate,
        reason: item.reason,
        notes: item.notes,
      }))}
      items={bundle.items.filter((item) => item.status === "contratado").map((item) => ({
        id: item.id,
        patientId: bundle.budgets.find((budget) => budget.id === item.budgetId)?.patientId ?? "",
        name: item.name,
        regionCode: item.regionCode,
      }))}
      catalog={bundle.catalog.filter((item) => item.active).map((item) => ({ id: item.id, name: item.name }))}
      initialDay={todayISO()}
    />
  );
}
