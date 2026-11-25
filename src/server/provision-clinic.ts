import { db, schema } from "@/db";

export async function provisionClinic(userId: string, clinicName: string) {
  const now = new Date();
  const organizationId = crypto.randomUUID();
  const clinicId = crypto.randomUUID();
  await db.insert(schema.organizations).values({ id: organizationId, name: clinicName, createdAt: now });
  await db.insert(schema.clinics).values({
    id: clinicId,
    organizationId,
    name: clinicName,
    city: "Não informada",
    phone: "Não informado",
    specialties: ["clinica_geral"],
    odontogramEnabled: false,
    createdAt: now,
  });
  await db.insert(schema.clinicMembers).values({
    id: crypto.randomUUID(),
    clinicId,
    userId,
    role: "administrador",
    active: true,
  });
  return clinicId;
}
