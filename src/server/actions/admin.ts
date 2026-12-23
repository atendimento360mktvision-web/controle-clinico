"use server";

import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db, schema } from "@/db";
import { ROLES, type Role } from "@/lib/constants";
import { isGenericProcedureName } from "@/lib/rules";
import { parseMoneyToCents, todayISO } from "@/lib/format";
import { runDailyMaintenance } from "../daily";
import { writeAudit } from "../audit";
import { guard, refresh, type ActionResult } from "../guard";
import { getContext } from "@/lib/context";

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

async function userOutsideOrganization(userId: string, organizationId: string) {
  const rows = await db
    .select({ organizationId: schema.clinics.organizationId })
    .from(schema.clinicMembers)
    .innerJoin(schema.clinics, eq(schema.clinics.id, schema.clinicMembers.clinicId))
    .where(eq(schema.clinicMembers.userId, userId));
  return rows.length === 0 || rows.some((row) => row.organizationId !== organizationId);
}

export async function setActiveClinic(formData: FormData) {
  const ctx = await getContext();
  const clinicId = str(formData, "clinicId");
  if (!ctx?.memberships.some((membership) => membership.clinicId === clinicId)) return;
  (await cookies()).set("cc_clinic", clinicId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
  });
  refresh();
}

export async function updateClinic(formData: FormData): Promise<ActionResult> {
  const access = await guard("admin");
  if (!access.ctx?.clinic) {
    const gestor = await guard("catalogo");
    if (!gestor.ctx?.clinic || gestor.ctx.role === "financeiro") {
      return { ok: false, error: "Somente a administração altera a clínica." };
    }
  }
  const ctx = (await guard("catalogo")).ctx ?? (await guard("admin")).ctx;
  if (!ctx?.clinic || (ctx.role !== "administrador" && ctx.role !== "gestor")) {
    return { ok: false, error: "Somente a administração altera a clínica." };
  }
  const specialties = formData.getAll("specialties").map(String);
  const logoFile = formData.get("logo") as File | null;
  let logo: string | undefined = undefined;
  if (logoFile && logoFile.size > 0) {
    if (logoFile.size > 512 * 1024) return { ok: false, error: "Logo muito grande. Máximo 512 KB." };
    const buf = await logoFile.arrayBuffer();
    logo = `data:${logoFile.type};base64,${Buffer.from(buf).toString("base64")}`;
  }
  const removeLogo = formData.get("removeLogo") === "on";
  await db
    .update(schema.clinics)
    .set({
      name: str(formData, "name") || ctx.clinic.name,
      city: str(formData, "city") || ctx.clinic.city,
      phone: str(formData, "phone") || ctx.clinic.phone,
      odontogramEnabled: formData.get("odontogramEnabled") === "on",
      specialties: specialties.length ? specialties : ctx.clinic.specialties,
      primaryColor: str(formData, "primaryColor") || ctx.clinic.primaryColor,
      ...(removeLogo ? { logo: null } : logo ? { logo } : {}),
    })
    .where(eq(schema.clinics.id, ctx.clinic.id));
  refresh();
  return { ok: true };
}

export async function saveRoom(formData: FormData): Promise<ActionResult> {
  const access = await guard("catalogo");
  if (!access.ctx?.clinic || (access.ctx.role !== "administrador" && access.ctx.role !== "gestor")) {
    return { ok: false, error: "Somente a administração cadastra consultórios." };
  }
  const name = str(formData, "name");
  if (name.length < 2) return { ok: false, error: "Informe o nome do consultório." };
  const id = crypto.randomUUID();
  await db.insert(schema.rooms).values({ id, clinicId: access.ctx.clinic.id, name, active: true });
  refresh();
  return { ok: true, id };
}

export async function saveCatalog(formData: FormData): Promise<ActionResult> {
  const access = await guard("catalogo");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const name = str(formData, "name");
  if (isGenericProcedureName(name)) {
    return { ok: false, error: "Não cadastre procedimento com nome genérico." };
  }
  // Preço em branco vale como "a definir": cirurgias costumam ter o valor fechado no orçamento.
  const priceText = str(formData, "priceReais");
  const price = priceText ? parseMoneyToCents(priceText) : 0;
  if (priceText && !price) return { ok: false, error: "Preço inválido." };
  const id = crypto.randomUUID();
  await db.insert(schema.catalogItems).values({
    id,
    clinicId: access.ctx.clinic.id,
    name,
    specialty: str(formData, "specialty") || "outra",
    requiresRegion: formData.get("requiresRegion") === "on",
    priceCents: price ?? 0,
    durationMin: Number(str(formData, "durationMin") || 30),
    active: true,
  });
  refresh();
  return { ok: true, id };
}

export async function saveMember(formData: FormData): Promise<ActionResult> {
  const access = await guard("admin");
  if (!access.ctx?.clinic || access.ctx.role !== "administrador") {
    return { ok: false, error: "Somente o administrador cria acessos." };
  }
  const clinic = access.ctx.clinic;
  const name = str(formData, "name");
  const email = str(formData, "email").toLowerCase();
  const password = str(formData, "password");
  const role = str(formData, "role") as Role;
  if (name.length < 5 || !email.includes("@") || password.length < 8) {
    return { ok: false, error: "Informe nome, e-mail e uma senha com pelo menos 8 caracteres." };
  }
  if (!ROLES.includes(role)) return { ok: false, error: "Perfil inválido." };
  const [existing] = await db.select().from(schema.user).where(eq(schema.user.email, email)).limit(1);
  if (existing && (await userOutsideOrganization(existing.id, clinic.organizationId))) {
    return { ok: false, error: "Este e-mail já tem conta em outra clínica. Peça para a pessoa usar outro e-mail." };
  }
  const userId = existing?.id ?? crypto.randomUUID();
  if (!existing) {
    const now = new Date();
    await db.insert(schema.user).values({
      id: userId,
      name,
      email,
      emailVerified: true,
      mustChangePassword: formData.get("force") === "on",
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.account).values({
      id: crypto.randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: await hashPassword(password),
      createdAt: now,
      updatedAt: now,
    });
  }
  const [member] = await db
    .select()
    .from(schema.clinicMembers)
    .where(and(eq(schema.clinicMembers.userId, userId), eq(schema.clinicMembers.clinicId, clinic.id)))
    .limit(1);
  if (!member) {
    await db.insert(schema.clinicMembers).values({
      id: crypto.randomUUID(),
      clinicId: clinic.id,
      userId,
      role,
      active: true,
    });
  } else {
    await db.update(schema.clinicMembers).set({ role, active: true }).where(eq(schema.clinicMembers.id, member.id));
  }
  if (role === "profissional") {
    const specialty = str(formData, "specialty") || "outra";
    const professionalId = crypto.randomUUID();
    await db.insert(schema.professionals).values({
      id: professionalId,
      clinicId: clinic.id,
      userId,
      name,
      specialty,
      council: str(formData, "council") || null,
      color: "#2267B8",
      active: true,
    });
    await db.insert(schema.professionalHours).values(
      [1, 2, 3, 4, 5].map((weekday) => ({
        id: crypto.randomUUID(),
        professionalId,
        weekday,
        startMin: 8 * 60,
        endMin: 12 * 60,
      })),
    );
  }
  await writeAudit({
    organizationId: clinic.organizationId,
    clinicId: clinic.id,
    userId: access.ctx.user.id,
    action: "equipe.acesso",
    entity: "usuario",
    entityId: userId,
    summary: `Acesso de ${name} definido como ${role}.`,
  });
  refresh();
  return { ok: true, id: userId, message: "Acesso gravado. A senha fica só com quem você informou." };
}

export async function adjustStock(formData: FormData): Promise<ActionResult> {
  const access = await guard("estoque");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const id = str(formData, "itemId");
  const delta = Number(str(formData, "delta"));
  const reason = str(formData, "reason");
  if (!Number.isFinite(delta) || delta === 0 || reason.length < 3) {
    return { ok: false, error: "Informe a quantidade e o motivo." };
  }
  const [item] = await db
    .select()
    .from(schema.stockItems)
    .where(and(eq(schema.stockItems.id, id), eq(schema.stockItems.clinicId, access.ctx.clinic.id)))
    .limit(1);
  if (!item) return { ok: false, error: "Item não encontrado." };
  const quantity = item.quantity + delta;
  if (quantity < 0) return { ok: false, error: "A saída é maior do que o saldo." };
  await db.update(schema.stockItems).set({ quantity }).where(eq(schema.stockItems.id, id));
  await db.insert(schema.stockMoves).values({
    id: crypto.randomUUID(),
    itemId: id,
    delta,
    reason,
    userId: access.ctx.user.id,
  });
  refresh();
  return { ok: true };
}

export async function createStockItem(formData: FormData): Promise<ActionResult> {
  const access = await guard("estoque");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const name = str(formData, "name");
  if (name.length < 3) return { ok: false, error: "Informe o produto." };
  const id = crypto.randomUUID();
  await db.insert(schema.stockItems).values({
    id,
    clinicId: access.ctx.clinic.id,
    name,
    unit: str(formData, "unit") || "un",
    quantity: Number(str(formData, "quantity") || 0),
    minQuantity: Number(str(formData, "minQuantity") || 0),
  });
  refresh();
  return { ok: true, id };
}

export async function receivePayment(formData: FormData): Promise<ActionResult> {
  const access = await guard("financeiro");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const id = str(formData, "paymentId");
  const [payment] = await db
    .select()
    .from(schema.payments)
    .where(and(eq(schema.payments.id, id), eq(schema.payments.clinicId, access.ctx.clinic.id)))
    .limit(1);
  if (!payment) return { ok: false, error: "Título não encontrado." };
  if (payment.status === "recebido") return { ok: false, error: "Este título já foi recebido." };
  const accountId = str(formData, "accountId");
  const [account] = accountId
    ? await db
        .select()
        .from(schema.bankAccounts)
        .where(and(eq(schema.bankAccounts.id, accountId), eq(schema.bankAccounts.clinicId, access.ctx.clinic.id)))
        .limit(1)
    : [];
  const updated = await db
    .update(schema.payments)
    .set({ status: "recebido", paidAt: new Date(), method: str(formData, "method") || payment.method, bankAccountId: account?.id ?? null })
    .where(and(eq(schema.payments.id, id), eq(schema.payments.status, payment.status)))
    .returning({ id: schema.payments.id });
  if (!updated.length) return { ok: false, error: "Este título já foi recebido." };
  if (account) {
    await db.insert(schema.bankMoves).values({
      id: crypto.randomUUID(),
      clinicId: access.ctx.clinic.id,
      accountId: account.id,
      kind: "entrada",
      amountCents: payment.amountCents,
      occurredOn: todayISO(),
      description: `Recebimento: ${payment.notes ?? "título"}`,
      paymentId: payment.id,
    });
  }
  await writeAudit({
    organizationId: access.ctx.clinic.organizationId,
    clinicId: access.ctx.clinic.id,
    userId: access.ctx.user.id,
    action: "financeiro.receber",
    entity: "pagamento",
    entityId: id,
    summary: "Recebimento registrado.",
  });
  refresh();
  return { ok: true, id };
}

function canManage(role: string | null | undefined) {
  return role === "administrador" || role === "gestor";
}

export async function saveProfessional(formData: FormData): Promise<ActionResult> {
  const access = await guard("catalogo");
  if (!access.ctx?.clinic || !canManage(access.ctx.role)) return { ok: false, error: "Somente a administração cadastra profissionais." };
  const name = str(formData, "name");
  if (name.length < 5) return { ok: false, error: "Informe o nome do profissional." };
  const id = str(formData, "id") || crypto.randomUUID();
  const values = {
    name,
    specialty: str(formData, "specialty") || "outra",
    council: str(formData, "council") || null,
    color: str(formData, "color") || "#2267B8",
    commissionPercent: Math.min(100, Math.max(0, Number(str(formData, "commission") || 0))),
    commissionBasis: str(formData, "commissionBasis") === "produzido" ? "produzido" : "recebido",
    active: formData.get("active") === "on",
    userId: str(formData, "userId") || null,
  };
  const [current] = await db.select().from(schema.professionals).where(and(eq(schema.professionals.id, id), eq(schema.professionals.clinicId, access.ctx.clinic.id))).limit(1);
  if (current) await db.update(schema.professionals).set(values).where(eq(schema.professionals.id, id));
  else await db.insert(schema.professionals).values({ id, clinicId: access.ctx.clinic.id, ...values });
  await db.delete(schema.professionalHours).where(eq(schema.professionalHours.professionalId, id));
  const rows = [1, 2, 3, 4, 5, 6, 0].flatMap((weekday) => {
    if (formData.get(`day-${weekday}`) !== "on") return [];
    const start = Number(str(formData, `start-${weekday}`) || 8) * 60;
    const end = Number(str(formData, `end-${weekday}`) || 18) * 60;
    const breakStart = Number(str(formData, `breakStart-${weekday}`) || 0) * 60;
    const breakEnd = Number(str(formData, `breakEnd-${weekday}`) || 0) * 60;
    const windows = breakEnd > breakStart && breakStart > start && breakEnd < end
      ? [[start, breakStart], [breakEnd, end]]
      : [[start, end]];
    return windows.filter(([from, to]) => to > from).map(([from, to], index) => ({
      id: `ph_${id}_${weekday}_${index}`,
      professionalId: id,
      weekday,
      startMin: from,
      endMin: to,
    }));
  });
  if (rows.length) await db.insert(schema.professionalHours).values(rows);
  refresh();
  return { ok: true, id };
}

export async function saveRoomRecord(formData: FormData): Promise<ActionResult> {
  const access = await guard("catalogo");
  if (!access.ctx?.clinic || !canManage(access.ctx.role)) return { ok: false, error: "Somente a administração cadastra consultórios." };
  const name = str(formData, "name");
  if (name.length < 2) return { ok: false, error: "Informe o nome da sala." };
  const id = str(formData, "id") || crypto.randomUUID();
  const values = {
    name,
    color: str(formData, "color") || "#2267B8",
    equipment: str(formData, "equipment"),
    active: formData.get("active") === "on",
  };
  const [current] = await db.select().from(schema.rooms).where(and(eq(schema.rooms.id, id), eq(schema.rooms.clinicId, access.ctx.clinic.id))).limit(1);
  if (current) await db.update(schema.rooms).set(values).where(eq(schema.rooms.id, id));
  else await db.insert(schema.rooms).values({ id, clinicId: access.ctx.clinic.id, ...values });
  refresh();
  return { ok: true, id };
}

export async function saveCatalogRecord(formData: FormData): Promise<ActionResult> {
  const access = await guard("catalogo");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const name = str(formData, "name");
  if (isGenericProcedureName(name)) return { ok: false, error: "Não cadastre procedimento com nome genérico." };
  // Preço em branco vale como "a definir": cirurgias costumam ter o valor fechado no orçamento.
  const priceText = str(formData, "priceReais");
  const price = priceText ? parseMoneyToCents(priceText) : 0;
  if (priceText && !price) return { ok: false, error: "Preço inválido." };
  const id = str(formData, "id") || crypto.randomUUID();
  const values = {
    name,
    specialty: str(formData, "specialty") || "outra",
    requiresRegion: formData.get("requiresRegion") === "on",
    priceCents: price ?? 0,
    durationMin: Number(str(formData, "durationMin") || 30),
    active: formData.get("active") === "on",
  };
  const [current] = await db.select().from(schema.catalogItems).where(and(eq(schema.catalogItems.id, id), eq(schema.catalogItems.clinicId, access.ctx.clinic.id))).limit(1);
  if (current) await db.update(schema.catalogItems).set(values).where(eq(schema.catalogItems.id, id));
  else await db.insert(schema.catalogItems).values({ id, clinicId: access.ctx.clinic.id, ...values });
  refresh();
  return { ok: true, id };
}

export async function saveListItem(formData: FormData): Promise<ActionResult> {
  const access = await guard("catalogo");
  if (!access.ctx?.clinic || !canManage(access.ctx.role)) return { ok: false, error: "Somente a administração altera estas tabelas." };
  const kind = str(formData, "kind");
  const name = str(formData, "name");
  if (!["tipo", "convenio", "pagamento", "fornecedor", "origem", "tag", "feriado"].includes(kind)) return { ok: false, error: "Tipo de cadastro inválido." };
  if (name.length < 2) return { ok: false, error: "Informe o nome." };
  const id = str(formData, "id") || crypto.randomUUID();
  const values = { kind, name, detail: str(formData, "detail"), color: str(formData, "color") || null, active: formData.get("active") === "on" };
  const [current] = await db.select().from(schema.clinicLists).where(and(eq(schema.clinicLists.id, id), eq(schema.clinicLists.clinicId, access.ctx.clinic.id))).limit(1);
  if (current) await db.update(schema.clinicLists).set(values).where(eq(schema.clinicLists.id, id));
  else await db.insert(schema.clinicLists).values({ id, clinicId: access.ctx.clinic.id, ...values, createdAt: new Date() });
  refresh();
  return { ok: true, id };
}

export async function updateMember(formData: FormData): Promise<ActionResult> {
  const access = await guard("admin");
  if (!access.ctx?.clinic || access.ctx.role !== "administrador") return { ok: false, error: "Somente o administrador altera acessos." };
  const id = str(formData, "id");
  const role = str(formData, "role") as Role;
  if (!ROLES.includes(role)) return { ok: false, error: "Perfil inválido." };
  await db.update(schema.clinicMembers).set({ role, active: formData.get("active") === "on" }).where(and(eq(schema.clinicMembers.id, id), eq(schema.clinicMembers.clinicId, access.ctx.clinic.id)));
  const professionalId = str(formData, "professionalId");
  if (professionalId) {
    await db.update(schema.professionals).set({ userId: str(formData, "userId") || null }).where(and(eq(schema.professionals.id, professionalId), eq(schema.professionals.clinicId, access.ctx.clinic.id)));
  }
  refresh();
  return { ok: true, id };
}

export async function saveUnit(formData: FormData): Promise<ActionResult> {
  const access = await guard("admin");
  if (!access.ctx?.clinic || access.ctx.role !== "administrador") return { ok: false, error: "Somente o administrador abre uma unidade." };
  const name = str(formData, "name");
  if (name.length < 3) return { ok: false, error: "Informe o nome da unidade." };
  const id = crypto.randomUUID();
  await db.insert(schema.clinics).values({
    id,
    organizationId: access.ctx.clinic.organizationId,
    name,
    city: str(formData, "city") || access.ctx.clinic.city,
    phone: str(formData, "phone") || access.ctx.clinic.phone,
    specialties: access.ctx.clinic.specialties,
    odontogramEnabled: false,
    createdAt: new Date(),
  });
  await db.insert(schema.clinicMembers).values({
    id: crypto.randomUUID(),
    clinicId: id,
    userId: access.ctx.user.id,
    role: "administrador",
    active: true,
  });
  refresh();
  return { ok: true, id, message: "Unidade criada. Troque a unidade no menu para operar nela." };
}

export async function setMemberPassword(formData: FormData): Promise<ActionResult> {
  const access = await guard("admin");
  if (!access.ctx?.clinic || access.ctx.role !== "administrador") {
    return { ok: false, error: "Somente o administrador define senhas." };
  }
  const userId = str(formData, "userId");
  const password = str(formData, "password");
  if (password.length < 8) return { ok: false, error: "A nova senha precisa ter pelo menos 8 caracteres." };
  const [member] = await db
    .select()
    .from(schema.clinicMembers)
    .where(and(eq(schema.clinicMembers.userId, userId), eq(schema.clinicMembers.clinicId, access.ctx.clinic.id)))
    .limit(1);
  if (!member) return { ok: false, error: "Este usuário não faz parte da clínica." };
  if (await userOutsideOrganization(userId, access.ctx.clinic.organizationId)) {
    return { ok: false, error: "Este usuário também usa outra clínica. A senha só pode ser trocada por ele em Meu perfil ou em Esqueci minha senha." };
  }
  const now = new Date();
  const hash = await hashPassword(password);
  const [credential] = await db
    .select()
    .from(schema.account)
    .where(and(eq(schema.account.userId, userId), eq(schema.account.providerId, "credential")))
    .limit(1);
  if (credential) {
    await db.update(schema.account).set({ password: hash, updatedAt: now }).where(eq(schema.account.id, credential.id));
  } else {
    await db.insert(schema.account).values({
      id: crypto.randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: hash,
      createdAt: now,
      updatedAt: now,
    });
  }
  const force = formData.get("force") === "on";
  await db.update(schema.user).set({ mustChangePassword: force, updatedAt: now }).where(eq(schema.user.id, userId));
  await db.delete(schema.session).where(eq(schema.session.userId, userId));
  await writeAudit({
    organizationId: access.ctx.clinic.organizationId,
    clinicId: access.ctx.clinic.id,
    userId: access.ctx.user.id,
    action: "equipe.senha",
    entity: "usuario",
    entityId: userId,
    summary: "Senha redefinida pelo administrador.",
  });
  refresh();
  return { ok: true, message: force ? "Senha definida. A pessoa troca no próximo acesso." : "Senha definida." };
}

export async function generateReminders(): Promise<ActionResult> {
  const access = await guard("lembretes");
  if (!access.ctx?.clinic) return { ok: false, error: access.error ?? "Sem permissão." };
  const result = await runDailyMaintenance(access.ctx.clinic.id);
  refresh();
  const skipped = result.skipped.length ? ` Sem telefone válido: ${result.skipped.join(", ")}.` : "";
  return {
    ok: true,
    message: `${result.remindersCreated} lembrete(s) simulado(s). ${result.returnsMarked} retorno(s) marcado(s) como vencido.${skipped} Nada foi enviado de verdade.`,
  };
}
