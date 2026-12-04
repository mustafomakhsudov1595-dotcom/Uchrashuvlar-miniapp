// public/seed/** rasmlarini Cloudflare KV (STATIC) ga yuklaydi.
// Ishga tushirish:  CLOUDFLARE_ACCOUNT_ID=... node scripts/upload-assets.mjs   (wrangler login yoki CLOUDFLARE_API_TOKEN kerak)
import { readFileSync, writeFileSync, readdirSync, statSync, mkdtempSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const toml = readFileSync(join(root, 'wrangler.toml'), 'utf8');
const nsId = toml.match(/binding\s*=\s*"STATIC"\s*\nid\s*=\s*"([0-9a-f]{32})"/)?.[1];
if (!nsId) throw new Error('wrangler.toml da STATIC KV namespace id topilmadi');

const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const entries = walk(join(root, 'public/seed')).map((file) => ({
  key: file.slice(join(root, 'public').length + 1).replaceAll('\\', '/'), // seed/directions/x.jpg
  value: readFileSync(file).toString('base64'),
  base64: true,
  metadata: { ct: MIME[extname(file).toLowerCase()] || 'application/octet-stream' },
}));

const tmp = join(mkdtempSync(join(tmpdir(), 'uza-')), 'bulk.json');
writeFileSync(tmp, JSON.stringify(entries));
console.log(`${entries.length} ta fayl KV ga yuklanmoqda...`);
execFileSync('npx', ['wrangler', 'kv', 'bulk', 'put', tmp, '--namespace-id', nsId, '--remote'], { stdio: 'inherit', cwd: root });
