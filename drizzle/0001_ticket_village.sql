ALTER TABLE tickets ADD COLUMN village TEXT NOT NULL DEFAULT 'sadahalli'
  CHECK (village IN ('sadahalli', 'pujanahalli', 'kannamangala', 'kempathimmanahalli', 'doddappanahalli', 'palya', 'yerthiganahalli', 'uganavadi'));
--> statement-breakpoint
CREATE INDEX tickets_village_updated ON tickets (village, updated_at DESC, id DESC);
