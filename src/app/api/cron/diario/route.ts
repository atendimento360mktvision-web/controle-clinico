import { runDailyMaintenance } from "@/server/daily";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Não autorizado" }, { status: 401 });
  }
  const result = await runDailyMaintenance();
  return Response.json({ ok: true, ...result });
}
