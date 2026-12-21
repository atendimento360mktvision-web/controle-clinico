-- Clínicas que já tinham pacientes antes do onboarding existir não passam pela tela de configuração.
UPDATE "clinics" SET "onboarding_done" = true
WHERE "onboarding_done" = false
  AND EXISTS (SELECT 1 FROM "patients" WHERE "patients"."clinic_id" = "clinics"."id");
--> statement-breakpoint
-- A especialidade antiga "estetica" passa a usar a chave da lista oficial.
UPDATE "clinics" SET "specialties" = array_replace("specialties", 'estetica', 'estetica_facial')
WHERE 'estetica' = ANY("specialties");
