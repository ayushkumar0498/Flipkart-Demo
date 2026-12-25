CREATE TABLE settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE products (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category TEXT NOT NULL,
  description TEXT NOT NULL, image TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>0),
  mrp INTEGER NOT NULL CHECK(mrp>=price), stock INTEGER NOT NULL CHECK(stock>=0),
  stars REAL DEFAULT 0, votes INTEGER DEFAULT 0, featured INTEGER DEFAULT 0,
  active INTEGER DEFAULT 1, revision INTEGER DEFAULT 0
);
CREATE TABLE baskets (
  uid TEXT NOT NULL, product INTEGER NOT NULL REFERENCES products(id),
  qty INTEGER DEFAULT 0, saved INTEGER DEFAULT 0, PRIMARY KEY(uid,product)
);
CREATE TABLE orders (
  id TEXT PRIMARY KEY, uid TEXT NOT NULL, created INTEGER NOT NULL,
  items TEXT NOT NULL, address TEXT NOT NULL, total INTEGER NOT NULL, discount INTEGER NOT NULL,
  method TEXT NOT NULL, status TEXT NOT NULL, gateway TEXT UNIQUE, payment TEXT UNIQUE,
  signature TEXT, fromCart INTEGER NOT NULL, attempt TEXT NOT NULL, UNIQUE(uid, attempt)
);
CREATE INDEX order_history ON orders(uid,created);
CREATE TABLE shoppers (
  uid TEXT PRIMARY KEY, display_name TEXT NOT NULL, email TEXT NOT NULL,
  password_hash TEXT, created INTEGER NOT NULL
);
CREATE UNIQUE INDEX local_shopper_email ON shoppers(email) WHERE password_hash IS NOT NULL;
CREATE TABLE access_grants (
  digest TEXT PRIMARY KEY, account TEXT NOT NULL, scope TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX grant_expiry ON access_grants(expires);
CREATE TABLE access_attempts (
  identifier TEXT PRIMARY KEY, started INTEGER NOT NULL, attempts INTEGER NOT NULL
);
ALTER TABLE products ADD COLUMN gallery TEXT NOT NULL DEFAULT '[]';
