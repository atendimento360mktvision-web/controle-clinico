import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await getContext();
  if (!ctx?.clinic) return Response.json([]);
  const q = new URL(request.url).searchParams.get("q")?.trim().toLowerCase() ?? "";
  if (q.length < 2) return Response.json([]);
  const rows = await db.select().from(schema.patients).where(eq(schema.patients.clinicId, ctx.clinic.id));
  const hits = rows
    .filter((patient) => `${patient.fullName} ${patient.nickname ?? ""} ${patient.cpf ?? ""} ${patient.chartNumber ?? ""}`.toLowerCase().includes(q))
    .slice(0, 8)
    .map((patient) => ({ id: patient.id, fullName: patient.fullName, chartNumber: patient.chartNumber, nickname: patient.nickname, cpf: patient.cpf }));
  return Response.json(hits);
}
