-- Jornada cirúrgica: interesse em cirurgia, cirurgia marcada, pós-operatório e conclusão do paciente.
CREATE TABLE IF NOT EXISTS "surgery_cases" (
  "id" text PRIMARY KEY NOT NULL,
  "clinic_id" text NOT NULL REFERENCES "clinics"("id") ON DELETE cascade,
  "patient_id" text NOT NULL REFERENCES "patients"("id") ON DELETE cascade,
  "professional_id" text REFERENCES "professionals"("id"),
  "procedure_name" text,
  "status" text DEFAULT 'interesse' NOT NULL,
  "surgery_appointment_id" text,
  "source_appointment_id" text,
  "performed_on" date,
  "finished_on" date,
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "surgery_cases_clinic_idx" ON "surgery_cases" ("clinic_id", "status");
--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "surgery_case_id" text;
