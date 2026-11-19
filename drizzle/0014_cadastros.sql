ALTER TABLE professionals ADD COLUMN IF NOT EXISTS commission_percent integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS color text NOT NULL DEFAULT '#2267B8';
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS equipment text NOT NULL DEFAULT '';
--> statement-breakpoint
UPDATE professionals SET commission_percent = 30 WHERE id = 'pro_helena' AND commission_percent = 0;
--> statement-breakpoint
UPDATE professionals SET commission_percent = 25 WHERE id = 'pro_caio' AND commission_percent = 0;
--> statement-breakpoint
UPDATE professionals SET commission_percent = 20 WHERE id = 'pro_livia' AND commission_percent = 0;
--> statement-breakpoint
UPDATE rooms SET color = '#2267B8', equipment = 'Cadeira, fotopolimerizador e raio-x' WHERE id = 'room_1' AND equipment = '';
--> statement-breakpoint
UPDATE rooms SET color = '#3BAC4D', equipment = 'Cadeira e ultrassom' WHERE id = 'room_2' AND equipment = '';
--> statement-breakpoint
UPDATE rooms SET color = '#7A4E8A', equipment = 'Maca e vapor de ozônio' WHERE id = 'room_estetica' AND equipment = '';
--> statement-breakpoint
INSERT INTO rooms (id, clinic_id, name, color, equipment, active)
VALUES ('room_3', 'clinic_centro', 'Consultório 3', '#E39B3B', 'Cadeira e compressor', true)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO professionals (id, clinic_id, name, specialty, council, color, commission_percent, active)
VALUES ('pro_rita', 'clinic_centro', 'Rita Campos', 'odontologia', 'CRO-SP 45000', '#CC1233', 20, true)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO professional_hours (id, professional_id, weekday, start_min, end_min)
SELECT 'ph_pro_rita_' || day.weekday || '_840', 'pro_rita', day.weekday, 840, 1080
FROM (VALUES (1), (2), (3), (4), (5)) AS day(weekday)
WHERE EXISTS (SELECT 1 FROM professionals WHERE id = 'pro_rita')
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS clinic_lists (
  id text PRIMARY KEY,
  clinic_id text NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  kind text NOT NULL,
  name text NOT NULL,
  detail text NOT NULL DEFAULT '',
  color text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
INSERT INTO clinic_lists (id, clinic_id, kind, name, detail, color)
VALUES
  ('list_tipo_avaliacao', 'clinic_centro', 'tipo', 'Avaliação', 'Clínico, cirurgia, prótese, implante, ortodontia', '#2267B8'),
  ('list_tipo_procedimento', 'clinic_centro', 'tipo', 'Procedimento', 'Clínico, cirúrgico, prótese, implante, endodontia', '#3BAC4D'),
  ('list_tipo_orto', 'clinic_centro', 'tipo', 'Procedimento – Orto', 'Montagem, contenção e manutenção', '#7C3AED'),
  ('list_conv_unimed', 'clinic_centro', 'convenio', 'Unimed', 'Registro fictício', NULL),
  ('list_conv_bradesco', 'clinic_centro', 'convenio', 'Bradesco Dental', 'Registro fictício', NULL),
  ('list_pag_pix', 'clinic_centro', 'pagamento', 'Pix', '', NULL),
  ('list_pag_dinheiro', 'clinic_centro', 'pagamento', 'Dinheiro', '', NULL),
  ('list_pag_credito', 'clinic_centro', 'pagamento', 'Cartão de crédito', '', NULL),
  ('list_forn_dental', 'clinic_centro', 'fornecedor', 'Dental Fictícia', 'Materiais de consumo', NULL),
  ('list_origem_indicacao', 'clinic_centro', 'origem', 'Indicação', '', NULL),
  ('list_origem_google', 'clinic_centro', 'origem', 'Google', '', NULL),
  ('list_tag_urgencia', 'clinic_centro', 'tag', 'Urgência', '', '#CC1233'),
  ('list_tag_retorno', 'clinic_centro', 'tag', 'Retorno', '', '#E39B3B'),
  ('list_feriado_natal', 'clinic_centro', 'feriado', 'Natal', '2026-12-25', NULL)
ON CONFLICT (id) DO NOTHING;
