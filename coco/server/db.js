import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEED } from './config.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const file = path.join(dir, 'db.json');
fs.mkdirSync(path.join(dir, 'uploads'), { recursive: true });

let db;
try {
  db = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch {
  db = { categories: SEED.categories, products: SEED.products, orders: [], seq: { category: 10, product: 10, order: 1000 } };
  save();
}

export function save() {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, file); // yarim yozilgan fayl qolmasligi uchun
}

export const getDb = () => db;
export const next = (key) => ++db.seq[key];
export const uploadsDir = path.join(dir, 'uploads');
