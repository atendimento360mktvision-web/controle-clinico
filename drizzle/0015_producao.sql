ALTER TABLE professionals ADD COLUMN IF NOT EXISTS commission_basis text NOT NULL DEFAULT 'recebido';
--> statement-breakpoint
INSERT INTO appointments (id, clinic_id, patient_id, professional_id, room_id, start_at, end_at, type, status, notes, created_at, updated_at)
SELECT row.id, 'clinic_centro', row.patient_id, row.professional_id, row.room_id,
  (((now() AT TIME ZONE 'America/Sao_Paulo')::date - row.ago) + row.start_at::time) AT TIME ZONE 'America/Sao_Paulo',
  (((now() AT TIME ZONE 'America/Sao_Paulo')::date - row.ago) + row.end_at::time) AT TIME ZONE 'America/Sao_Paulo',
  'procedimento', 'concluido', 'Atendimento fictício da produção', now(), now()
FROM (VALUES
  ('apt_gest_helena_1', 'pat_ana', 'pro_helena', 'room_1', 2, '10:00', '10:40'),
  ('apt_gest_caio_1', 'pat_sofia', 'pro_caio', 'room_2', 4, '09:00', '09:30'),
  ('apt_gest_rita_1', 'pat_camila', 'pro_rita', 'room_3', 6, '15:00', '15:30')
) AS row(id, patient_id, professional_id, room_id, ago, start_at, end_at)
WHERE EXISTS (SELECT 1 FROM patients WHERE patients.id = row.patient_id)
  AND EXISTS (SELECT 1 FROM professionals WHERE professionals.id = row.professional_id)
  AND EXISTS (SELECT 1 FROM rooms WHERE rooms.id = row.room_id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO budget_items (id, budget_id, name, specialty, requires_region, price_cents, status)
SELECT row.id, row.budget_id, row.name, 'clinica_geral', false, row.price_cents, 'realizado'
FROM (VALUES
  ('item_gest_helena_1', 'bud_ana', 'Consulta clínica realizada', 42000),
  ('item_gest_caio_1', 'bud_sofia', 'Avaliação clínica realizada', 22000),
  ('item_gest_rita_1', 'bud_camila', 'Retorno clínico realizado', 15000)
) AS row(id, budget_id, name, price_cents)
WHERE EXISTS (SELECT 1 FROM budgets WHERE budgets.id = row.budget_id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO appointment_procedures (id, appointment_id, budget_item_id, name)
SELECT 'lnk_' || row.appointment_id, row.appointment_id, row.item_id, 'Procedimento da produção'
FROM (VALUES
  ('apt_gest_helena_1', 'item_gest_helena_1'),
  ('apt_gest_caio_1', 'item_gest_caio_1'),
  ('apt_gest_rita_1', 'item_gest_rita_1')
) AS row(appointment_id, item_id)
WHERE EXISTS (SELECT 1 FROM appointments WHERE appointments.id = row.appointment_id)
  AND EXISTS (SELECT 1 FROM budget_items WHERE budget_items.id = row.item_id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO procedure_events (id, clinic_id, budget_item_id, appointment_id, professional_id, occurred_on, status, notes, created_at)
SELECT row.id, 'clinic_centro', row.item_id, row.appointment_id, row.professional_id,
  (now() AT TIME ZONE 'America/Sao_Paulo')::date - row.ago, 'realizado', 'Baixa fictícia da produção', now()
FROM (VALUES
  ('evt_gest_helena_1', 'item_gest_helena_1', 'apt_gest_helena_1', 'pro_helena', 2),
  ('evt_gest_caio_1', 'item_gest_caio_1', 'apt_gest_caio_1', 'pro_caio', 4),
  ('evt_gest_rita_1', 'item_gest_rita_1', 'apt_gest_rita_1', 'pro_rita', 6)
) AS row(id, item_id, appointment_id, professional_id, ago)
WHERE EXISTS (SELECT 1 FROM budget_items WHERE budget_items.id = row.item_id)
  AND EXISTS (SELECT 1 FROM professionals WHERE professionals.id = row.professional_id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO payments (id, clinic_id, patient_id, contract_id, budget_id, appointment_id, amount_cents, method, status, due_date, paid_at, notes, created_at)
SELECT row.id, 'clinic_centro', row.patient_id, row.contract_id, row.budget_id, row.appointment_id, row.amount_cents, 'pix', 'recebido',
  (now() AT TIME ZONE 'America/Sao_Paulo')::date - row.ago,
  (((now() AT TIME ZONE 'America/Sao_Paulo')::date - row.ago) + time '16:00') AT TIME ZONE 'America/Sao_Paulo',
  'Recebimento fictício da produção', now()
FROM (VALUES
  ('pay_gest_helena_1', 'pat_ana', 'con_ana', 'bud_ana', 'apt_gest_helena_1', 32000, 2),
  ('pay_gest_caio_1', 'pat_sofia', NULL, 'bud_sofia', 'apt_gest_caio_1', 18000, 4),
  ('pay_gest_rita_1', 'pat_camila', NULL, 'bud_camila', 'apt_gest_rita_1', 12000, 6)
) AS row(id, patient_id, contract_id, budget_id, appointment_id, amount_cents, ago)
WHERE EXISTS (SELECT 1 FROM patients WHERE patients.id = row.patient_id)
  AND EXISTS (SELECT 1 FROM appointments WHERE appointments.id = row.appointment_id)
  AND (row.contract_id IS NULL OR EXISTS (SELECT 1 FROM contracts WHERE contracts.id = row.contract_id))
  AND (row.budget_id IS NULL OR EXISTS (SELECT 1 FROM budgets WHERE budgets.id = row.budget_id))
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO patients (id, clinic_id, full_name, cpf, birth_date, phone, origin, origin_detail, lgpd_consent, active, created_at, updated_at)
SELECT row.id, 'clinic_centro', row.full_name, row.cpf, '1990-04-04', row.phone, 'indicacao', row.detail, true, true, now() - interval '3 days', now()
FROM (VALUES
  ('pat_gest_ind_1', 'Helena Indicada', '39000000181', '11991330001', 'Ana Beatriz Souza'),
  ('pat_gest_ind_2', 'Caio Indicado', '39000000262', '11991330002', 'Ana Beatriz Souza'),
  ('pat_gest_ind_3', 'Rita Indicada', '39000000343', '11991330003', 'Sofia Ramos')
) AS row(id, full_name, cpf, phone, detail)
WHERE EXISTS (SELECT 1 FROM clinics WHERE clinics.id = 'clinic_centro')
  AND NOT EXISTS (SELECT 1 FROM patients WHERE patients.cpf = row.cpf)
ON CONFLICT (id) DO NOTHING;
