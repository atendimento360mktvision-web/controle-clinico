import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { patientInClinic } from "@/server/guard";
import { writeAudit } from "@/server/audit";

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ALLOWED = /^(image\/(png|jpe?g|webp|gif|heic)|application\/pdf)$/;

export async function POST(request: Request) {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role || !can(ctx.role, "clinico")) {
    return NextResponse.json({ ok: false, error: "Sem acesso aos arquivos clínicos." }, { status: 403 });
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const patient = await patientInClinic(ctx.clinic.id, String(form?.get("patientId") ?? ""));
  if (!patient) return NextResponse.json({ ok: false, error: "Paciente não encontrado nesta clínica." }, { status: 404 });
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ ok: false, error: "Escolha um arquivo." }, { status: 400 });
  if (file.size > MAX_FILE_BYTES) return NextResponse.json({ ok: false, error: "Arquivo maior que 2 MB." }, { status: 413 });
  if (!ALLOWED.test(file.type)) return NextResponse.json({ ok: false, error: "Envie foto (JPG, PNG, WEBP) ou PDF." }, { status: 415 });
  const id = crypto.randomUUID();
  await db.insert(schema.patientFiles).values({
    id,
    clinicId: ctx.clinic.id,
    patientId: patient.id,
    name: file.name.slice(0, 160) || "arquivo",
    mime: file.type,
    sizeBytes: file.size,
    data: Buffer.from(await file.arrayBuffer()),
    authorName: ctx.user.name,
  });
  await writeAudit({
    organizationId: ctx.clinic.organizationId,
    clinicId: ctx.clinic.id,
    userId: ctx.user.id,
    action: "arquivo.enviar",
    entity: "arquivo",
    entityId: id,
    summary: `Arquivo ${file.name} anexado ao prontuário de ${patient.fullName}.`,
  });
  return NextResponse.json({ ok: true, id });
}
