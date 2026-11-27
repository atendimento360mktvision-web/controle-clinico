-- Índices para as consultas por clínica (orçamentos, aniversariantes, agenda, financeiro). Só aditiva e idempotente.
CREATE INDEX IF NOT EXISTS "patients_clinic_name" ON "patients" ("clinic_id", "full_name");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "patients_clinic_birth" ON "patients" ("clinic_id", "birth_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "budget_items_budget" ON "budget_items" ("budget_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "budget_followups_budget" ON "budget_followups" ("budget_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointments_clinic_start" ON "appointments" ("clinic_id", "start_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointments_patient" ON "appointments" ("patient_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointment_procedures_appointment" ON "appointment_procedures" ("appointment_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "procedure_events_clinic" ON "procedure_events" ("clinic_id", "occurred_on");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payments_clinic_due" ON "payments" ("clinic_id", "due_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payments_patient" ON "payments" ("patient_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_logs_clinic_created" ON "audit_logs" ("clinic_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "returns_clinic_due" ON "returns" ("clinic_id", "due_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reminders_clinic" ON "reminders" ("clinic_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinical_notes_clinic" ON "clinical_notes" ("clinic_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "questionnaires_clinic" ON "questionnaires" ("clinic_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "waiting_entries_clinic" ON "waiting_entries" ("clinic_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "deals_clinic" ON "deals" ("clinic_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinic_lists_clinic_kind" ON "clinic_lists" ("clinic_id", "kind");
