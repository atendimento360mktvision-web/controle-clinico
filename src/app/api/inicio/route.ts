import { loadHomeView } from "@/server/home-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const view = await loadHomeView();
  if (!view) return Response.json(null, { status: 401 });
  return Response.json(view);
}
