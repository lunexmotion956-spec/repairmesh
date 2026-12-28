ALTER TABLE shops ADD COLUMN feed_revision INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE shops ADD COLUMN feed_pending INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE tracking ADD COLUMN shared INTEGER NOT NULL DEFAULT 0;
