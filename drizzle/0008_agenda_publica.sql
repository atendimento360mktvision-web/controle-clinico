CREATE TABLE IF NOT EXISTS agenda_blocks (
  id text PRIMARY KEY,
  clinic_id text NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  professional_id text NOT NULL REFERENCES professionals(id),
  room_id text REFERENCES rooms(id),
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS public_schedule_links (
  clinic_id text PRIMARY KEY REFERENCES clinics(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE
);
--> statement-breakpoint
INSERT INTO public_schedule_links (clinic_id, token) VALUES
  ('clinic_centro', 'horizonte-centro'),
  ('clinic_estetica', 'horizonte-estetica')
ON CONFLICT (clinic_id) DO NOTHING;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS questionnaire_templates (
  id text PRIMARY KEY,
  clinic_id text NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Anamnese',
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
INSERT INTO questionnaire_templates (id, clinic_id, title, description, category, questions)
SELECT slot.id, 'clinic_centro', slot.title, slot.description, slot.category,
  (SELECT jsonb_agg('Pergunta fictícia ' || n ORDER BY n) FROM generate_series(1, slot.total) AS n)
FROM (VALUES
  ('qt_adultos', 'ANAMNESE ADULTOS', 'Modelo fictício para adultos desta clínica.', 'Anamnese', 32),
  ('qt_atm', 'ATM', 'Modelo fictício de perguntas curtas.', 'Anamnese', 6),
  ('qt_clinica', 'CLÍNICA', 'Modelo fictício de clínica geral.', 'Anamnese', 26),
  ('qt_criancas', 'CRIANÇAS', 'Modelo fictício para crianças.', 'Outros', 22)
) AS slot(id, title, description, category, total)
ON CONFLICT (id) DO NOTHING;
