import { DashboardScreen } from "@/components/dashboard-screen";
import { loadDashboard } from "@/server/dashboard-data";

export default async function DashboardPage() {
  const data = await loadDashboard();
  if (!data) return null;
  return <DashboardScreen data={data} />;
}
