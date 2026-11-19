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
