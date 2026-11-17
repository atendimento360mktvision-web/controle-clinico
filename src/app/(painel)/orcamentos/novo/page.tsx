import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { SPECIALTY_LABEL, type Specialty } from "@/lib/constants";
import { createBudget } from "@/server/actions/clinical";
import { ActionForm } from "@/components/action-form";
import { Field, PageHeader, Panel, controlClass } from "@/components/fields";

export default async function NewBudgetPage() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  return (
    <div>
      <PageHeader title="Novo orçamento" description="Nome genérico e procedimento sem dente ou região são recusados." />
      <Panel>
        <ActionForm action={createBudget} submitLabel="Abrir orçamento" redirectTo="/orcamentos/{id}">
          <Field label="Paciente">
            <select name="patientId" className={controlClass} required>
              <option value="">Selecione</option>
              {bundle.patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.fullName}</option>)}
            </select>
          </Field>
          <Field label="Profissional">
            <select name="professionalId" className={controlClass}>
              {bundle.professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
          </Field>
          <Field label="Título"><input name="title" className={controlClass} placeholder="Planejamento de novembro" /></Field>
          <Field label="Procedimento do catálogo">
            <select name="catalogId" className={controlClass}>
              <option value="">Descrever manualmente</option>
              {bundle.catalog.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </Field>
          <Field label="Nome do procedimento"><input name="name" className={controlClass} placeholder="Restauração em resina composta" /></Field>
          <Field label="Especialidade">
            <select name="specialty" className={controlClass} defaultValue={ctx.clinic.specialties[0]}>
              {ctx.clinic.specialties.map((specialty) => (
                <option key={specialty} value={specialty}>{SPECIALTY_LABEL[specialty as Specialty] ?? specialty}</option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="requiresRegion" /> Exige dente ou região</label>
          <Field label="Dente FDI ou região"><input name="regionCode" className={controlClass} placeholder="16, maxila ou face" /></Field>
          <Field label="Valor, se diferente do catálogo"><input name="priceReais" className={controlClass} placeholder="280,00" /></Field>
          <Field label="Validade"><input type="date" name="validUntil" className={controlClass} /></Field>
        </ActionForm>
      </Panel>
    </div>
  );
}
