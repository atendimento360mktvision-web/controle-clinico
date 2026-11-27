import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { can } from "@/lib/permissions";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role || !can(ctx.role, "clinico")) return new Response("Sem acesso.", { status: 403 });
  const { id } = await params;
  const [file] = await db
    .select()
    .from(schema.patientFiles)
    .where(and(eq(schema.patientFiles.id, id), eq(schema.patientFiles.clinicId, ctx.clinic.id)))
    .limit(1);
  if (!file) return new Response("Arquivo não encontrado.", { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mime,
      "Content-Disposition": `inline; filename="${encodeURIComponent(file.name)}"`,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
