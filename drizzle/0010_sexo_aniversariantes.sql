UPDATE patients AS patient
SET sex = slot.sex
FROM (VALUES
  ('pat_bday_10', 'masculino'),
  ('pat_bday_11', 'feminino'),
  ('pat_bday_12', 'masculino'),
  ('pat_bday_13', 'feminino'),
  ('pat_bday_14', 'masculino'),
  ('pat_bday_15', 'feminino'),
  ('pat_bday_16', 'masculino'),
  ('pat_bday_17', 'feminino'),
  ('pat_bday_18', 'feminino'),
  ('pat_bday_19', 'masculino'),
  ('pat_bday_20', 'feminino'),
  ('pat_bday_21', 'masculino'),
  ('pat_bday_22', 'feminino'),
  ('pat_bday_23', 'masculino'),
  ('pat_bday_24', 'feminino'),
  ('pat_bday_25', 'feminino'),
  ('pat_bday_26', 'masculino'),
  ('pat_bday_27', 'feminino'),
  ('pat_bday_28', 'masculino'),
  ('pat_bday_29', 'feminino'),
  ('pat_bday_30', 'masculino'),
  ('pat_bday_01', 'feminino'),
  ('pat_bday_02', 'masculino'),
  ('pat_bday_03', 'feminino'),
  ('pat_bday_04', 'masculino'),
  ('pat_bday_05', 'feminino'),
  ('pat_bday_06', 'masculino'),
  ('pat_bday_07', 'feminino'),
  ('pat_bday_08', 'masculino'),
  ('pat_bday_09', 'feminino')
) AS slot(id, sex)
WHERE patient.id = slot.id
  AND patient.id IN (
    'pat_bday_01', 'pat_bday_02', 'pat_bday_03', 'pat_bday_04', 'pat_bday_05',
    'pat_bday_06', 'pat_bday_07', 'pat_bday_08', 'pat_bday_09', 'pat_bday_10',
    'pat_bday_11', 'pat_bday_12', 'pat_bday_13', 'pat_bday_14', 'pat_bday_15',
    'pat_bday_16', 'pat_bday_17', 'pat_bday_18', 'pat_bday_19', 'pat_bday_20',
    'pat_bday_21', 'pat_bday_22', 'pat_bday_23', 'pat_bday_24', 'pat_bday_25',
    'pat_bday_26', 'pat_bday_27', 'pat_bday_28', 'pat_bday_29', 'pat_bday_30'
  );
