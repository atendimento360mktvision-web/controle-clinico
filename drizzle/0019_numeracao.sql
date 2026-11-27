-- Numeração sem repetição em cadastros simultâneos. Só aditiva e idempotente.
CREATE UNIQUE INDEX IF NOT EXISTS "contracts_clinic_number_uq" ON "contracts" ("clinic_id", "number");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "budgets_clinic_number_uq" ON "budgets" ("clinic_id", "number");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "patients_clinic_chart_uq" ON "patients" ("clinic_id", "chart_number") WHERE "chart_number" IS NOT NULL;
--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS "patients_chart_seq" START WITH 900000;
--> statement-breakpoint
SELECT setval('patients_chart_seq', GREATEST(
  (SELECT COALESCE(MAX("chart_number")::bigint, 0) FROM "patients" WHERE "chart_number" ~ '^[0-9]+$'),
  (SELECT CASE WHEN is_called THEN last_value ELSE last_value - 1 END FROM "patients_chart_seq"),
  1
), true);
