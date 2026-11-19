ALTER TABLE patients ADD COLUMN IF NOT EXISTS phone2 text;
--> statement-breakpoint
ALTER TABLE patients ADD COLUMN IF NOT EXISTS phone2_alert boolean NOT NULL DEFAULT true;
--> statement-breakpoint
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS visit_kind text;
--> statement-breakpoint
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS insurance text;
--> statement-breakpoint
ALTER TABLE agenda_blocks ADD COLUMN IF NOT EXISTS notes text;
--> statement-breakpoint
ALTER TABLE agenda_blocks ADD COLUMN IF NOT EXISTS all_day boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE payments ADD COLUMN IF NOT EXISTS budget_id text REFERENCES budgets(id) ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE payments ADD COLUMN IF NOT EXISTS appointment_id text REFERENCES appointments(id) ON DELETE SET NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS appointment_confirmations (
  token text PRIMARY KEY,
  clinic_id text NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  appointment_id text NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS appointment_confirmations_appointment_idx ON appointment_confirmations (appointment_id);
