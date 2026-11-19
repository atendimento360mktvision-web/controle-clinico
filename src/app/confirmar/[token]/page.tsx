import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { formatDateTime } from "@/lib/format";
import { ConfirmButton } from "./confirm-button";

export default async function ConfirmAppointmentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [row] = await db.select().from(schema.appointmentConfirmations).where(eq(schema.appointmentConfirmations.token, token)).limit(1);
  if (!row) notFound();
  const [appointment] = await db.select().from(schema.appointments).where(eq(schema.appointments.id, row.appointmentId)).limit(1);
  if (!appointment) notFound();
  const [patient] = await db.select({ name: schema.patients.fullName }).from(schema.patients).where(eq(schema.patients.id, appointment.patientId)).limit(1);
  const [professional] = await db.select({ name: schema.professionals.name }).from(schema.professionals).where(eq(schema.professionals.id, appointment.professionalId)).limit(1);
  const first = (patient?.name ?? "Paciente").split(" ")[0];
  const closed = ["cancelado", "faltou", "concluido"].includes(appointment.status);
  return (
    <main className="public-schedule">
      <h1>Confirmação de consulta</h1>
      <p>{first}, sua consulta está marcada para {formatDateTime(appointment.startAt)}.</p>
      <p>Profissional: {professional?.name ?? "Equipe"}.</p>
      {appointment.status === "confirmado" ? <p>Consulta confirmada.</p> : null}
      {closed && appointment.status !== "confirmado" ? <p>Este horário não está mais disponível.</p> : null}
      {!closed && appointment.status !== "confirmado" ? <ConfirmButton token={token} /> : null}
    </main>
  );
}
