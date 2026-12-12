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