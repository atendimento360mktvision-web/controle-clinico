import Link from "next/link";
import { getContext } from "@/lib/context";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { ageOn, todayISO } from "@/lib/format";
import { EmptyState, PageHeader, Panel } from "@/components/fields";

export default async function BirthdaysPage() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const today = todayISO();
  const month = Number(today.slice(5, 7));
  // Só os campos da lista e só o mês corrente, direto no banco.
  const rows = await db
    .select({ id: schema.patients.id, fullName: schema.patients.fullName, birthDate: schema.patients.birthDate })
    .from(schema.patients)
    .where(and(eq(schema.patients.clinicId, ctx.clinic.id), sql`extract(month from ${schema.patients.birthDate}) = ${month}`))
    .orderBy(sql`extract(day from ${schema.patients.birthDate})`, schema.patients.fullName);

  return (
    <div>
      <PageHeader icon="cake" title="Aniversariantes" description="Pacientes que fazem aniversário neste mês." />
      {rows.length === 0 ? (
        <EmptyState title="Nenhum aniversariante" body="Não há nascimentos cadastrados neste mês." />
      ) : (
        <Panel>
          <ul className="divide-y divide-[#EEF1F4]">
            {rows.map((patient) => (
              <li key={patient.id} className="flex items-center justify-between py-3 text-sm">
                <Link prefetch={false} href={`/pacientes/${patient.id}`} className="font-medium text-[#0F4A9A]">{patient.fullName}</Link>
                <span className="text-[#5C6B78]">
                  {patient.birthDate?.split("-").reverse().join("/")} · {ageOn(patient.birthDate!, today)} anos
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
