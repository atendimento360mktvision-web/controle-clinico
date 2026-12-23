import {
  boolean,
  date,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  customType,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const organizations = pgTable("organizations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: timestamps.createdAt,
});

export const clinics = pgTable("clinics", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  city: text("city").notNull(),
  phone: text("phone").notNull(),
  specialties: text("specialties").array().notNull(),
  odontogramEnabled: boolean("odontogram_enabled").notNull().default(false),
  primaryColor: text("primary_color").notNull().default("#2267B8"),
  logo: text("logo"),
  onboardingDone: boolean("onboarding_done").notNull().default(false),
  createdAt: timestamps.createdAt,
});

export const rooms = pgTable("rooms", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  color: text("color").notNull().default("#2267B8"),
  equipment: text("equipment").notNull().default(""),
  active: boolean("active").notNull().default(true),
});

export const clinicMembers = pgTable(
  "clinic_members",
  {
    id: text("id").primaryKey(),
    clinicId: text("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    active: boolean("active").notNull().default(true),
  },
  (table) => [uniqueIndex("clinic_members_clinic_user").on(table.clinicId, table.userId)],
);

export const professionals = pgTable("professionals", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  userId: text("user_id").references(() => user.id),
  name: text("name").notNull(),
  specialty: text("specialty").notNull(),
  council: text("council"),
  color: text("color").notNull(),
  commissionPercent: integer("commission_percent").notNull().default(0),
  commissionBasis: text("commission_basis").notNull().default("recebido"),
  active: boolean("active").notNull().default(true),
});

export const professionalHours = pgTable("professional_hours", {
  id: text("id").primaryKey(),
  professionalId: text("professional_id")
    .notNull()
    .references(() => professionals.id, { onDelete: "cascade" }),
  weekday: integer("weekday").notNull(),
  startMin: integer("start_min").notNull(),
  endMin: integer("end_min").notNull(),
});

export const patients = pgTable("patients", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull(),
  cpf: text("cpf"),
  birthDate: date("birth_date"),
  phone: text("phone"),
  phone2: text("phone2"),
  phone2Alert: boolean("phone2_alert").notNull().default(true),
  phoneOwner: text("phone_owner").notNull().default("paciente"),
  email: text("email"),
  sex: text("sex"),
  origin: text("origin"),
  originDetail: text("origin_detail"),
  guardianName: text("guardian_name"),
  guardianPhone: text("guardian_phone"),
  city: text("city"),
  notes: text("notes"),
  nickname: text("nickname"),
  socialName: text("social_name"),
  chartNumber: text("chart_number"),
  tagNumber: text("tag_number"),
  active: boolean("active").notNull().default(true),
  preferredProfessionalId: text("preferred_professional_id"),
  campaign: text("campaign"),
  partnerCompany: text("partner_company"),
  nps: text("nps"),
  orthoMaintenance: boolean("ortho_maintenance").notNull().default(false),
  insurance: text("insurance"),
  lgpdConsent: boolean("lgpd_consent").notNull().default(false),
  createdAt: timestamps.createdAt,
  updatedAt: timestamps.updatedAt,
});

export const questionnaires = pgTable("questionnaires", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  answers: jsonb("answers").$type<Record<string, string>>().notNull(),
  authorUserId: text("author_user_id").references(() => user.id),
  createdAt: timestamps.createdAt,
});

export const clinicalNotes = pgTable("clinical_notes", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  authorName: text("author_name").notNull(),
  body: text("body").notNull(),
  createdAt: timestamps.createdAt,
});

export const catalogItems = pgTable("catalog_items", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  specialty: text("specialty").notNull(),
  requiresRegion: boolean("requires_region").notNull().default(false),
  priceCents: integer("price_cents").notNull(),
  durationMin: integer("duration_min").notNull().default(30),
  active: boolean("active").notNull().default(true),
});

export const budgets = pgTable("budgets", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  professionalId: text("professional_id").references(() => professionals.id),
  number: integer("number").notNull(),
  title: text("title").notNull(),
  status: text("status").notNull(),
  validUntil: date("valid_until"),
  notes: text("notes"),
  lastFollowUpAt: timestamp("last_follow_up_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamps.createdAt,
  updatedAt: timestamps.updatedAt,
});

export const budgetItems = pgTable("budget_items", {
  id: text("id").primaryKey(),
  budgetId: text("budget_id")
    .notNull()
    .references(() => budgets.id, { onDelete: "cascade" }),
  catalogId: text("catalog_id").references(() => catalogItems.id),
  name: text("name").notNull(),
  specialty: text("specialty").notNull(),
  requiresRegion: boolean("requires_region").notNull().default(false),
  regionCode: text("region_code"),
  priceCents: integer("price_cents").notNull(),
  status: text("status").notNull(),
});

export const deals = pgTable("deals", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  patientId: text("patient_id").references(() => patients.id, { onDelete: "set null" }),
  contactName: text("contact_name").notNull(),
  phone: text("phone"),
  stage: text("stage").notNull(),
  valueCents: integer("value_cents").notNull().default(0),
  ownerName: text("owner_name"),
  createdAt: timestamps.createdAt,
  updatedAt: timestamps.updatedAt,
});

export const staffReminders = pgTable("staff_reminders", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  authorName: text("author_name").notNull(),
  body: text("body").notNull(),
  createdAt: timestamps.createdAt,
});

export const internalMessages = pgTable("internal_messages", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  room: text("room").notNull(),
  authorName: text("author_name").notNull(),
  body: text("body").notNull(),
  createdAt: timestamps.createdAt,
});

export const budgetFollowups = pgTable("budget_followups", {
  id: text("id").primaryKey(),
  budgetId: text("budget_id")
    .notNull()
    .references(() => budgets.id, { onDelete: "cascade" }),
  note: text("note").notNull(),
  authorName: text("author_name").notNull(),
  createdAt: timestamps.createdAt,
});

export const contracts = pgTable("contracts", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  budgetId: text("budget_id")
    .notNull()
    .unique()
    .references(() => budgets.id, { onDelete: "cascade" }),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  number: integer("number").notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  totalCents: integer("total_cents").notNull(),
  signed: boolean("signed").notNull().default(false),
  status: text("status").notNull().default("vigente"),
  createdAt: timestamps.createdAt,
});

export const agendaBlocks = pgTable("agenda_blocks", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  professionalId: text("professional_id")
    .notNull()
    .references(() => professionals.id),
  roomId: text("room_id").references(() => rooms.id),
  startAt: timestamp("start_at", { withTimezone: true }).notNull(),
  endAt: timestamp("end_at", { withTimezone: true }).notNull(),
  title: text("title").notNull(),
  notes: text("notes"),
  allDay: boolean("all_day").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const clinicLists = pgTable("clinic_lists", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  name: text("name").notNull(),
  detail: text("detail").notNull().default(""),
  color: text("color"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appointmentConfirmations = pgTable("appointment_confirmations", {
  token: text("token").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  appointmentId: text("appointment_id")
    .notNull()
    .references(() => appointments.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const publicScheduleLinks = pgTable("public_schedule_links", {
  clinicId: text("clinic_id")
    .primaryKey()
    .references(() => clinics.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
});

export const questionnaireTemplates = pgTable("questionnaire_templates", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  category: text("category").notNull().default("Anamnese"),
  questions: jsonb("questions").$type<string[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appointments = pgTable("appointments", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  professionalId: text("professional_id")
    .notNull()
    .references(() => professionals.id),
  roomId: text("room_id").references(() => rooms.id),
  startAt: timestamp("start_at", { withTimezone: true }).notNull(),
  endAt: timestamp("end_at", { withTimezone: true }).notNull(),
  type: text("type").notNull(),
  visitKind: text("visit_kind"),
  insurance: text("insurance"),
  status: text("status").notNull(),
  notes: text("notes"),
  absenceContact: text("absence_contact"),
  surgeryCaseId: text("surgery_case_id"),
  createdAt: timestamps.createdAt,
  updatedAt: timestamps.updatedAt,
});

// Jornada cirúrgica do paciente: interesse, cirurgia marcada, pós-operatório e conclusão.
export const surgeryCases = pgTable("surgery_cases", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  professionalId: text("professional_id").references(() => professionals.id),
  procedureName: text("procedure_name"),
  status: text("status").notNull().default("interesse"),
  surgeryAppointmentId: text("surgery_appointment_id"),
  sourceAppointmentId: text("source_appointment_id"),
  performedOn: date("performed_on"),
  finishedOn: date("finished_on"),
  notes: text("notes"),
  createdAt: timestamps.createdAt,
  updatedAt: timestamps.updatedAt,
});

export const appointmentProcedures = pgTable("appointment_procedures", {
  id: text("id").primaryKey(),
  appointmentId: text("appointment_id")
    .notNull()
    .references(() => appointments.id, { onDelete: "cascade" }),
  budgetItemId: text("budget_item_id").references(() => budgetItems.id),
  name: text("name").notNull(),
});

export const procedureEvents = pgTable("procedure_events", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  budgetItemId: text("budget_item_id")
    .notNull()
    .references(() => budgetItems.id, { onDelete: "cascade" }),
  appointmentId: text("appointment_id").references(() => appointments.id),
  professionalId: text("professional_id")
    .notNull()
    .references(() => professionals.id),
  occurredOn: date("occurred_on").notNull(),
  status: text("status").notNull(),
  notes: text("notes"),
  createdAt: timestamps.createdAt,
});

export const waitingEntries = pgTable("waiting_entries", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  professionalId: text("professional_id").references(() => professionals.id),
  preferredDate: date("preferred_date"),
  notes: text("notes"),
  status: text("status").notNull().default("aguardando"),
  createdAt: timestamps.createdAt,
});

export const returns = pgTable("returns", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  professionalId: text("professional_id").references(() => professionals.id),
  dueDate: date("due_date").notNull(),
  reason: text("reason").notNull(),
  status: text("status").notNull(),
  appointmentId: text("appointment_id").references(() => appointments.id),
  notes: text("notes"),
  createdAt: timestamps.createdAt,
});

export const reminders = pgTable("reminders", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  appointmentId: text("appointment_id").references(() => appointments.id),
  channel: text("channel").notNull().default("whatsapp"),
  body: text("body").notNull(),
  status: text("status").notNull(),
  providerMessageId: text("provider_message_id").notNull(),
  scheduledFor: timestamp("scheduled_for", { withTimezone: true }).notNull(),
  createdAt: timestamps.createdAt,
});

export const odontograms = pgTable("odontograms", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  patientId: text("patient_id")
    .notNull()
    .unique()
    .references(() => patients.id, { onDelete: "cascade" }),
  chart: jsonb("chart").$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamps.updatedAt,
});

export const stockItems = pgTable("stock_items", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  unit: text("unit").notNull(),
  quantity: integer("quantity").notNull(),
  minQuantity: integer("min_quantity").notNull(),
});

export const stockMoves = pgTable("stock_moves", {
  id: text("id").primaryKey(),
  itemId: text("item_id")
    .notNull()
    .references(() => stockItems.id, { onDelete: "cascade" }),
  delta: integer("delta").notNull(),
  reason: text("reason").notNull(),
  userId: text("user_id").references(() => user.id),
  createdAt: timestamps.createdAt,
});

export const payments = pgTable("payments", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  contractId: text("contract_id").references(() => contracts.id),
  budgetId: text("budget_id").references(() => budgets.id, { onDelete: "set null" }),
  appointmentId: text("appointment_id").references(() => appointments.id, { onDelete: "set null" }),
  amountCents: integer("amount_cents").notNull(),
  method: text("method").notNull(),
  status: text("status").notNull(),
  dueDate: date("due_date"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  notes: text("notes"),
  installment: integer("installment"),
  installments: integer("installments"),
  bankAccountId: text("bank_account_id"),
  createdAt: timestamps.createdAt,
});

export const bankAccounts = pgTable("bank_accounts", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  kind: text("kind").notNull().default("banco"),
  openingCents: integer("opening_cents").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamps.createdAt,
});

export const payables = pgTable("payables", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  supplier: text("supplier").notNull().default(""),
  category: text("category").notNull().default("outros"),
  description: text("description").notNull(),
  amountCents: integer("amount_cents").notNull(),
  dueDate: date("due_date").notNull(),
  status: text("status").notNull().default("aberto"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  method: text("method"),
  bankAccountId: text("bank_account_id").references(() => bankAccounts.id, { onDelete: "set null" }),
  createdAt: timestamps.createdAt,
});

export const bankMoves = pgTable("bank_moves", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  accountId: text("account_id")
    .notNull()
    .references(() => bankAccounts.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  amountCents: integer("amount_cents").notNull(),
  occurredOn: date("occurred_on").notNull(),
  description: text("description").notNull(),
  paymentId: text("payment_id").references(() => payments.id, { onDelete: "set null" }),
  payableId: text("payable_id").references(() => payables.id, { onDelete: "set null" }),
  reconciled: boolean("reconciled").notNull().default(false),
  createdAt: timestamps.createdAt,
});

export const auditLogs = pgTable("audit_logs", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").references(() => organizations.id),
  clinicId: text("clinic_id").references(() => clinics.id),
  userId: text("user_id").references(() => user.id),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  summary: text("summary").notNull(),
  createdAt: timestamps.createdAt,
});

export const documentTemplates = pgTable("document_templates", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  name: text("name").notNull(),
  body: text("body").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamps.createdAt,
  updatedAt: timestamps.updatedAt,
});

export const patientDocuments = pgTable("patient_documents", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  professionalId: text("professional_id").references(() => professionals.id, { onDelete: "set null" }),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  authorName: text("author_name").notNull(),
  createdAt: timestamps.createdAt,
});

export const patientFiles = pgTable("patient_files", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  data: bytea("data").notNull(),
  authorName: text("author_name").notNull(),
  createdAt: timestamps.createdAt,
});

export const insurancePrices = pgTable("insurance_prices", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id, { onDelete: "cascade" }),
  insuranceId: text("insurance_id")
    .notNull()
    .references(() => clinicLists.id, { onDelete: "cascade" }),
  catalogId: text("catalog_id")
    .notNull()
    .references(() => catalogItems.id, { onDelete: "cascade" }),
  priceCents: integer("price_cents").notNull(),
  updatedAt: timestamps.updatedAt,
});

export const goals = pgTable(
  "goals",
  {
    id: text("id").primaryKey(),
    clinicId: text("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    month: text("month").notNull(),
    kind: text("kind").notNull(),
    target: integer("target").notNull(),
    updatedAt: timestamps.updatedAt,
  },
  (table) => [uniqueIndex("goals_clinic_month_kind_uq").on(table.clinicId, table.month, table.kind)],
);
