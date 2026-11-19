INSERT INTO appointments (id, clinic_id, patient_id, professional_id, room_id, start_at, end_at, type, status, notes, absence_contact)
SELECT
  slot.id,
  'clinic_centro',
  'pat_bday_' || lpad(slot.patient_n::text, 2, '0'),
  CASE WHEN slot.n % 2 = 0 THEN 'pro_caio' ELSE 'pro_helena' END,
  'room_1',
  (slot.day + make_time(slot.hour, 0, 0)) AT TIME ZONE 'America/Sao_Paulo',
  (slot.day + make_time(slot.hour, 30, 0)) AT TIME ZONE 'America/Sao_Paulo',
  'procedimento',
  CASE
    WHEN slot.day >= (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN 'agendado'
    WHEN slot.kind = 'falta' THEN 'faltou'
    ELSE 'concluido'
  END,
  CASE WHEN slot.kind = 'orto' THEN 'manutenção orto' ELSE 'consulta de rotina' END,
  CASE
    WHEN slot.kind = 'falta' AND slot.day < (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN 'Contato fictício registrado.'
    ELSE NULL
  END
FROM (
  SELECT
    days.n,
    days.day,
    kind.kind,
    kind.hour,
    'apt_curva_' || lpad(days.n::text, 2, '0') || '_' || kind.kind AS id,
    ((days.n - 1) * 5 + kind.ord) % 30 + 1 AS patient_n
  FROM (
    SELECT day, row_number() OVER (ORDER BY day) AS n
    FROM (
      SELECT series.day::date AS day
      FROM generate_series(
        ((now() AT TIME ZONE 'America/Sao_Paulo')::date - 40),
        (now() AT TIME ZONE 'America/Sao_Paulo')::date,
        interval '1 day'
      ) AS series(day)
      WHERE EXTRACT(ISODOW FROM series.day::date) < 6
      ORDER BY series.day::date DESC
      LIMIT 15
    ) recent
  ) days
  CROSS JOIN (VALUES
    ('at1', 9, 1),
    ('at2', 10, 2),
    ('at3', 11, 3),
    ('orto', 14, 4),
    ('falta', 15, 5)
  ) AS kind(kind, hour, ord)
) slot
WHERE EXISTS (SELECT 1 FROM patients WHERE id = 'pat_bday_' || lpad(slot.patient_n::text, 2, '0'))
  AND EXISTS (SELECT 1 FROM professionals WHERE id = CASE WHEN slot.n % 2 = 0 THEN 'pro_caio' ELSE 'pro_helena' END)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO budgets (id, clinic_id, patient_id, professional_id, number, title, status, valid_until)
SELECT
  'bud_' || appointment.id,
  appointment.clinic_id,
  appointment.patient_id,
  appointment.professional_id,
  94000 + row_number() OVER (ORDER BY appointment.id),
  CASE WHEN appointment.notes = 'manutenção orto' THEN 'Manutenção ortodôntica' ELSE 'Consulta clínica de rotina' END,
  'contratado',
  ((appointment.start_at AT TIME ZONE 'America/Sao_Paulo')::date + 60)
FROM appointments AS appointment
WHERE appointment.id LIKE 'apt_curva_%'
  AND appointment.status = 'concluido'
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO contracts (id, clinic_id, budget_id, patient_id, number, start_date, end_date, total_cents, signed, status)
SELECT
  'ctr_' || appointment.id,
  appointment.clinic_id,
  'bud_' || appointment.id,
  appointment.patient_id,
  94000 + row_number() OVER (ORDER BY appointment.id),
  (appointment.start_at AT TIME ZONE 'America/Sao_Paulo')::date,
  ((appointment.start_at AT TIME ZONE 'America/Sao_Paulo')::date + 60),
  18000,
  true,
  'vigente'
FROM appointments AS appointment
WHERE appointment.id LIKE 'apt_curva_%'
  AND appointment.status = 'concluido'
  AND EXISTS (SELECT 1 FROM budgets WHERE id = 'bud_' || appointment.id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO budget_items (id, budget_id, name, specialty, requires_region, price_cents, status)
SELECT
  'item_' || appointment.id,
  'bud_' || appointment.id,
  CASE WHEN appointment.notes = 'manutenção orto' THEN 'Manutenção ortodôntica' ELSE 'Consulta clínica de rotina' END,
  'odontologia',
  false,
  18000,
  'realizado'
FROM appointments AS appointment
WHERE appointment.id LIKE 'apt_curva_%'
  AND appointment.status = 'concluido'
  AND EXISTS (SELECT 1 FROM budgets WHERE id = 'bud_' || appointment.id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO appointment_procedures (id, appointment_id, budget_item_id, name)
SELECT
  'lnk_' || appointment.id,
  appointment.id,
  'item_' || appointment.id,
  CASE WHEN appointment.notes = 'manutenção orto' THEN 'Manutenção ortodôntica' ELSE 'Consulta clínica de rotina' END
FROM appointments AS appointment
WHERE appointment.id LIKE 'apt_curva_%'
  AND appointment.status = 'concluido'
  AND EXISTS (SELECT 1 FROM budget_items WHERE id = 'item_' || appointment.id)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO procedure_events (id, clinic_id, budget_item_id, appointment_id, professional_id, occurred_on, status, notes)
SELECT
  'evt_' || appointment.id,
  appointment.clinic_id,
  'item_' || appointment.id,
  appointment.id,
  appointment.professional_id,
  (appointment.start_at AT TIME ZONE 'America/Sao_Paulo')::date,
  'realizado',
  'Baixa da consulta de rotina'
FROM appointments AS appointment
WHERE appointment.id LIKE 'apt_curva_%'
  AND appointment.status = 'concluido'
  AND EXISTS (SELECT 1 FROM budget_items WHERE id = 'item_' || appointment.id)
ON CONFLICT (id) DO NOTHING;
