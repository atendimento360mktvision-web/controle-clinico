import { NewPatientWizard } from "@/components/new-patient-wizard";

export default function InterceptNewPatient() {
  return (
    <div className="cadastro-overlay">
      <NewPatientWizard />
    </div>
  );
}
