import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { clinicParts, formatCents, formatTime, todayISO } from "@/lib/format";
import { FlowBoard } from "@/components/flow-board";
import { EmptyState, PageHeader } from "@/components/fields";
import { ScreenTools } from "@/components/screen-tools";

export default async function FlowPage() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const today = todayISO();
  const names = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const professionals = new Map(bundle.professionals.map((person) => [person.id, person.name]));
  const rooms = new Map(bundle.rooms.map((room) => [room.id, room.name]));
  const rows = bundle.appointments
    .filter((appointment) => clinicParts(appointment.startAt).isoDate === today)
    .filter((appointment) => !["cancelado", "faltou"].includes(appointment.status))
    .map((appointment) => {
      const budget = bundle.budgets.find((item) => item.patientId === appointment.patientId && item.status !== "cancelado" && item.status !== "recusado");
      return {
        id: appointment.id,
        patientId: appointment.patientId,
        patientName: names.get(appointment.patientId) ?? "Paciente",
        professionalName: professionals.get(appointment.professionalId) ?? "",
        roomName: appointment.roomId ? rooms.get(appointment.roomId) ?? "" : "Sem sala",
        time: formatTime(appointment.startAt),
        status: appointment.status,
        budgetTitle: budget?.title ?? "Sem orçamento",
        procedureName: (bundle.links.find((link) => link.appointmentId === appointment.id)
          ? bundle.items.find((item) => item.id === bundle.links.find((link) => link.appointmentId === appointment.id)?.budgetItemId)?.name
          : bundle.items.find((item) => item.budgetId === budget?.id)?.name) ?? "Sem procedimento",
        procedureValue: (() => {
          const linked = bundle.items.find((item) => item.id === bundle.links.find((link) => link.appointmentId === appointment.id)?.budgetItemId)
            ?? bundle.items.find((item) => item.budgetId === budget?.id);
          return linked ? formatCents(linked.priceCents) : "";
        })(),
        durationMin: Math.max(0, Math.round((appointment.endAt.getTime() - appointment.startAt.getTime()) / 60000)),
        waitMin: appointment.status === "chegou" ? Math.max(0, Math.round((Date.now() - appointment.startAt.getTime()) / 60000)) : 0,
        late: appointment.startAt.getTime() < Date.now() && ["agendado", "confirmado"].includes(appointment.status),
        phone: bundle.patients.find((patient) => patient.id === appointment.patientId)?.phone ?? "",
      };
    });

  return (
    <div>
      <PageHeader icon="account_tree" title="Fluxo na Clínica" description="Indicadores do dia e kanban em três colunas: aguardando, em espera e em atendimento.">
        <ScreenTools help="Os indicadores usam os horários de hoje. O kanban move o paciente de Aguardando para Em espera e depois para Em atendimento." />
      </PageHeader>
      {rows.length === 0 ? (
        <EmptyState title="Nenhum paciente no fluxo" body="Os agendados de hoje aparecem aqui." />
      ) : (
        <FlowBoard
          rows={rows}
          professionals={bundle.professionals.map((person) => ({ id: person.id, name: person.name }))}
          catalog={bundle.catalog.map((item) => ({ id: item.id, name: item.name }))}
          items={bundle.items.filter((item) => item.status === "contratado").map((item) => ({
            id: item.id,
            patientId: bundle.budgets.find((budget) => budget.id === item.budgetId)?.patientId ?? "",
            name: item.name,
            regionCode: item.regionCode,
          }))}
        />
      )}
    </div>
  );
}
