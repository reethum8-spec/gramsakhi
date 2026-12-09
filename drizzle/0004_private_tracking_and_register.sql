CREATE TABLE assisted_tracking (
  ticket_id TEXT PRIMARY KEY REFERENCES tickets(id),
  code_hash TEXT NOT NULL CHECK (length(code_hash) = 64)
);
--> statement-breakpoint
CREATE TABLE asset_register_versions (
  asset_id TEXT NOT NULL REFERENCES tickets(id),
  revision INTEGER NOT NULL,
  village TEXT NOT NULL,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  location TEXT NOT NULL CHECK (json_type(location) = 'object'),
  reviewed_by TEXT NOT NULL,
  review_note TEXT NOT NULL,
  reviewed_at TEXT NOT NULL,
  PRIMARY KEY (asset_id, revision),
  FOREIGN KEY (asset_id, revision) REFERENCES ticket_events(ticket_id, revision)
);
--> statement-breakpoint
CREATE INDEX asset_register_village ON asset_register_versions (village, reviewed_at DESC);
--> statement-breakpoint
CREATE VIEW approved_asset_snapshots AS
SELECT p.ticket_id AS asset_id, p.revision, t.village, t.category, t.landmark AS name,
       json_extract(e.metadata, '$.location') AS location,
       p.actor_id AS reviewed_by, p.note AS review_note, p.created_at AS reviewed_at
FROM mapped_proposals p
JOIN tickets t ON t.id = p.ticket_id
JOIN evidence e ON e.ticket_id = t.id AND e.revision = 0
WHERE json_type(e.metadata, '$.location') = 'object';
--> statement-breakpoint
CREATE VIEW readable_asset_register AS
SELECT * FROM asset_register_versions
UNION ALL
SELECT s.* FROM approved_asset_snapshots s
WHERE NOT EXISTS (SELECT 1 FROM asset_register_versions a
  WHERE a.asset_id = s.asset_id AND a.revision = s.revision);
--> statement-breakpoint
CREATE TRIGGER asset_register_create AFTER INSERT ON mapped_proposals
BEGIN
  INSERT INTO asset_register_versions
  SELECT * FROM approved_asset_snapshots WHERE asset_id = NEW.ticket_id;
END;
--> statement-breakpoint
CREATE TRIGGER asset_register_archive BEFORE UPDATE OF revision ON mapped_proposals
WHEN OLD.revision <> NEW.revision
BEGIN
  INSERT INTO asset_register_versions
  SELECT * FROM approved_asset_snapshots WHERE asset_id = OLD.ticket_id
    AND NOT EXISTS (SELECT 1 FROM asset_register_versions
      WHERE asset_id = OLD.ticket_id AND revision = OLD.revision);
END;
--> statement-breakpoint
CREATE TRIGGER asset_register_revise AFTER UPDATE OF revision ON mapped_proposals
WHEN OLD.revision <> NEW.revision
BEGIN
  INSERT INTO asset_register_versions
  SELECT * FROM approved_asset_snapshots WHERE asset_id = NEW.ticket_id;
END;
