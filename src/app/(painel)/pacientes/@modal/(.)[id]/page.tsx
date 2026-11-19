import { PatientChartDialog } from "@/components/patient-chart-dialog";
import { NewPatientWizard } from "@/components/new-patient-wizard";

export default async function InterceptedChart({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string; sec?: string; novo?: string }>;
}) {
  const { id } = await params;
  if (id === "novo") {
    return (
      <>
        <div className="chart-dim" />
        <div className="cadastro-pop"><NewPatientWizard /></div>
      </>
    );
  }
  const { aba, sec, novo } = await searchParams;
  return <PatientChartDialog id={id} aba={aba} sec={sec} novo={novo} />;
}
