INSERT INTO appointments (id, clinic_id, patient_id, professional_id, room_id, start_at, end_at, type, status, notes)
SELECT v.id, 'clinic_centro', 'pat_ana', 'pro_helena', 'room_1', v.start_at, v.start_at + interval '30 minutes', 'procedimento', 'concluido', 'manutenção orto'
FROM (VALUES
  ('apt_orto_01', now() - interval '1 day'),
  ('apt_orto_02', now() - interval '2 days'),
  ('apt_orto_03', now() - interval '3 days'),
  ('apt_orto_04', now() - interval '4 days'),
  ('apt_orto_05', now() - interval '5 days'),
  ('apt_orto_06', now() - interval '6 days'),
  ('apt_orto_07', now() - interval '7 days'),
  ('apt_orto_08', now() - interval '8 days')
) AS v(id, start_at)
WHERE EXISTS (SELECT 1 FROM patients WHERE id = 'pat_ana')
  AND EXISTS (SELECT 1 FROM professionals WHERE id = 'pro_helena')
ON CONFLICT (id) DO NOTHING;
