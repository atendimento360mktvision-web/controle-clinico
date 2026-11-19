-- Só as oito linhas de manutenção orto mudam de horário, paciente e tipo.
-- 07 e 08 ganham orçamento, contrato, item e baixa novos, com id fixo.
-- Nenhum DELETE. Nenhum ON CONFLICT DO UPDATE. Não mexe em bud_ana nem bud_legado.

UPDATE appointments AS appointment
SET patient_id = slot.patient_id,
    professional_id = slot.professional_id,
    room_id = 'room_1',
    start_at = slot.start_at,
    end_at = slot.end_at,
    type = slot.type,
    status = 'concluido',
    notes = 'manutenção orto'
FROM (VALUES
  ('apt_orto_01', 'pat_diego', 'pro_helena', 'avaliacao', timestamptz '2026-11-02 09:00:00-03', timestamptz '2026-11-02 09:30:00-03'),
  ('apt_orto_02', 'pat_sofia', 'pro_caio', 'avaliacao', timestamptz '2026-11-03 10:00:00-03', timestamptz '2026-11-03 10:30:00-03'),
  ('apt_orto_03', 'pat_celia', 'pro_helena', 'avaliacao', timestamptz '2026-11-04 11:00:00-03', timestamptz '2026-11-04 11:30:00-03'),
  ('apt_orto_04', 'pat_camila', 'pro_caio', 'avaliacao', timestamptz '2026-11-05 14:00:00-03', timestamptz '2026-11-05 14:30:00-03'),
  ('apt_orto_05', 'pat_elisa', 'pro_helena', 'avaliacao', timestamptz '2026-11-06 15:00:00-03', timestamptz '2026-11-06 15:30:00-03'),
  ('apt_orto_06', 'pat_ana', 'pro_caio', 'avaliacao', timestamptz '2026-11-09 16:00:00-03', timestamptz '2026-11-09 16:30:00-03'),
  ('apt_orto_07', 'pat_ana', 'pro_helena', 'procedimento', timestamptz '2026-11-10 09:00:00-03', timestamptz '2026-11-10 09:30:00-03'),
  ('apt_orto_08', 'pat_legado', 'pro_caio', 'procedimento', timestamptz '2026-11-11 16:30:00-03', timestamptz '2026-11-11 17:00:00-03')
) AS slot(id, patient_id, professional_id, type, start_at, end_at)
WHERE appointment.id = slot.id
  AND appointment.id IN (
    'apt_orto_01', 'apt_orto_02', 'apt_orto_03', 'apt_orto_04',
    'apt_orto_05', 'apt_orto_06', 'apt_orto_07', 'apt_orto_08'
  )
  AND EXISTS (SELECT 1 FROM patients WHERE id = slot.patient_id)
  AND EXISTS (SELECT 1 FROM professionals WHERE id = slot.professional_id);
--> statement-breakpoint

INSERT INTO budgets (id, clinic_id, patient_id, professional_id, number, title, status, valid_until)
SELECT slot.budget_id, 'clinic_centro', appointment.patient_id, appointment.professional_id, slot.number, 'Manutenção ortodôntica', 'contratado', DATE '2026-12-31'
FROM (VALUES
  ('apt_orto_07', 'bud_orto_07', 9207),
  ('apt_orto_08', 'bud_orto_08', 9208)
) AS slot(appointment_id, budget_id, number)
JOIN appointments AS appointment ON appointment.id = slot.appointment_id
WHERE appointment.id IN ('apt_orto_07', 'apt_orto_08')
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint

INSERT INTO contracts (id, clinic_id, budget_id, patient_id, number, start_date, end_date, total_cents, signed, status)
SELECT slot.contract_id, 'clinic_centro', slot.budget_id, appointment.patient_id, slot.number, DATE '2026-11-01', DATE '2026-12-31', 18000, true, 'vigente'
FROM (VALUES
  ('apt_orto_07', 'bud_orto_07', 'ctr_orto_07', 9207),
  ('apt_orto_08', 'bud_orto_08', 'ctr_orto_08', 9208)
) AS slot(appointment_id, budget_id, contract_id, number)
JOIN appointments AS appointment ON appointment.id = slot.appointment_id
WHERE EXISTS (SELECT 1 FROM budgets WHERE id = slot.budget_id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint

INSERT INTO budget_items (id, budget_id, name, specialty, requires_region, price_cents, status)
SELECT slot.item_id, slot.budget_id, 'Manutenção ortodôntica', 'odontologia', false, 18000, 'realizado'
FROM (VALUES
  ('bud_orto_07', 'item_orto_07'),
  ('bud_orto_08', 'item_orto_08')
) AS slot(budget_id, item_id)
WHERE EXISTS (SELECT 1 FROM budgets WHERE id = slot.budget_id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint

INSERT INTO appointment_procedures (id, appointment_id, budget_item_id, name)
SELECT slot.link_id, slot.appointment_id, slot.item_id, 'Manutenção ortodôntica'
FROM (VALUES
  ('apt_orto_07', 'item_orto_07', 'lnk_orto_07'),
  ('apt_orto_08', 'item_orto_08', 'lnk_orto_08')
) AS slot(appointment_id, item_id, link_id)
WHERE EXISTS (SELECT 1 FROM appointments WHERE id = slot.appointment_id)
  AND EXISTS (SELECT 1 FROM budget_items WHERE id = slot.item_id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint

INSERT INTO procedure_events (id, clinic_id, budget_item_id, appointment_id, professional_id, occurred_on, status, notes)
SELECT slot.event_id, 'clinic_centro', slot.item_id, appointment.id, appointment.professional_id, slot.occurred_on, 'realizado', 'Baixa da manutenção orto'
FROM (VALUES
  ('apt_orto_07', 'item_orto_07', 'evt_orto_07', DATE '2026-11-10'),
  ('apt_orto_08', 'item_orto_08', 'evt_orto_08', DATE '2026-11-11')
) AS slot(appointment_id, item_id, event_id, occurred_on)
JOIN appointments AS appointment ON appointment.id = slot.appointment_id
WHERE EXISTS (SELECT 1 FROM budget_items WHERE id = slot.item_id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint

INSERT INTO payments (id, clinic_id, patient_id, contract_id, amount_cents, method, status, due_date, paid_at, notes)
SELECT slot.payment_id, 'clinic_centro', appointment.patient_id, slot.contract_id, 18000, 'pix', 'recebido', slot.due_date, appointment.start_at, 'Baixa da manutenção orto'
FROM (VALUES
  ('apt_orto_07', 'ctr_orto_07', 'pay_orto_07', DATE '2026-11-10'),
  ('apt_orto_08', 'ctr_orto_08', 'pay_orto_08', DATE '2026-11-11')
) AS slot(appointment_id, contract_id, payment_id, due_date)
JOIN appointments AS appointment ON appointment.id = slot.appointment_id
WHERE EXISTS (SELECT 1 FROM contracts WHERE id = slot.contract_id)
ON CONFLICT (id) DO NOTHING;
