import { PatientChartDialog } from "@/components/patient-chart-dialog";
import NewPatientPage from "../../novo/page";

export default async function InterceptedChart({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string; sec?: string }>;
}) {
  const { id } = await params;
  if (id === "novo") {
    return (
      <>
        <div className="chart-dim" />
        <div className="chart-float"><NewPatientPage /></div>
      </>
    );
  }
  const { aba, sec } = await searchParams;
  return <PatientChartDialog id={id} aba={aba} sec={sec} />;
}
