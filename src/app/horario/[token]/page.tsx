import { and, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { addDaysISO, clinicInstant, todayISO } from "@/lib/format";

function clock(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function weekday(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export default async function PublicSchedulePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [link] = await db.select().from(schema.publicScheduleLinks).where(eq(schema.publicScheduleLinks.token, token)).limit(1);
  if (!link) notFound();
  const [clinic] = await db.select().from(schema.clinics).where(eq(schema.clinics.id, link.clinicId)).limit(1);
  if (!clinic) notFound();
  const professionals = await db
    .select({ id: schema.professionals.id, name: schema.professionals.name })
    .from(schema.professionals)
    .where(and(eq(schema.professionals.clinicId, clinic.id), eq(schema.professionals.active, true)));
  const ids = professionals.map((person) => person.id);
  const allHours = ids.length
    ? await db.select().from(schema.professionalHours).where(inArray(schema.professionalHours.professionalId, ids))
    : [];
  const appointments = await db
    .select({
      professionalId: schema.appointments.professionalId,
      startAt: schema.appointments.startAt,
      endAt: schema.appointments.endAt,
      status: schema.appointments.status,
    })
    .from(schema.appointments)
    .where(eq(schema.appointments.clinicId, clinic.id));
  const blocks = await db
    .select({
      professionalId: schema.agendaBlocks.professionalId,
      startAt: schema.agendaBlocks.startAt,
      endAt: schema.agendaBlocks.endAt,
    })
    .from(schema.agendaBlocks)
    .where(eq(schema.agendaBlocks.clinicId, clinic.id));
  const today = todayISO();
  const days = Array.from({ length: 10 }, (_, index) => addDaysISO(today, index)).filter((iso) => {
    const dow = weekday(iso);
    return dow !== 0 && dow !== 6;
  }).slice(0, 5);
  const busy = [
    ...appointments.filter((item) => !["cancelado", "faltou"].includes(item.status)),
    ...blocks,
  ];
  return (
    <main className="public-schedule">
      <h1>Horários livres</h1>
      <p>{clinic.name}. Esta página só mostra horários vagos. Não há nomes de pacientes.</p>
      {days.map((iso) => (
        <section key={iso}>
          <h2>{iso.split("-").reverse().join("/")}</h2>
          {professionals.map((person, index) => {
            const windows = allHours.filter((hour) => hour.professionalId === person.id && hour.weekday === weekday(iso));
            const slots: string[] = [];
            for (const window of windows) {
              for (let minute = window.startMin; minute + 30 <= window.endMin; minute += 30) {
                const start = clinicInstant(iso, Math.floor(minute / 60), minute % 60);
                const end = new Date(start.getTime() + 30 * 60 * 1000);
                if (start.getTime() <= Date.now()) continue;
                const taken = busy.some(
                  (item) => item.professionalId === person.id && start < item.endAt && end > item.startAt,
                );
                if (!taken) slots.push(clock(minute));
              }
            }
            return (
              <article key={`p${index + 1}`}>
                <h3>{person.name}</h3>
                {slots.length === 0 ? <p>Nenhum horário livre neste dia.</p> : <ul>{slots.map((slot) => <li key={slot}>{slot}</li>)}</ul>}
              </article>
            );
          })}
        </section>
      ))}
    </main>
  );
}
