-- Clínico: documentos com modelos, arquivos do prontuário e tabela de preços por convênio. Só aditiva e idempotente.
CREATE TABLE IF NOT EXISTS "document_templates" (
  "id" text PRIMARY KEY NOT NULL,
  "clinic_id" text NOT NULL REFERENCES "clinics"("id") ON DELETE cascade,
  "kind" text NOT NULL,
  "name" text NOT NULL,
  "body" text NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "document_templates_clinic" ON "document_templates" ("clinic_id", "kind");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "patient_documents" (
  "id" text PRIMARY KEY NOT NULL,
  "clinic_id" text NOT NULL REFERENCES "clinics"("id") ON DELETE cascade,
  "patient_id" text NOT NULL REFERENCES "patients"("id") ON DELETE cascade,
  "professional_id" text REFERENCES "professionals"("id") ON DELETE set null,
  "kind" text NOT NULL,
  "title" text NOT NULL,
  "body" text NOT NULL,
  "author_name" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "patient_documents_patient" ON "patient_documents" ("patient_id", "created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "patient_files" (
  "id" text PRIMARY KEY NOT NULL,
  "clinic_id" text NOT NULL REFERENCES "clinics"("id") ON DELETE cascade,
  "patient_id" text NOT NULL REFERENCES "patients"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "mime" text NOT NULL,
  "size_bytes" integer NOT NULL,
  "data" bytea NOT NULL,
  "author_name" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "patient_files_patient" ON "patient_files" ("patient_id", "created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "insurance_prices" (
  "id" text PRIMARY KEY NOT NULL,
  "clinic_id" text NOT NULL REFERENCES "clinics"("id") ON DELETE cascade,
  "insurance_id" text NOT NULL REFERENCES "clinic_lists"("id") ON DELETE cascade,
  "catalog_id" text NOT NULL REFERENCES "catalog_items"("id") ON DELETE cascade,
  "price_cents" integer NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurance_prices_pair_uq" ON "insurance_prices" ("insurance_id", "catalog_id");
