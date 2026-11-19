DELETE FROM contracts WHERE budget_id IN ('bud_apt_orto_07', 'bud_apt_orto_08');
DELETE FROM procedure_events WHERE budget_item_id IN ('item_apt_orto_07', 'item_apt_orto_08');
DELETE FROM appointment_procedures WHERE budget_item_id IN ('item_apt_orto_07', 'item_apt_orto_08');
DELETE FROM budget_items WHERE id IN ('item_apt_orto_07', 'item_apt_orto_08');
DELETE FROM budgets WHERE id IN ('bud_apt_orto_07', 'bud_apt_orto_08');

UPDATE appointments AS appointment
SET patient_id = slot.patient_id,
    professional_id = slot.professional_id,
    room_id = 'room_1',
    start_at = slot.start_at,
    end_at = slot.end_at,
    type = 'procedimento',
    status = 'concluido',
    notes = 'manutenção orto'
FROM (VALUES
  ('apt_orto_01', 'pat_bruno', 'pro_helena', timestamptz '2026-11-02 09:00:00-03', timestamptz '2026-11-02 09:30:00-03'),
  ('apt_orto_02', 'pat_tiago', 'pro_caio', timestamptz '2026-11-03 10:00:00-03', timestamptz '2026-11-03 10:30:00-03'),
  ('apt_orto_03', 'pat_nara', 'pro_helena', timestamptz '2026-11-04 11:00:00-03', timestamptz '2026-11-04 11:30:00-03'),
  ('apt_orto_04', 'pat_familia', 'pro_caio', timestamptz '2026-11-05 14:00:00-03', timestamptz '2026-11-05 14:30:00-03'),
  ('apt_orto_05', 'pat_oito', 'pro_helena', timestamptz '2026-11-06 15:00:00-03', timestamptz '2026-11-06 15:30:00-03'),
  ('apt_orto_06', 'pat_miguel', 'pro_caio', timestamptz '2026-11-09 16:00:00-03', timestamptz '2026-11-09 16:30:00-03'),
  ('apt_orto_07', 'pat_ana', 'pro_helena', timestamptz '2026-11-10 09:00:00-03', timestamptz '2026-11-10 09:30:00-03'),
  ('apt_orto_08', 'pat_legado', 'pro_caio', timestamptz '2026-11-11 17:00:00-03', timestamptz '2026-11-11 17:30:00-03')
) AS slot(id, patient_id, professional_id, start_at, end_at)
WHERE appointment.id = slot.id
  AND appointment.id IN (
    'apt_orto_01', 'apt_orto_02', 'apt_orto_03', 'apt_orto_04',
    'apt_orto_05', 'apt_orto_06', 'apt_orto_07', 'apt_orto_08'
  )
  AND EXISTS (SELECT 1 FROM patients WHERE id = slot.patient_id);

INSERT INTO budgets (id, clinic_id, patient_id, professional_id, number, title, status)
SELECT 'bud_' || slot.id, 'clinic_centro', slot.patient_id, slot.professional_id, slot.number, 'Manutenção ortodôntica', 'contratado'
FROM (VALUES
  ('apt_orto_01', 'pat_bruno', 'pro_helena', 9101),
  ('apt_orto_02', 'pat_tiago', 'pro_caio', 9102),
  ('apt_orto_03', 'pat_nara', 'pro_helena', 9103),
  ('apt_orto_04', 'pat_familia', 'pro_caio', 9104),
  ('apt_orto_05', 'pat_oito', 'pro_helena', 9105),
  ('apt_orto_06', 'pat_miguel', 'pro_caio', 9106)
) AS slot(id, patient_id, professional_id, number)
WHERE EXISTS (SELECT 1 FROM appointments WHERE id = slot.id)
ON CONFLICT (id) DO UPDATE SET patient_id = EXCLUDED.patient_id, professional_id = EXCLUDED.professional_id;

INSERT INTO contracts (id, clinic_id, budget_id, patient_id, number, start_date, end_date, total_cents, signed, status)
SELECT 'ctr_' || slot.id, 'clinic_centro', 'bud_' || slot.id, slot.patient_id, slot.number, '2026-11-02', '2026-11-30', 18000, true, 'vigente'
FROM (VALUES
  ('apt_orto_01', 'pat_bruno', 9101),
  ('apt_orto_02', 'pat_tiago', 9102),
  ('apt_orto_03', 'pat_nara', 9103),
  ('apt_orto_04', 'pat_familia', 9104),
  ('apt_orto_05', 'pat_oito', 9105),
  ('apt_orto_06', 'pat_miguel', 9106)
) AS slot(id, patient_id, number)
WHERE EXISTS (SELECT 1 FROM budgets WHERE id = 'bud_' || slot.id)
ON CONFLICT (id) DO UPDATE SET patient_id = EXCLUDED.patient_id;

INSERT INTO budget_items (id, budget_id, name, specialty, requires_region, price_cents, status)
SELECT 'item_' || slot.id, slot.budget_id, 'Manutenção ortodôntica', 'odontologia', false, 18000, 'realizado'
FROM (VALUES
  ('apt_orto_01', 'bud_apt_orto_01'),
  ('apt_orto_02', 'bud_apt_orto_02'),
  ('apt_orto_03', 'bud_apt_orto_03'),
  ('apt_orto_04', 'bud_apt_orto_04'),
  ('apt_orto_05', 'bud_apt_orto_05'),
  ('apt_orto_06', 'bud_apt_orto_06'),
  ('apt_orto_07', 'bud_ana'),
  ('apt_orto_08', 'bud_legado')
) AS slot(id, budget_id)
WHERE EXISTS (SELECT 1 FROM budgets WHERE id = slot.budget_id)
ON CONFLICT (id) DO UPDATE SET budget_id = EXCLUDED.budget_id, status = 'realizado';

INSERT INTO appointment_procedures (id, appointment_id, budget_item_id, name)
SELECT 'lnk_' || slot.id, slot.id, 'item_' || slot.id, 'Manutenção ortodôntica'
FROM (VALUES
  ('apt_orto_01'), ('apt_orto_02'), ('apt_orto_03'), ('apt_orto_04'),
  ('apt_orto_05'), ('apt_orto_06'), ('apt_orto_07'), ('apt_orto_08')
) AS slot(id)
WHERE EXISTS (SELECT 1 FROM appointments WHERE id = slot.id)
  AND EXISTS (SELECT 1 FROM budget_items WHERE id = 'item_' || slot.id)
ON CONFLICT (id) DO NOTHING;

INSERT INTO procedure_events (id, clinic_id, budget_item_id, appointment_id, professional_id, occurred_on, status, notes)
SELECT 'evt_' || appointment.id, 'clinic_centro', 'item_' || appointment.id, appointment.id, appointment.professional_id, (appointment.start_at AT TIME ZONE 'America/Sao_Paulo')::date, 'realizado', 'Baixa da manutenção orto'
FROM appointments AS appointment
WHERE appointment.id IN (
  'apt_orto_01', 'apt_orto_02', 'apt_orto_03', 'apt_orto_04',
  'apt_orto_05', 'apt_orto_06', 'apt_orto_07', 'apt_orto_08'
)
AND EXISTS (SELECT 1 FROM budget_items WHERE id = 'item_' || appointment.id)
ON CONFLICT (id) DO NOTHING;
