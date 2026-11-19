CREATE OR REPLACE FUNCTION chart_from_id(input text) RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  h bigint := 0;
  i int;
BEGIN
  IF input IS NULL THEN
    RETURN '100000';
  END IF;
  FOR i IN 1..length(input) LOOP
    h := (h * 33 + ascii(substr(input, i, 1))) % 4294967296;
  END LOOP;
  RETURN lpad((100000 + (h % 900000))::text, 6, '0');
END;
$$;

UPDATE patients
SET chart_number = chart_from_id(id)
WHERE chart_number IS NULL OR chart_number = '' OR chart_number = '000000';
