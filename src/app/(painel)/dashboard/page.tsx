import { DashboardScreen } from "@/components/dashboard-screen";
import { loadDashboard } from "@/server/dashboard-data";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ prof?: string }> }) {
  const params = await searchParams;
  const data = await loadDashboard(params.prof ?? "");
  if (!data) return null;
  return <DashboardScreen data={data} />;
}
