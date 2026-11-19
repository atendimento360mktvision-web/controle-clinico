-- Só apt_curva_*. Quem ainda não aconteceu volta para agendado, em horário livre.
-- O passado muda de mistura (falta, atendido, orto) para as quatro linhas oscilarem.

UPDATE appointments AS moved
SET
  start_at = ((anchor.local_day + (moved.start_at AT TIME ZONE 'America/Sao_Paulo')::time) AT TIME ZONE 'America/Sao_Paulo'),
  end_at = ((anchor.local_day + (moved.end_at AT TIME ZONE 'America/Sao_Paulo')::time) AT TIME ZONE 'America/Sao_Paulo'),
  updated_at = now()
FROM (
  SELECT
    substring(id from 'apt_curva_([0-9]+)')::int AS n,
    min((start_at AT TIME ZONE 'America/Sao_Paulo')::date) AS local_day
  FROM appointments
  WHERE id LIKE 'apt_curva_%'
  GROUP BY 1
) AS anchor
WHERE moved.id LIKE 'apt_curva_%'
  AND substring(moved.id from 'apt_curva_([0-9]+)')::int % 4 = 0
  AND anchor.n = substring(moved.id from 'apt_curva_([0-9]+)')::int - 1
  AND (moved.start_at AT TIME ZONE 'America/Sao_Paulo')::date < (now() AT TIME ZONE 'America/Sao_Paulo')::date
  AND anchor.local_day < (now() AT TIME ZONE 'America/Sao_Paulo')::date
  AND (moved.start_at AT TIME ZONE 'America/Sao_Paulo')::date <> anchor.local_day;
--> statement-breakpoint
UPDATE appointments AS appointment
SET
  status = CASE
    WHEN appointment.id LIKE '%\_falta' ESCAPE '\' AND substring(appointment.id from 'apt_curva_([0-9]+)')::int % 3 = 0 THEN 'concluido'
    WHEN appointment.id LIKE '%\_falta' ESCAPE '\' THEN 'faltou'
    WHEN appointment.id LIKE '%\_at3' ESCAPE '\' AND substring(appointment.id from 'apt_curva_([0-9]+)')::int % 2 = 0 THEN 'faltou'
    ELSE 'concluido'
  END,
  notes = CASE
    WHEN appointment.id LIKE '%\_orto' ESCAPE '\' AND substring(appointment.id from 'apt_curva_([0-9]+)')::int % 3 = 1 THEN 'consulta de rotina'
    WHEN appointment.id LIKE '%\_at1' ESCAPE '\' AND substring(appointment.id from 'apt_curva_([0-9]+)')::int % 4 = 1 THEN 'manutenção orto'
    WHEN appointment.id LIKE '%\_orto' ESCAPE '\' THEN 'manutenção orto'
    ELSE 'consulta de rotina'
  END,
  absence_contact = CASE
    WHEN appointment.id LIKE '%\_falta' ESCAPE '\' AND substring(appointment.id from 'apt_curva_([0-9]+)')::int % 3 = 0 THEN NULL
    WHEN appointment.id LIKE '%\_falta' ESCAPE '\' OR (appointment.id LIKE '%\_at3' ESCAPE '\' AND substring(appointment.id from 'apt_curva_([0-9]+)')::int % 2 = 0) THEN 'Contato fictício registrado.'
    ELSE NULL
  END,
  updated_at = now()
WHERE appointment.id LIKE 'apt_curva_%'
  AND (appointment.start_at AT TIME ZONE 'America/Sao_Paulo')::date < (now() AT TIME ZONE 'America/Sao_Paulo')::date;
--> statement-breakpoint
UPDATE budget_items AS item
SET
  status = CASE WHEN appointment.status = 'concluido' THEN 'realizado' ELSE 'em_aberto' END,
  name = CASE WHEN appointment.notes = 'manutenção orto' THEN 'Manutenção ortodôntica' ELSE 'Consulta clínica de rotina' END
FROM appointments AS appointment
WHERE item.id = 'item_' || appointment.id
  AND appointment.id LIKE 'apt_curva_%'
  AND (appointment.start_at AT TIME ZONE 'America/Sao_Paulo')::date < (now() AT TIME ZONE 'America/Sao_Paulo')::date;
--> statement-breakpoint
UPDATE procedure_events AS event
SET
  status = CASE WHEN appointment.status = 'concluido' THEN 'realizado' ELSE 'previsto' END,
  occurred_on = (appointment.start_at AT TIME ZONE 'America/Sao_Paulo')::date
FROM appointments AS appointment
WHERE event.id = 'evt_' || appointment.id
  AND appointment.id LIKE 'apt_curva_%'
  AND (appointment.start_at AT TIME ZONE 'America/Sao_Paulo')::date < (now() AT TIME ZONE 'America/Sao_Paulo')::date;
--> statement-breakpoint
UPDATE contracts AS contract
SET
  start_date = (appointment.start_at AT TIME ZONE 'America/Sao_Paulo')::date,
  end_date = (appointment.start_at AT TIME ZONE 'America/Sao_Paulo')::date + 60
FROM appointments AS appointment
WHERE contract.id = 'ctr_' || appointment.id
  AND appointment.id LIKE 'apt_curva_%'
  AND appointment.status = 'concluido';
--> statement-breakpoint
DO $$
DECLARE
  rec record;
  slot timestamp;
BEGIN
  FOR rec IN
    SELECT appointment.id, appointment.professional_id, appointment.room_id
    FROM appointments AS appointment
    WHERE appointment.id LIKE 'apt_curva_%'
      AND (appointment.start_at AT TIME ZONE 'America/Sao_Paulo')::date >= (now() AT TIME ZONE 'America/Sao_Paulo')::date
      AND (
        appointment.status <> 'agendado'
        OR EXISTS (
          SELECT 1 FROM appointments AS other
          WHERE other.id <> appointment.id
            AND other.status <> 'cancelado'
            AND (other.professional_id = appointment.professional_id OR other.room_id = appointment.room_id)
            AND other.start_at < appointment.end_at
            AND other.end_at > appointment.start_at
        )
        OR EXISTS (
          SELECT 1 FROM agenda_blocks AS block
          WHERE block.professional_id = appointment.professional_id
            AND block.start_at < appointment.end_at
            AND block.end_at > appointment.start_at
        )
      )
    ORDER BY appointment.id
  LOOP
    SELECT candidate.local_start INTO slot
    FROM (
      SELECT span.local_day + make_time(8, 0, 0) + (step.i * interval '30 minutes') AS local_start
      FROM generate_series(0, 20) AS ahead(offset_days)
      CROSS JOIN generate_series(0, 19) AS step(i)
      CROSS JOIN LATERAL (
        SELECT ((now() AT TIME ZONE 'America/Sao_Paulo')::date + ahead.offset_days) AS local_day
      ) AS span
      WHERE EXTRACT(ISODOW FROM span.local_day) < 6
    ) AS candidate
    WHERE NOT EXISTS (
      SELECT 1 FROM appointments AS other
      WHERE other.id <> rec.id
        AND other.status <> 'cancelado'
        AND (other.professional_id = rec.professional_id OR other.room_id = rec.room_id)
        AND other.start_at < ((candidate.local_start + interval '30 minutes') AT TIME ZONE 'America/Sao_Paulo')
        AND other.end_at > (candidate.local_start AT TIME ZONE 'America/Sao_Paulo')
    )
    AND NOT EXISTS (
      SELECT 1 FROM agenda_blocks AS block
      WHERE block.professional_id = rec.professional_id
        AND block.start_at < ((candidate.local_start + interval '30 minutes') AT TIME ZONE 'America/Sao_Paulo')
        AND block.end_at > (candidate.local_start AT TIME ZONE 'America/Sao_Paulo')
    )
    ORDER BY candidate.local_start
    LIMIT 1;

    IF slot IS NOT NULL THEN
      UPDATE appointments
      SET
        status = 'agendado',
        absence_contact = NULL,
        start_at = (slot AT TIME ZONE 'America/Sao_Paulo'),
        end_at = ((slot + interval '30 minutes') AT TIME ZONE 'America/Sao_Paulo'),
        updated_at = now()
      WHERE id = rec.id;
    END IF;
  END LOOP;
END $$;
--> statement-breakpoint
UPDATE budget_items AS item
SET status = 'em_aberto'
FROM appointments AS appointment
WHERE item.id = 'item_' || appointment.id
  AND appointment.id LIKE 'apt_curva_%'
  AND appointment.status = 'agendado';
--> statement-breakpoint
UPDATE procedure_events AS event
SET status = 'previsto'
FROM appointments AS appointment
WHERE event.id = 'evt_' || appointment.id
  AND appointment.id LIKE 'apt_curva_%'
  AND appointment.status = 'agendado';
