ALTER TABLE shops ADD COLUMN status TEXT NOT NULL DEFAULT 'Active';
--> statement-breakpoint
ALTER TABLE shops ADD COLUMN plan TEXT NOT NULL DEFAULT 'Free';
--> statement-breakpoint
CREATE TABLE control(singleton INTEGER PRIMARY KEY CHECK(singleton=1), owner_id TEXT NOT NULL, registration TEXT NOT NULL DEFAULT 'Open');
--> statement-breakpoint
CREATE TABLE audit(id INTEGER PRIMARY KEY, happened INTEGER NOT NULL, subject TEXT NOT NULL, action TEXT NOT NULL, value TEXT NOT NULL);
