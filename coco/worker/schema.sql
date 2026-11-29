CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY AUTOINCREMENT, category_id INTEGER, name TEXT NOT NULL, description TEXT DEFAULT '', price INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, images TEXT NOT NULL DEFAULT '[]');
CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, status TEXT NOT NULL, created_at TEXT NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS uploads (id TEXT PRIMARY KEY, type TEXT NOT NULL, data BLOB NOT NULL);
INSERT INTO categories (id, name, sort) VALUES (1, 'Tug''ilgan kun tortlari', 1), (2, 'Oq tortlar', 2);
INSERT INTO products (id, category_id, name, description, price, active, images) VALUES
 (1, 1, 'Sofia — Happy Birthday', 'Qizlar uchun Sofia the First uslubidagi tort: toj, qasr, shar va kapalaklar bilan bezatilgan. Ismni yozib beramiz.', 220000, 1, '["/img/sofia-1.jpg","/img/sofia-2.jpg"]'),
 (2, 2, 'Oq tort', 'Mayin oq krem, atirgullar va qizil lenta bilan bezatilgan klassik tort. Bayram va sovg''a uchun.', 200000, 1, '["/img/oq-1.jpg","/img/oq-2.jpg"]');
INSERT INTO orders (id, user_id, status, created_at, data) VALUES (1000, 0, 'cancelled', '2000-01-01T00:00:00Z', '{}');
DELETE FROM orders WHERE id = 1000;
