CREATE TABLE workflow_roles (
  user_id TEXT PRIMARY KEY NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('reporter', 'assistant', 'handler', 'verifier')),
  changed_by TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE role_events (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE tickets (
  id TEXT PRIMARY KEY NOT NULL,
  reporter_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('issue', 'correction')),
  category TEXT NOT NULL CHECK (category IN ('road', 'water', 'school', 'health', 'transport')),
  asset_ref TEXT,
  landmark TEXT NOT NULL,
  description TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('typed', 'dictated', 'assisted')),
  language TEXT NOT NULL CHECK (language IN ('en', 'kn')),
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'acknowledged', 'awaiting_verification', 'reopened', 'verified')),
  revision INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX tickets_reporter_updated ON tickets (reporter_id, updated_at DESC);
--> statement-breakpoint
CREATE INDEX tickets_updated ON tickets (updated_at DESC);
--> statement-breakpoint
CREATE TABLE ticket_events (
  ticket_id TEXT NOT NULL REFERENCES tickets(id),
  revision INTEGER NOT NULL,
  status TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  note TEXT NOT NULL,
  occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (ticket_id, revision)
);
