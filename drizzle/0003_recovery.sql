ALTER TABLE shops ADD COLUMN recovery_hash TEXT;
--> statement-breakpoint
CREATE TABLE snapshots(code TEXT NOT NULL, version INTEGER NOT NULL, workspace TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(code,version));
