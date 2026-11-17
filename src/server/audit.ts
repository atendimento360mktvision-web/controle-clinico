import { db, schema } from "@/db";

export async function writeAudit(input: {
  organizationId?: string | null;
  clinicId?: string | null;
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  summary: string;
}) {
  await db.insert(schema.auditLogs).values({
    id: crypto.randomUUID(),
    organizationId: input.organizationId ?? null,
    clinicId: input.clinicId ?? null,
    userId: input.userId ?? null,
    action: input.action,
    entity: input.entity,
    entityId: input.entityId ?? null,
    summary: input.summary,
  });
}
