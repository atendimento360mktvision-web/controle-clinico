import { PatientChartDialog } from "@/components/patient-chart-dialog";

export default async function InterceptedChart({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string }>;
}) {
  const { id } = await params;
  if (id === "novo") return null;
  const { aba } = await searchParams;
  return <PatientChartDialog id={id} aba={aba} />;
}
