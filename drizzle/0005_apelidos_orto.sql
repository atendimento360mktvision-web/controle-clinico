UPDATE patients SET nickname = v.nickname
FROM (VALUES
  ('pat_ana', 'Bia'),
  ('pat_camila', 'Cami'),
  ('pat_diego', 'Diego'),
  ('pat_miguel', 'Miguel'),
  ('pat_serie_02', 'Igor'),
  ('pat_serie_06', 'Marcelo')
) AS v(id, nickname)
WHERE patients.id = v.id AND (patients.nickname IS NULL OR patients.nickname = '');

UPDATE appointments
SET notes = trim(both ' ' FROM coalesce(notes, '') || ' manutenção orto')
WHERE clinic_id = 'clinic_centro'
  AND type <> 'compromisso'
  AND start_at <= now()
  AND coalesce(notes, '') NOT ILIKE '%orto%'
  AND id IN (
    SELECT id FROM appointments
    WHERE clinic_id = 'clinic_centro' AND type <> 'compromisso' AND start_at <= now()
    ORDER BY start_at DESC
    LIMIT 5
  );
