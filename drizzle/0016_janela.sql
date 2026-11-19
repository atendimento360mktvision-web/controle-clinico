INSERT INTO patients (id, clinic_id, full_name, cpf, birth_date, phone, origin, origin_detail, lgpd_consent, active, created_at, updated_at)
SELECT row.id, 'clinic_centro', row.full_name, row.cpf, '1988-06-06', row.phone, 'indicacao', row.detail, true, true,
  now() - make_interval(days => row.ago), now()
FROM (VALUES
  ('pat_janela_45_a', 'Janela Quarenta A', '39100000108', '11991440001', 45, 'Marina Duarte'),
  ('pat_janela_45_b', 'Janela Quarenta B', '39100000299', '11991440002', 45, 'Marina Duarte'),
  ('pat_janela_75_a', 'Janela Setenta A', '39100000370', '11991440003', 75, 'Sofia Ramos'),
  ('pat_janela_75_b', 'Janela Setenta B', '39100000450', '11991440004', 75, 'Sofia Ramos'),
  ('pat_janela_110_a', 'Janela Cento A', '39100000531', '11991440005', 110, 'Paulo Lima'),
  ('pat_janela_110_b', 'Janela Cento B', '39100000612', '11991440006', 110, 'Paulo Lima')
) AS row(id, full_name, cpf, phone, ago, detail)
WHERE EXISTS (SELECT 1 FROM clinics WHERE clinics.id = 'clinic_centro')
  AND NOT EXISTS (SELECT 1 FROM patients WHERE patients.cpf = row.cpf)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO budgets (id, clinic_id, patient_id, professional_id, number, title, status, valid_until, created_at, updated_at, last_follow_up_at)
SELECT 'bud_' || row.id, 'clinic_centro', row.id, row.professional_id, row.number, 'Plano da janela', 'contratado',
  ((now() AT TIME ZONE 'America/Sao_Paulo')::date + 30),
  now() - make_interval(days => row.ago), now(), now()
FROM (VALUES
  ('pat_janela_45_a', 'pro_helena', 9101, 45),
  ('pat_janela_45_b', 'pro_caio', 9102, 45),
  ('pat_janela_75_a', 'pro_helena', 9103, 75),
  ('pat_janela_75_b', 'pro_caio', 9104, 75),
  ('pat_janela_110_a', 'pro_helena', 9105, 110),
  ('pat_janela_110_b', 'pro_rita', 9106, 110)
) AS row(id, professional_id, number, ago)
WHERE EXISTS (SELECT 1 FROM patients WHERE patients.id = row.id)
  AND EXISTS (SELECT 1 FROM professionals WHERE professionals.id = row.professional_id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO budget_items (id, budget_id, name, specialty, requires_region, price_cents, status)
SELECT 'item_' || row.id, 'bud_' || row.id, 'Consulta da janela', 'clinica_geral', false, row.price_cents, 'realizado'
FROM (VALUES
  ('pat_janela_45_a', 36000),
  ('pat_janela_45_b', 22000),
  ('pat_janela_75_a', 48000),
  ('pat_janela_75_b', 18000),
  ('pat_janela_110_a', 54000),
  ('pat_janela_110_b', 15000)
) AS row(id, price_cents)
WHERE EXISTS (SELECT 1 FROM budgets WHERE budgets.id = 'bud_' || row.id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO contracts (id, clinic_id, budget_id, patient_id, number, start_date, end_date, total_cents, signed, status, created_at)
SELECT 'con_' || row.id, 'clinic_centro', 'bud_' || row.id, row.id, row.number,
  (now() AT TIME ZONE 'America/Sao_Paulo')::date - row.ago,
  (now() AT TIME ZONE 'America/Sao_Paulo')::date + 60,
  row.price_cents, true, 'vigente', now() - make_interval(days => row.ago)
FROM (VALUES
  ('pat_janela_45_a', 9201, 45, 36000),
  ('pat_janela_45_b', 9202, 45, 22000),
  ('pat_janela_75_a', 9203, 75, 48000),
  ('pat_janela_75_b', 9204, 75, 18000),
  ('pat_janela_110_a', 9205, 110, 54000),
  ('pat_janela_110_b', 9206, 110, 15000)
) AS row(id, number, ago, price_cents)
WHERE EXISTS (SELECT 1 FROM budgets WHERE budgets.id = 'bud_' || row.id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO appointments (id, clinic_id, patient_id, professional_id, room_id, start_at, end_at, type, status, notes, created_at, updated_at)
SELECT 'apt_' || row.id, 'clinic_centro', row.id, row.professional_id, row.room_id,
  (((now() AT TIME ZONE 'America/Sao_Paulo')::date - row.ago) + time '11:00') AT TIME ZONE 'America/Sao_Paulo',
  (((now() AT TIME ZONE 'America/Sao_Paulo')::date - row.ago) + time '11:40') AT TIME ZONE 'America/Sao_Paulo',
  'procedimento', 'concluido', 'Consulta fictícia da janela', now(), now()
FROM (VALUES
  ('pat_janela_45_a', 'pro_helena', 'room_1', 45),
  ('pat_janela_45_b', 'pro_caio', 'room_2', 45),
  ('pat_janela_75_a', 'pro_helena', 'room_1', 75),
  ('pat_janela_75_b', 'pro_caio', 'room_2', 75),
  ('pat_janela_110_a', 'pro_helena', 'room_1', 110),
  ('pat_janela_110_b', 'pro_rita', 'room_3', 110)
) AS row(id, professional_id, room_id, ago)
WHERE EXISTS (SELECT 1 FROM patients WHERE patients.id = row.id)
  AND EXISTS (SELECT 1 FROM professionals WHERE professionals.id = row.professional_id)
  AND EXISTS (SELECT 1 FROM rooms WHERE rooms.id = row.room_id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO appointment_procedures (id, appointment_id, budget_item_id, name)
SELECT 'lnk_janela_' || row.id, 'apt_' || row.id, 'item_' || row.id, 'Consulta da janela'
FROM (VALUES
  ('pat_janela_45_a'), ('pat_janela_45_b'), ('pat_janela_75_a'), ('pat_janela_75_b'), ('pat_janela_110_a'), ('pat_janela_110_b')
) AS row(id)
WHERE EXISTS (SELECT 1 FROM appointments WHERE appointments.id = 'apt_' || row.id)
  AND EXISTS (SELECT 1 FROM budget_items WHERE budget_items.id = 'item_' || row.id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO procedure_events (id, clinic_id, budget_item_id, appointment_id, professional_id, occurred_on, status, notes, created_at)
SELECT 'evt_janela_' || row.id, 'clinic_centro', 'item_' || row.id, 'apt_' || row.id, row.professional_id,
  (now() AT TIME ZONE 'America/Sao_Paulo')::date - row.ago, 'realizado', 'Baixa fictícia da janela', now()
FROM (VALUES
  ('pat_janela_45_a', 'pro_helena', 45),
  ('pat_janela_45_b', 'pro_caio', 45),
  ('pat_janela_75_a', 'pro_helena', 75),
  ('pat_janela_75_b', 'pro_caio', 75),
  ('pat_janela_110_a', 'pro_helena', 110),
  ('pat_janela_110_b', 'pro_rita', 110)
) AS row(id, professional_id, ago)
WHERE EXISTS (SELECT 1 FROM budget_items WHERE budget_items.id = 'item_' || row.id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO payments (id, clinic_id, patient_id, contract_id, budget_id, appointment_id, amount_cents, method, status, due_date, paid_at, notes, created_at)
SELECT 'pay_janela_' || row.id, 'clinic_centro', row.id, 'con_' || row.id, 'bud_' || row.id, 'apt_' || row.id, row.price_cents, 'pix', 'recebido',
  (now() AT TIME ZONE 'America/Sao_Paulo')::date - row.ago,
  (((now() AT TIME ZONE 'America/Sao_Paulo')::date - row.ago) + time '16:00') AT TIME ZONE 'America/Sao_Paulo',
  'Recebimento fictício da janela', now()
FROM (VALUES
  ('pat_janela_45_a', 45, 36000),
  ('pat_janela_45_b', 45, 22000),
  ('pat_janela_75_a', 75, 48000),
  ('pat_janela_75_b', 75, 18000),
  ('pat_janela_110_a', 110, 54000),
  ('pat_janela_110_b', 110, 15000)
) AS row(id, ago, price_cents)
WHERE EXISTS (SELECT 1 FROM appointments WHERE appointments.id = 'apt_' || row.id)
  AND EXISTS (SELECT 1 FROM contracts WHERE contracts.id = 'con_' || row.id)
ON CONFLICT (id) DO NOTHING;
