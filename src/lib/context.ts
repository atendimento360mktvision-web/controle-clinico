import { cache } from "react";
import { headers, cookies } from "next/headers";
import { and, eq, inArray } from "drizzle-orm";
import { auth } from "./auth";
import { db, schema } from "@/db";
import type { Role } from "./constants";

export const getContext = cache(async function getContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const memberships = await db
    .select()
    .from(schema.clinicMembers)
    .where(and(eq(schema.clinicMembers.userId, session.user.id), eq(schema.clinicMembers.active, true)));

  const clinics = memberships.length
    ? await db
        .select()
        .from(schema.clinics)
        .where(inArray(schema.clinics.id, memberships.map((membership) => membership.clinicId)))
    : [];
  clinics.sort((a, b) => a.id.localeCompare(b.id));

  const selected = (await cookies()).get("cc_clinic")?.value;
  const clinic = clinics.find((item) => item.id === selected) ?? clinics[0] ?? null;
  const membership = clinic
    ? memberships.find((item) => item.clinicId === clinic.id) ?? null
    : null;
  const professionalRows = clinic
    ? await db
        .select()
        .from(schema.professionals)
        .where(and(eq(schema.professionals.userId, session.user.id), eq(schema.professionals.clinicId, clinic.id)))
        .limit(1)
    : [];

  return {
    user: session.user,
    memberships,
    clinics,
    clinic,
    role: (membership?.role as Role | undefined) ?? null,
    professional: professionalRows[0] ?? null,
  };
});

export type AppContext = NonNullable<Awaited<ReturnType<typeof getContext>>>;
