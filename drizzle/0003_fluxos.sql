CREATE TABLE IF NOT EXISTS "deals" (
  "id" text PRIMARY KEY,
  "clinic_id" text NOT NULL REFERENCES "clinics"("id") ON DELETE CASCADE,
  "patient_id" text REFERENCES "patients"("id") ON DELETE SET NULL,
  "contact_name" text NOT NULL,
  "phone" text,
  "stage" text NOT NULL,
  "value_cents" integer NOT NULL DEFAULT 0,
  "owner_name" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS "staff_reminders" (
  "id" text PRIMARY KEY,
  "clinic_id" text NOT NULL REFERENCES "clinics"("id") ON DELETE CASCADE,
  "author_name" text NOT NULL,
  "body" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS "internal_messages" (
  "id" text PRIMARY KEY,
  "clinic_id" text NOT NULL REFERENCES "clinics"("id") ON DELETE CASCADE,
  "room" text NOT NULL,
  "author_name" text NOT NULL,
  "body" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
