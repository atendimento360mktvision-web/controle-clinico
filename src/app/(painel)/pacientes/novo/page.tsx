import { PatientDirectory } from "@/components/patient-directory";
import { NewPatientWizard } from "@/components/new-patient-wizard";

export default function NewPatientPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  return (
    <>
      <PatientDirectory searchParams={searchParams} />
      <div className="chart-dim" />
      <div className="cadastro-pop">
        <NewPatientWizard />
      </div>
    </>
  );
}
