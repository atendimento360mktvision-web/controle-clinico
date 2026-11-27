"use server";

import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { DOCUMENT_LABEL, isDocumentKind } from "@/lib/documents";
import { writeAudit } from "../audit";
import { guard, patientInClinic, refresh, type ActionResult } from "../guard";

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function saveDocumentTemplate(formData: FormData): Promise<ActionResult> {
  const access = await guard("clinico");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const kind = str(formData, "kind");
  if (!isDocumentKind(kind)) return { ok: false, error: "Tipo de documento inválido." };
  const name = str(formData, "name");
  const body = String(formData.get("body") ?? "").trim();
  if (name.length < 3) return { ok: false, error: "Dê um nome ao modelo." };
  if (body.length < 10) return { ok: false, error: "Escreva o texto do modelo." };
  const id = str(formData, "id");
  const now = new Date();
  if (id) {
    const updated = await db
      .update(schema.documentTemplates)
      .set({ name, body, updatedAt: now })
      .where(and(eq(schema.documentTemplates.id, id), eq(schema.documentTemplates.clinicId, access.ctx.clinic.id)))
      .returning({ id: schema.documentTemplates.id });
    if (!updated.length) return { ok: false, error: "Modelo não encontrado." };
  } else {
    await db.insert(schema.documentTemplates).values({ id: crypto.randomUUID(), clinicId: access.ctx.clinic.id, kind, name, body });
  }
  refresh();
  return { ok: true, message: "Modelo salvo." };
}

export async function issueDocument(formData: FormData): Promise<ActionResult> {
  const access = await guard("clinico");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const clinic = access.ctx.clinic;
  const patient = await patientInClinic(clinic.id, str(formData, "patientId"));
  if (!patient) return { ok: false, error: "Paciente não encontrado nesta clínica." };
  const kind = str(formData, "kind");
  if (!isDocumentKind(kind)) return { ok: false, error: "Tipo de documento inválido." };
  const body = String(formData.get("body") ?? "").trim();
  if (body.length < 10) return { ok: false, error: "O documento está vazio." };
  const professionalId = str(formData, "professionalId");
  const [professional] = professionalId
    ? await db.select().from(schema.professionals).where(and(eq(schema.professionals.id, professionalId), eq(schema.professionals.clinicId, clinic.id))).limit(1)
    : [];
  const id = crypto.randomUUID();
  await db.insert(schema.patientDocuments).values({
    id,
    clinicId: clinic.id,
    patientId: patient.id,
    professionalId: professional?.id ?? null,
    kind,
    title: str(formData, "title") || DOCUMENT_LABEL[kind],
    body,
    authorName: access.ctx.user.name,
  });
  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "documento.emitir",
    entity: "documento",
    entityId: id,
    summary: `Documento emitido (${DOCUMENT_LABEL[kind]}) para ${patient.fullName}.`,
  });
  refresh();
  return { ok: true, id, message: "Documento emitido." };
}
