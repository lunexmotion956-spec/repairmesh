ALTER TABLE shops ADD COLUMN email TEXT;
--> statement-breakpoint
ALTER TABLE shops ADD COLUMN google_sub TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX shop_email ON shops(email COLLATE NOCASE);
--> statement-breakpoint
CREATE UNIQUE INDEX google_identity ON shops(google_sub);
--> statement-breakpoint
ALTER TABLE control ADD COLUMN google_client TEXT;
--> statement-breakpoint
CREATE TABLE google_challenges(nonce TEXT PRIMARY KEY,expires INTEGER NOT NULL);
