// Eski Cloudflare hisobidagi bazani yangisiga ko'chiradi (bir martalik).
// Ishlatish: OLD_URL=... OLD_KEY=... NEW_URL=... NEW_KEY=... node scripts/move-data.mjs
// Id'lar to'qnashmasligi uchun eski id'lar siljitiladi; foydalanuvchilar tg_id/telefon/email bo'yicha mavjudlari bilan birlashtiriladi.
const { OLD_URL, OLD_KEY, NEW_URL, NEW_KEY } = process.env;
if (!OLD_URL || !OLD_KEY || !NEW_URL || !NEW_KEY) { console.error('OLD_URL, OLD_KEY, NEW_URL, NEW_KEY kerak'); process.exit(1); }
const call = async (base, key, path, body) => {
  const r = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { 'x-diag-key': key, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); try { return JSON.parse(t); } catch { throw new Error(`${path}: ${r.status} ${t.slice(0, 120)}`); }
};
const OFF = { groups: 100000, users: 100000, vehicles: 100000, listings: 1000000, subscriptions: 100000, messages: 1000000, saved_filters: 100000 };
const FK = { owner_id: 'users', user_id: 'users', dispatcher_id: 'users', from_id: 'users', to_id: 'users', referred_by: 'users', listing_id: 'listings', sub_id: 'subscriptions' };
const dump = async (t) => { const out = []; let after = 0, cols = [], fks = []; for (;;) { const r = await call(OLD_URL, OLD_KEY, `/diag/dump?table=${t}&after=${after}&limit=${t === 'receipts' ? 5 : 200}`); if (r.error) throw new Error(`${t}: ${r.error}`); cols = r.cols; fks = r.fks; out.push(...r.rows); if (!r.rows.length) break; after = r.rows.at(-1)._r; } return { rows: out, cols, fks }; };
const load = async (t, rows) => { let n = 0; for (let i = 0; i < rows.length; i += (t === 'receipts' ? 3 : 100)) n += (await call(NEW_URL, NEW_KEY, '/diag/load', { table: t, rows: rows.slice(i, i + (t === 'receipts' ? 3 : 100)) })).inserted || 0; return n; };

const map = { users: new Map(), listings: new Map(), subscriptions: new Map() };
const shift = (t, id) => (id == null ? id : id + (OFF[t] || 0));
const fix = (t, row) => {
  const r = { ...row }; delete r._r;
  if (OFF[t] && r.id != null) { r.id = shift(t, r.id); }
  for (const [c, parent] of Object.entries(FK)) if (c in r && r[c] != null) { const m = map[parent].get(row[c]); r[c] = m ?? shift(parent, row[c]); }
  return r;
};

// 1) foydalanuvchilar: mavjudlari bilan birlashtirish
const ou = await dump('users');
const newUsers = []; { let after = 0; for (;;) { const r = await call(NEW_URL, NEW_KEY, `/diag/dump?table=users&after=${after}&limit=200`); newUsers.push(...r.rows); if (!r.rows.length) break; after = r.rows.at(-1)._r; } }
const find = (u) => newUsers.find((x) => (u.tg_id != null && x.tg_id === u.tg_id) || (u.phone && x.phone === u.phone) || (u.email && x.email === u.email));
const toInsert = [];
for (const u of ou.rows) {
  const ex = find(u);
  if (ex) {
    map.users.set(u.id, ex.id);
    await call(NEW_URL, NEW_KEY, '/diag/fill-user', { id: ex.id, fields: Object.fromEntries(['phone', 'email', 'password_hash', 'name', 'surname', 'role', 'inn', 'org', 'onboarded', 'is_admin', 'referral_code'].filter((k) => u[k] != null).map((k) => [k, u[k]])) });
  } else { map.users.set(u.id, shift('users', u.id)); toInsert.push(u); }
}
console.log('users: eski', ou.rows.length, '| birlashtirildi', ou.rows.length - toInsert.length, '| yangi qo\'shiladi', toInsert.length);
const ins = await load('users', toInsert.map((u) => fix('users', u)));
console.log('users qo\'shildi:', ins);

// 2) qolgan jadvallar (tartib bilan; id xaritalari to'ldiriladi)
for (const t of ['vehicles', 'listings', 'subscriptions', 'receipts', 'favorites', 'messages', 'saved_filters', 'listing_events', 'groups', 'settings', 'places']) {
  const d = await dump(t);
  if (t === 'listings') for (const r of d.rows) map.listings.set(r.id, shift('listings', r.id));
  if (t === 'subscriptions') for (const r of d.rows) map.subscriptions.set(r.id, shift('subscriptions', r.id));
  let rows = d.rows;
  if (t === 'settings') rows = rows.filter((r) => !String(r.key).startsWith('fix_'));
  const n = await load(t, rows.map((r) => fix(t, r)));
  console.log(`${t}: eski ${d.rows.length} → yangi bazaga ${n} ta qo'shildi`);
}
console.log('TAYYOR');
