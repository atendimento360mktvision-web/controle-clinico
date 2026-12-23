import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { clinicParts, formatCents, formatDay, formatTime, toDateTimeLocal, todayISO } from "@/lib/format";
import { VISIT_GROUPS } from "@/lib/visit-kinds";
import { FlowBoard } from "@/components/flow-board";
import { SurgeryBoard, type SurgeryCard } from "@/components/surgery-board";
import { EmptyState, PageHeader } from "@/components/fields";
import { ScreenTools } from "@/components/screen-tools";

const VISIT_LABEL = new Map<string, string>(VISIT_GROUPS.flatMap((group) => group.items.map(([value, label]) => [value, label] as [string, string])));

export default async function FlowPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const aba = params.aba === "cirurgias" ? "cirurgias" : "dia";
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const today = todayISO();
  const names = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const professionals = new Map(bundle.professionals.map((person) => [person.id, person.name]));
  const rooms = new Map(bundle.rooms.map((room) => [room.id, room.name]));
  const caseById = new Map(bundle.surgeryCases.map((row) => [row.id, row]));
  const appointmentById = new Map(bundle.appointments.map((row) => [row.id, row]));
  const openCaseByPatient = new Map(
    bundle.surgeryCases.filter((row) => ["interesse", "marcada", "realizada"].includes(row.status)).map((row) => [row.patientId, row]),
  );

  function surgeryTag(patientId: string) {
    const row = openCaseByPatient.get(patientId);
    if (!row) return "";
    if (row.status === "interesse") return "Interesse em cirurgia";
    if (row.status === "marcada") {
      const surgery = row.surgeryAppointmentId ? appointmentById.get(row.surgeryAppointmentId) : undefined;
      return surgery ? `Cirurgia marcada ${formatDay(surgery.startAt).slice(0, 5)}` : "Cirurgia marcada";
    }
    return "Pós-operatório";
  }

  const rows = bundle.appointments
    .filter((appointment) => clinicParts(appointment.startAt).isoDate === today)
    .filter((appointment) => !["cancelado", "faltou"].includes(appointment.status))
    .map((appointment) => {
      const budget = bundle.budgets.find((item) => item.patientId === appointment.patientId && item.status !== "cancelado" && item.status !== "recusado");
      const link = bundle.links.find((item) => item.appointmentId === appointment.id);
      const linkedItem = link?.budgetItemId ? bundle.items.find((item) => item.id === link.budgetItemId) : undefined;
      const surgeryCase = appointment.surgeryCaseId ? caseById.get(appointment.surgeryCaseId) : undefined;
      const procedureName = surgeryCase
        ? `${appointment.type === "retorno" ? "Retorno pós-cirúrgico" : "Cirurgia"}${surgeryCase.procedureName ? ` · ${surgeryCase.procedureName}` : ""}`
        : linkedItem?.name
          ?? link?.name
          ?? bundle.items.find((item) => item.budgetId === budget?.id)?.name
          ?? (appointment.visitKind ? VISIT_LABEL.get(appointment.visitKind) : undefined)
          ?? "Sem procedimento";
      const priced = linkedItem ?? bundle.items.find((item) => item.budgetId === budget?.id);
      return {
        id: appointment.id,
        patientId: appointment.patientId,
        patientName: names.get(appointment.patientId) ?? "Paciente",
        professionalId: appointment.professionalId,
        professionalName: professionals.get(appointment.professionalId) ?? "",
        roomName: appointment.roomId ? rooms.get(appointment.roomId) ?? "" : "Sem sala",
        time: formatTime(appointment.startAt),
        status: appointment.status,
        budgetTitle: budget?.title ?? "Sem orçamento",
        procedureName,
        procedureValue: priced ? formatCents(priced.priceCents) : "",
        durationMin: Math.max(0, Math.round((appointment.endAt.getTime() - appointment.startAt.getTime()) / 60000)),
        waitMin: appointment.status === "chegou" ? Math.max(0, Math.round((Date.now() - appointment.startAt.getTime()) / 60000)) : 0,
        late: appointment.startAt.getTime() < Date.now() && ["agendado", "confirmado"].includes(appointment.status),
        phone: bundle.patients.find((patient) => patient.id === appointment.patientId)?.phone ?? "",
        surgeryReturn: Boolean(surgeryCase && appointment.type === "retorno" && surgeryCase.status === "realizada"),
        surgeryProcedure: surgeryCase?.procedureName ?? "",
        surgeryTag: appointment.surgeryCaseId ? "" : surgeryTag(appointment.patientId),
      };
    });

  const cards: SurgeryCard[] = bundle.surgeryCases
    .filter((row) => row.status !== "cancelado")
    .map((row) => {
      const surgery = row.surgeryAppointmentId ? appointmentById.get(row.surgeryAppointmentId) : undefined;
      const returns = bundle.appointments
        .filter((appointment) => appointment.surgeryCaseId === row.id && appointment.type === "retorno" && !["cancelado", "faltou"].includes(appointment.status))
        .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
      const nextReturn = returns.find((appointment) => appointment.status !== "concluido");
      const patient = bundle.patients.find((item) => item.id === row.patientId);
      return {
        id: row.id,
        patientId: row.patientId,
        patientName: patient?.fullName ?? "Paciente",
        phone: patient?.phone ?? "",
        status: row.status,
        procedureName: row.procedureName ?? "",
        professionalId: row.professionalId ?? "",
        professionalName: row.professionalId ? professionals.get(row.professionalId) ?? "" : "",
        since: formatDay(row.createdAt),
        surgeryAt: surgery && surgery.status !== "cancelado" ? formatDay(surgery.startAt) + " às " + formatTime(surgery.startAt) : "",
        surgeryLocal: surgery && surgery.status !== "cancelado" ? toDateTimeLocal(surgery.startAt) : "",
        surgeryDurationMin: surgery ? Math.round((surgery.endAt.getTime() - surgery.startAt.getTime()) / 60000) : 180,
        surgeryIso: surgery ? surgery.startAt.toISOString() : "",
        performedOn: row.performedOn ? row.performedOn.split("-").reverse().join("/") : "",
        finishedOn: row.finishedOn ? row.finishedOn.split("-").reverse().join("/") : "",
        returnsDone: returns.filter((appointment) => appointment.status === "concluido").length,
        nextReturn: nextReturn ? `${formatDay(nextReturn.startAt)} às ${formatTime(nextReturn.startAt)}` : "",
        nextReturnToday: nextReturn ? clinicParts(nextReturn.startAt).isoDate === today : false,
      };
    });

  return (
    <div>
      <PageHeader icon="account_tree" title="Fluxo na Clínica" description="O dia da clínica e a jornada de cada paciente operado, do interesse ao último retorno.">
        <ScreenTools help="Fluxo do dia: o paciente vai de Aguardando para Em espera e Em atendimento, e ao concluir você escolhe se ele tem interesse em cirurgia. Cirurgias: interesse, cirurgia marcada, pós-operatório e concluídos." />
      </PageHeader>
      <div className="flow-tabs" role="tablist">
        <Link prefetch={false} href="/fluxo" role="tab" aria-selected={aba === "dia"} className={aba === "dia" ? "is-on" : ""}>
          <span className="ms">today</span> Fluxo do dia
        </Link>
        <Link prefetch={false} href="/fluxo?aba=cirurgias" role="tab" aria-selected={aba === "cirurgias"} className={aba === "cirurgias" ? "is-on" : ""}>
          <span className="ms">medical_services</span> Cirurgias
          <span className="count-seal">{cards.filter((card) => ["interesse", "marcada", "realizada"].includes(card.status)).length}</span>
        </Link>
      </div>
      {aba === "cirurgias" ? (
        <SurgeryBoard
          cards={cards}
          patients={bundle.patients.map((patient) => ({ id: patient.id, name: patient.fullName }))}
          professionals={bundle.professionals.map((person) => ({ id: person.id, name: person.name }))}
          procedures={bundle.catalog.filter((item) => item.active).map((item) => item.name)}
        />
      ) : rows.length === 0 ? (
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
