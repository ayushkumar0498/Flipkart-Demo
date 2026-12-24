CREATE TABLE settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE products (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category TEXT NOT NULL,
  description TEXT NOT NULL, image TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>0),
  mrp INTEGER NOT NULL CHECK(mrp>=price), stock INTEGER NOT NULL CHECK(stock>=0),
  stars REAL DEFAULT 0, votes INTEGER DEFAULT 0, featured INTEGER DEFAULT 0,
  active INTEGER DEFAULT 1, revision INTEGER DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE baskets (
  uid TEXT NOT NULL, product INTEGER NOT NULL REFERENCES products(id),
  qty INTEGER DEFAULT 0, saved INTEGER DEFAULT 0, PRIMARY KEY(uid,product)
);
--> statement-breakpoint
CREATE TABLE orders (
  id TEXT PRIMARY KEY, uid TEXT NOT NULL, created INTEGER NOT NULL,
  items TEXT NOT NULL, address TEXT NOT NULL, total INTEGER NOT NULL, discount INTEGER NOT NULL,
  method TEXT NOT NULL, status TEXT NOT NULL, gateway TEXT UNIQUE, payment TEXT UNIQUE,
  signature TEXT, fromCart INTEGER NOT NULL, attempt TEXT NOT NULL, UNIQUE(uid, attempt)
);
--> statement-breakpoint
CREATE INDEX order_history ON orders(uid,created);
