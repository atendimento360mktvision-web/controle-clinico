ALTER TABLE professionals ADD COLUMN IF NOT EXISTS commission_percent integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS color text NOT NULL DEFAULT '#2267B8';
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS equipment text NOT NULL DEFAULT '';
--> statement-breakpoint
UPDATE professionals SET commission_percent = 30 WHERE id = 'pro_helena' AND commission_percent = 0;
--> statement-breakpoint
UPDATE professionals SET commission_percent = 25 WHERE id = 'pro_caio' AND commission_percent = 0;
--> statement-breakpoint
UPDATE professionals SET commission_percent = 20 WHERE id = 'pro_livia' AND commission_percent = 0;
--> statement-breakpoint
UPDATE rooms SET color = '#2267B8', equipment = 'Cadeira, fotopolimerizador e raio-x' WHERE id = 'room_1' AND equipment = '';
--> statement-breakpoint
UPDATE rooms SET color = '#3BAC4D', equipment = 'Cadeira e ultrassom' WHERE id = 'room_2' AND equipment = '';
--> statement-breakpoint
UPDATE rooms SET color = '#7A4E8A', equipment = 'Maca e vapor de ozônio' WHERE id = 'room_estetica' AND equipment = '';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS clinic_lists (
  id text PRIMARY KEY,
  clinic_id text NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  kind text NOT NULL,
  name text NOT NULL,
  detail text NOT NULL DEFAULT '',
  color text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);