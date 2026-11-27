-- Financeiro: parcelas, contas a pagar e caixa. Só aditiva e idempotente.
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "installment" integer;
--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "installments" integer;
--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "bank_account_id" text;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "bank_accounts" (
  "id" text PRIMARY KEY NOT NULL,
  "clinic_id" text NOT NULL REFERENCES "clinics"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "kind" text DEFAULT 'banco' NOT NULL,
  "opening_cents" integer DEFAULT 0 NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "payables" (
  "id" text PRIMARY KEY NOT NULL,
  "clinic_id" text NOT NULL REFERENCES "clinics"("id") ON DELETE cascade,
  "supplier" text DEFAULT '' NOT NULL,
  "category" text DEFAULT 'outros' NOT NULL,
  "description" text NOT NULL,
  "amount_cents" integer NOT NULL,
  "due_date" date NOT NULL,
  "status" text DEFAULT 'aberto' NOT NULL,
  "paid_at" timestamp with time zone,
  "method" text,
  "bank_account_id" text REFERENCES "bank_accounts"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "bank_moves" (
  "id" text PRIMARY KEY NOT NULL,
  "clinic_id" text NOT NULL REFERENCES "clinics"("id") ON DELETE cascade,
  "account_id" text NOT NULL REFERENCES "bank_accounts"("id") ON DELETE cascade,
  "kind" text NOT NULL,
  "amount_cents" integer NOT NULL,
  "occurred_on" date NOT NULL,
  "description" text NOT NULL,
  "payment_id" text REFERENCES "payments"("id") ON DELETE set null,
  "payable_id" text REFERENCES "payables"("id") ON DELETE set null,
  "reconciled" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payables_clinic_due" ON "payables" ("clinic_id", "due_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "bank_moves_clinic_date" ON "bank_moves" ("clinic_id", "occurred_on");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "bank_accounts_clinic" ON "bank_accounts" ("clinic_id");
