CREATE TABLE shoppers (
  uid TEXT PRIMARY KEY, display_name TEXT NOT NULL, email TEXT NOT NULL,
  password_hash TEXT, created INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX local_shopper_email ON shoppers(email) WHERE password_hash IS NOT NULL;
--> statement-breakpoint
CREATE TABLE access_grants (
  digest TEXT PRIMARY KEY, account TEXT NOT NULL, scope TEXT NOT NULL, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX grant_expiry ON access_grants(expires);
--> statement-breakpoint
CREATE TABLE access_attempts (
  identifier TEXT PRIMARY KEY, started INTEGER NOT NULL, attempts INTEGER NOT NULL
);
