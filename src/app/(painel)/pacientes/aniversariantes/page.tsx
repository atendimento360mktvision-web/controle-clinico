import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { ageOn, todayISO } from "@/lib/format";
import { EmptyState, PageHeader, Panel } from "@/components/fields";

export default async function BirthdaysPage() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const today = todayISO();
  const month = today.slice(5, 7);
  const rows = bundle.patients
    .filter((patient) => patient.birthDate?.slice(5, 7) === month)
    .sort((a, b) => (a.birthDate ?? "").localeCompare(b.birthDate ?? ""));

  return (
    <div>
      <PageHeader title="Aniversariantes" description="Pacientes que fazem aniversário neste mês." />
      {rows.length === 0 ? (
        <EmptyState title="Nenhum aniversariante" body="Não há nascimentos cadastrados neste mês." />
      ) : (
        <Panel>
          <ul className="divide-y divide-[#EEF1F4]">
            {rows.map((patient) => (
              <li key={patient.id} className="flex items-center justify-between py-3 text-sm">
                <Link href={`/pacientes/${patient.id}`} className="font-medium text-[#0F4A9A]">{patient.fullName}</Link>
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
