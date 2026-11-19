import { PatientChartDialog } from "@/components/patient-chart-dialog";
import { PatientDirectory } from "@/components/patient-directory";

export default async function PatientChartPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string; sec?: string; novo?: string }>;
}) {
  const { id } = await params;
  const { aba, sec, novo } = await searchParams;
  return (
    <>
      <PatientDirectory searchParams={Promise.resolve({})} />
      <PatientChartDialog id={id} aba={aba} sec={sec} novo={novo} />
    </>
  );
}
