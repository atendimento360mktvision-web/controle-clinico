-- Metas mensais da clínica. Só aditiva e idempotente.
CREATE TABLE IF NOT EXISTS "goals" (
  "id" text PRIMARY KEY NOT NULL,
  "clinic_id" text NOT NULL REFERENCES "clinics"("id") ON DELETE cascade,
  "month" text NOT NULL,
  "kind" text NOT NULL,
  "target" integer NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "goals_clinic_month_kind_uq" ON "goals" ("clinic_id", "month", "kind");
