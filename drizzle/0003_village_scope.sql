ALTER TABLE workflow_roles ADD COLUMN village_scope TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(village_scope) AND json_type(village_scope) = 'array');
--> statement-breakpoint
ALTER TABLE role_events ADD COLUMN village_scope TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(village_scope) AND json_type(village_scope) = 'array');
