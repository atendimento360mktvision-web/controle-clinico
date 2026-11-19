INSERT INTO patients (id, clinic_id, full_name, cpf, birth_date, phone, origin, origin_detail, lgpd_consent, active, created_at, updated_at)
SELECT row.id, 'clinic_centro', row.full_name, row.cpf, '1990-04-12', row.phone, 'indicacao', 'Campanha de negociação', true, true,
  now() - make_interval(days => row.ago), now()
FROM (VALUES
  ('pat_neg_10', 'Oportunidade Dez', '39210001016', '11993010010', 10),
  ('pat_neg_18', 'Oportunidade Dezoito', '39210001881', '11993010018', 18),
  ('pat_neg_35', 'Oportunidade Trinta', '39210003582', '11993010035', 35),
  ('pat_neg_60', 'Oportunidade Sessenta', '39210006055', '11993010060', 60),
  ('pat_neg_85', 'Oportunidade Oitenta', '39210008541', '11993010085', 85),
  ('pat_neg_110', 'Oportunidade Cento', '39210011007', '11993010110', 110)
) AS row(id, full_name, cpf, phone, ago)
WHERE EXISTS (SELECT 1 FROM clinics WHERE clinics.id = 'clinic_centro')
  AND NOT EXISTS (SELECT 1 FROM patients WHERE patients.cpf = row.cpf)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO budgets (id, clinic_id, patient_id, professional_id, number, title, status, valid_until, created_at, updated_at, last_follow_up_at)
SELECT row.id, 'clinic_centro', row.patient_id, 'pro_helena', row.number, row.title, row.status,
  ((now() AT TIME ZONE 'America/Sao_Paulo')::date + 40),
  now() - make_interval(days => row.ago), now(), now() - make_interval(days => row.ago)
FROM (VALUES
  ('bud_neg_10', 'pat_neg_10', 9301, 'Orçamento em aberto', 'em_aberto', 10),
  ('bud_neg_18', 'pat_neg_18', 9302, 'Proposta em negociação', 'aguardando_aprovacao', 18),
  ('bud_neg_35', 'pat_neg_35', 9303, 'Orçamento em aberto', 'em_aberto', 35),
  ('bud_neg_60', 'pat_neg_60', 9304, 'Proposta em negociação', 'aguardando_aprovacao', 60),
  ('bud_neg_85', 'pat_neg_85', 9305, 'Orçamento em aberto', 'em_aberto', 85),
  ('bud_neg_110', 'pat_neg_110', 9306, 'Proposta em negociação', 'aguardando_aprovacao', 110)
) AS row(id, patient_id, number, title, status, ago)
WHERE EXISTS (SELECT 1 FROM patients WHERE patients.id = row.patient_id)
  AND EXISTS (SELECT 1 FROM professionals WHERE professionals.id = 'pro_helena')
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO budget_items (id, budget_id, name, specialty, requires_region, price_cents, status)
SELECT 'item_' || row.id, row.id, row.name, 'clinica_geral', false, row.price_cents, 'pendente'
FROM (VALUES
  ('bud_neg_10', 'Avaliação em aberto', 180000),
  ('bud_neg_18', 'Plano em negociação', 240000),
  ('bud_neg_35', 'Avaliação em aberto', 96000),
  ('bud_neg_60', 'Plano em negociação', 320000),
  ('bud_neg_85', 'Avaliação em aberto', 150000),
  ('bud_neg_110', 'Plano em negociação', 410000)
) AS row(id, name, price_cents)
WHERE EXISTS (SELECT 1 FROM budgets WHERE budgets.id = row.id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO deals (id, clinic_id, patient_id, contact_name, phone, stage, value_cents, owner_name, created_at, updated_at)
SELECT row.id, 'clinic_centro', row.patient_id, row.contact_name, row.phone, row.stage, row.value_cents, 'Marina Duarte',
  now() - make_interval(days => row.ago), now()
FROM (VALUES
  ('deal_neg_12', 'pat_neg_10', 'Oportunidade Doze', '11993020012', 'sondagem', 75000, 12),
  ('deal_neg_22', 'pat_neg_18', 'Oportunidade Vinte', '11993020022', 'negociacao', 128000, 22),
  ('deal_neg_45', 'pat_neg_35', 'Oportunidade Quarenta', '11993020045', 'abordagem', 64000, 45),
  ('deal_neg_75', 'pat_neg_60', 'Oportunidade Setenta', '11993020075', 'negociacao', 210000, 75),
  ('deal_neg_100', 'pat_neg_85', 'Oportunidade Cem', '11993020100', 'sondagem', 88000, 100)
) AS row(id, patient_id, contact_name, phone, stage, value_cents, ago)
WHERE EXISTS (SELECT 1 FROM patients WHERE patients.id = row.patient_id)
ON CONFLICT (id) DO NOTHING;
