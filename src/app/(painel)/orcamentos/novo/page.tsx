import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { BudgetDraft } from "@/components/budget-draft";
import BudgetsPage from "../page";

export default async function NewBudgetPage() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  return (
    <>
    <BudgetsPage searchParams={Promise.resolve({})} />
    <BudgetDraft
      patients={bundle.patients.map((patient) => ({ id: patient.id, label: patient.fullName }))}
      professionals={bundle.professionals.map((person) => ({ id: person.id, label: person.name }))}
      catalog={bundle.catalog.map((item) => ({ id: item.id, label: item.name }))}
      specialties={ctx.clinic.specialties}
      defaultSpecialty={ctx.clinic.specialties[0] ?? ""}
    />
    </>
  );
}
