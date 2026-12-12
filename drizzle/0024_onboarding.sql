ALTER TABLE "clinics" ADD COLUMN IF NOT EXISTS "primary_color" text NOT NULL DEFAULT '#2267B8';
ALTER TABLE "clinics" ADD COLUMN IF NOT EXISTS "onboarding_done" boolean NOT NULL DEFAULT false;
