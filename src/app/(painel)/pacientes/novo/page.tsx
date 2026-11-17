import { ActionForm } from "@/components/action-form";
import { PageHeader, Panel } from "@/components/fields";
import { PatientFields } from "@/components/patient-fields";
import { savePatient } from "@/server/actions/clinical";

export default function NewPatientPage() {
  return (
    <div>
      <PageHeader title="Novo paciente" description="CPF, nascimento, telefone e origem são obrigatórios." />
      <Panel>
        <ActionForm action={savePatient} submitLabel="Cadastrar" redirectTo="/pacientes/{id}">
          <PatientFields />
        </ActionForm>
      </Panel>
    </div>
  );
}
