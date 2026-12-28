CREATE TABLE shops(code TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, digest TEXT NOT NULL, workspace TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE sessions(token TEXT PRIMARY KEY, code TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE requests(id TEXT PRIMARY KEY, sender TEXT NOT NULL, recipient TEXT NOT NULL, ticket INTEGER NOT NULL, category TEXT NOT NULL, stage TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE UNIQUE INDEX one_active ON requests(sender,ticket) WHERE stage IN ('Pending','Accepted');
--> statement-breakpoint
CREATE TABLE attempts(bucket TEXT PRIMARY KEY, total INTEGER NOT NULL);
