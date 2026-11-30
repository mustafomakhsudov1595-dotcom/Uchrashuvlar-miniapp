// dist/ papkasidagi fayllarni bitta Worker ichiga joylaydi (statik fayllarni Worker o'zi beradi).
// Ishlatish: npm run build && node site-worker/gen.mjs && npx wrangler deploy -c site-worker/wrangler.jsonc
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
const root = new URL('../dist', import.meta.url).pathname;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const files = [];
(function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : files.push(p); } })(root);
let out = '';
const map = [];
files.forEach((f, i) => {
  const rel = '/' + relative(root, f).replaceAll('\\', '/');
  out += `import f${i} from '../dist${rel}';\n`;
  map.push(`  ${JSON.stringify(rel)}: [f${i}, ${JSON.stringify(types[extname(f)] || 'application/octet-stream')}]`);
});
out += `\nconst FILES = {\n${map.join(',\n')}\n};\n`;
out += `
export default {
  fetch(req) {
    let p = new URL(req.url).pathname;
    if (p === '/') p = '/index.html';
    const f = FILES[p] || FILES['/index.html'];
    const immutable = p.startsWith('/assets/');
    return new Response(f[0], { headers: { 'Content-Type': f[1], 'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache' } });
  },
};
`;
writeFileSync(new URL('./index.js', import.meta.url), out);
console.log(files.length, 'fayl');
