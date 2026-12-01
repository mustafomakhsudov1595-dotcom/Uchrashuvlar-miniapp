import { DatabaseSync } from 'node:sqlite';
import { SCHEMA, migrate } from './db.js';

export function openDb(file = process.env.DB_FILE || 'yuk.db') {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  migrate(db);
  return db;
}
