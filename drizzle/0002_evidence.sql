ALTER TABLE tickets ADD COLUMN registration INTEGER NOT NULL DEFAULT 0 CHECK(registration IN (0,1));
--> statement-breakpoint
CREATE TABLE evidence (
  ticket_id TEXT NOT NULL REFERENCES tickets(id),
  revision INTEGER NOT NULL,
  creator TEXT NOT NULL,
  village TEXT NOT NULL,
  source TEXT NOT NULL,
  metadata TEXT NOT NULL,
  photo TEXT NOT NULL,
  digest TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(ticket_id,revision),
  FOREIGN KEY(ticket_id,revision) REFERENCES ticket_events(ticket_id,revision)
);
--> statement-breakpoint
CREATE UNIQUE INDEX original_photo_duplicate ON evidence(creator,village,digest) WHERE revision=0;
--> statement-breakpoint
CREATE TABLE mapped_proposals (
  ticket_id TEXT PRIMARY KEY REFERENCES tickets(id),
  actor_id TEXT NOT NULL,
  note TEXT NOT NULL,
  revision INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE resolution_feedback (
  ticket_id TEXT NOT NULL REFERENCES tickets(id),
  revision INTEGER NOT NULL,
  actor_id TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(ticket_id,revision)
);
