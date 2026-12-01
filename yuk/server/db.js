import { DatabaseSync } from 'node:sqlite';

export function openDb(file = process.env.DB_FILE || 'yuk.db') {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tg_id INTEGER UNIQUE NOT NULL,
      name TEXT, phone TEXT,
      role TEXT CHECK (role IN ('dispatcher','driver','broker')),
      inn TEXT, org TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL, plate TEXT NOT NULL, capacity REAL,
      tech_passport TEXT, insurance_until TEXT
    );
    CREATE TABLE IF NOT EXISTS loads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL REFERENCES users(id),
      from_city TEXT NOT NULL, to_city TEXT NOT NULL,
      weight REAL, truck_type TEXT, price REAL, commission REAL, description TEXT,
      status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open','assigned','in_transit','delivered','cancelled')),
      driver_id INTEGER REFERENCES users(id),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      load_id INTEGER NOT NULL REFERENCES loads(id) ON DELETE CASCADE,
      driver_id INTEGER NOT NULL REFERENCES users(id),
      price REAL NOT NULL, comment TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (load_id, driver_id)
    );
  `);
  return db;
}
