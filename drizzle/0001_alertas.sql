ALTER TABLE "patients" ADD COLUMN "phone_owner" text DEFAULT 'paciente' NOT NULL;--> statement-breakpoint
ALTER TABLE "contracts" ADD COLUMN "signed" boolean DEFAULT false NOT NULL;