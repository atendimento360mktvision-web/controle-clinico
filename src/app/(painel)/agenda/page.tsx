import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { AgendaBoard } from "@/components/agenda-board";
import { todayISO } from "@/lib/format";
import { PageHeader } from "@/components/fields";

export default async function AgendaPage() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const patientName = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  return (
    <div>
      <PageHeader title="Agendamentos" description="Por profissional e consultório, com fila de espera e mapa de disponibilidade." />
      <AgendaBoard
        professionals={bundle.professionals.filter((person) => person.active).map((person) => ({ id: person.id, name: person.name, color: person.color }))}
        rooms={bundle.rooms.filter((room) => room.active).map((room) => ({ id: room.id, name: room.name }))}
        patients={bundle.patients.map((patient) => ({ id: patient.id, name: patient.fullName }))}
        hours={bundle.hours.map((hour) => ({ professionalId: hour.professionalId, weekday: hour.weekday, startMin: hour.startMin, endMin: hour.endMin }))}
        events={bundle.appointments.map((appointment) => ({
          id: appointment.id,
          title: patientName.get(appointment.patientId) ?? "Paciente",
          start: appointment.startAt.toISOString(),
          end: appointment.endAt.toISOString(),
          professionalId: appointment.professionalId,
          roomId: appointment.roomId,
          status: appointment.status,
          patientId: appointment.patientId,
          patientName: patientName.get(appointment.patientId) ?? "Paciente",
          type: appointment.type,
          notes: appointment.notes,
        }))}
        waiting={bundle.waiting.map((entry) => ({
          id: entry.id,
          patientId: entry.patientId,
          patientName: patientName.get(entry.patientId) ?? "Paciente",
          notes: entry.notes,
          preferredDate: entry.preferredDate,
          status: entry.status,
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
    </div>
  );
}
