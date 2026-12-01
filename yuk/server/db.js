export const SCHEMA = `
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tg_id INTEGER UNIQUE,
      phone TEXT UNIQUE, email TEXT UNIQUE, password_hash TEXT,
      name TEXT,
      role TEXT CHECK (role IN ('carrier','dispatcher','shipper')),
      lang TEXT,
      inn TEXT, org TEXT,
      onboarded INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      brand TEXT NOT NULL, year INTEGER, type TEXT, load_side TEXT, plate TEXT
    );
    -- kind: 'cargo' (yuk e'loni) yoki 'transport' (transport e'loni)
    CREATE TABLE IF NOT EXISTS listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL CHECK (kind IN ('cargo','transport')),
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      from_city TEXT NOT NULL, from_country TEXT NOT NULL DEFAULT 'O''zbekiston',
      to_city TEXT NOT NULL, to_country TEXT NOT NULL DEFAULT 'O''zbekiston',
      title TEXT, weight REAL, truck_type TEXT,
      payment TEXT CHECK (payment IN ('full','partial','cash')),
      price REAL, description TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed')),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_listings ON listings (kind, status, id DESC);
    CREATE TABLE IF NOT EXISTS favorites (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      PRIMARY KEY (user_id, listing_id)
    );
    CREATE TABLE IF NOT EXISTS saved_filters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL, from_city TEXT, to_city TEXT, truck_type TEXT
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      to_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      listing_id INTEGER, body TEXT NOT NULL,
      read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id INTEGER UNIQUE NOT NULL, title TEXT,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      autopost INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS group_codes (
      code TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS places (
      k TEXT PRIMARY KEY, lat REAL, lon REAL
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY, value TEXT
    );
    CREATE TABLE IF NOT EXISTS receipts (
      sub_id INTEGER PRIMARY KEY REFERENCES subscriptions(id) ON DELETE CASCADE,
      mime TEXT NOT NULL, b64 TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS ai_budget (
      day TEXT NOT NULL, cat TEXT NOT NULL, neurons REAL NOT NULL DEFAULT 0, PRIMARY KEY (day, cat)
    );
    CREATE TABLE IF NOT EXISTS ai_usage (
      day TEXT NOT NULL, who INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, who)
    );
    CREATE TABLE IF NOT EXISTS ai_memory (
      id INTEGER PRIMARY KEY AUTOINCREMENT, tg_id INTEGER NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL, at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ai_memory ON ai_memory (tg_id, id);
    CREATE TABLE IF NOT EXISTS ai_drafts (
      id TEXT PRIMARY KEY, tg_id INTEGER NOT NULL, data TEXT NOT NULL, at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan_id TEXT NOT NULL, amount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active')),
      starts_at TEXT, ends_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
`;

// Mavjud bazalarga yangi ustunlarni qo'shadi (takroran ishga tushirish xavfsiz).
const MIGRATIONS = [
  'ALTER TABLE users ADD COLUMN surname TEXT',
  'ALTER TABLE users ADD COLUMN referral_code TEXT',
  'ALTER TABLE users ADD COLUMN referred_by INTEGER',
  'ALTER TABLE users ADD COLUMN location TEXT',
  'ALTER TABLE users ADD COLUMN role_request TEXT',
  'ALTER TABLE listings ADD COLUMN dispatcher_id INTEGER',
  'ALTER TABLE listings ADD COLUMN trailer_type TEXT',
  'ALTER TABLE listings ADD COLUMN trailer_capacity REAL',
  'ALTER TABLE vehicles ADD COLUMN trailer_type TEXT',
  'ALTER TABLE vehicles ADD COLUMN trailer_capacity REAL',
  "ALTER TABLE listings ADD COLUMN source TEXT NOT NULL DEFAULT 'app'",
  'ALTER TABLE listings ADD COLUMN source_chat INTEGER',
  'ALTER TABLE listings ADD COLUMN source_msg INTEGER',
  'ALTER TABLE listings ADD COLUMN source_title TEXT',
  'ALTER TABLE listings ADD COLUMN author TEXT',
  'ALTER TABLE listings ADD COLUMN contact TEXT',
  'ALTER TABLE groups ADD COLUMN ingest INTEGER NOT NULL DEFAULT 1',
  "ALTER TABLE groups ADD COLUMN mode TEXT NOT NULL DEFAULT 'auto'",
  'ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0',
  'ALTER TABLE users ADD COLUMN blocked INTEGER NOT NULL DEFAULT 0',
  "ALTER TABLE subscriptions ADD COLUMN pay_state TEXT NOT NULL DEFAULT 'created'",
  'ALTER TABLE subscriptions ADD COLUMN paid_at TEXT',
  'ALTER TABLE subscriptions ADD COLUMN payer_card4 TEXT',
  'ALTER TABLE subscriptions ADD COLUMN reject_reason TEXT',
  'ALTER TABLE subscriptions ADD COLUMN reviewed_by INTEGER',
  'ALTER TABLE subscriptions ADD COLUMN reviewed_at TEXT',
  'ALTER TABLE listings ADD COLUMN distance_km INTEGER',
  'ALTER TABLE listings ADD COLUMN distance_src TEXT',
  'ALTER TABLE listings ADD COLUMN distance_try INTEGER NOT NULL DEFAULT 0',
];
export function migrate(db) {
  for (const sql of MIGRATIONS) {
    try { db.exec(sql); } catch (e) { if (!/duplicate column/i.test(String(e))) throw e; }
  }
  // Bir xabar ikki marta e'lon bo'lib qolmasligi uchun
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_listings_src ON listings (source_chat, source_msg) WHERE source_chat IS NOT NULL');
}
