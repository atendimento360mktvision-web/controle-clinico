import { PatientDirectory } from "@/components/patient-directory";

export default function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; origem?: string; filtro?: string; letra?: string }>;
}) {
  return <PatientDirectory searchParams={searchParams} />;
}
