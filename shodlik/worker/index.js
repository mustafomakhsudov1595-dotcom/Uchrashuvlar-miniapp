// Cloudflare Worker: mini ilova + Telegram bot + buyurtma API
// Secrets: BOT_TOKEN, WEBHOOK_SECRET, ADMIN_PIN   ·   KV: KV
import { PRODUCTS, CATEGORIES } from '../src/products.js';
import { MAP_URL, PHONE, SHOP_NAME } from '../src/config.js';

const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + " so'm";
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });

const WHEN = { asap: 'Imkon qadar tez', evening: 'Bugun kechqurun', tomorrow: 'Ertaga' };
const STATUS = {
  new: { t: '🆕 Yangi', u: 'Buyurtmangiz qabul qilindi, tez orada operator bog‘lanadi.' },
  accepted: { t: '✅ Qabul qilindi', u: 'Buyurtmangiz tasdiqlandi va tayyorlanmoqda.' },
  delivering: { t: '🚚 Yo‘lda', u: 'Buyurtmangiz yo‘lga chiqdi / tayyor.' },
  done: { t: '🎉 Yakunlandi', u: 'Buyurtma yakunlandi. Xaridingiz uchun rahmat! 💛' },
  cancelled: { t: '❌ Bekor qilindi', u: 'Afsuski, buyurtma bekor qilindi. Savollar uchun: ' + PHONE },
};

async function tg(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  return r.json();
}

// ---------- Telegram initData tekshiruvi ----------
const enc = new TextEncoder();
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(data)));
}
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
async function verifyInit(env, raw) {
  if (!raw) return null;
  const p = new URLSearchParams(raw); const hash = p.get('hash'); p.delete('hash');
  const check = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = await hmac(enc.encode('WebAppData'), env.BOT_TOKEN);
  if (hex(await hmac(secret, check)) !== hash) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date')) > 7 * 86400) return null;
  try { return JSON.parse(p.get('user')); } catch { return null; }
}

// ---------- Buyurtma ----------
const orderText = (o, forAdmin) =>
  `🛒 <b>Buyurtma #${o.id}</b> ${STATUS[o.status].t}\n\n` +
  o.items.map((i, n) => `${n + 1}. ${esc(i.name)} (${esc(i.size)}) × ${i.q} = ${fmt(i.price * i.q)}`).join('\n') +
  (o.discount ? (o.promo ? `\n\n🎟 Promokod <b>${esc(o.promo)}</b> (−${o.pct}%): −${fmt(o.discount)}` : `\n\n${o.kind === 'total' ? '🏆 Doimiy mijoz chegirmasi' : '🎁 Chegirma'} (−${o.pct}%): −${fmt(o.discount)}`) : '') + `\n\n💰 <b>Jami: ${fmt(o.total)}</b>\n` +
  `🚚 ${o.type === 'pickup' ? 'Olib ketish' : 'Yetkazib berish'} · 💳 ${o.pay === 'card' ? 'Karta' : 'Naqd'}\n` +
  (forAdmin ? `\n👤 ${esc(o.name)}${o.username ? ' (@' + esc(o.username) + ')' : ''}\n📞 ${esc(o.phone)}\n` : '') +
  (o.type === 'delivery' ? `⏰ ${WHEN[o.when || 'asap']}\n📍 ${esc(o.address)}${o.geo ? `\n🗺 https://maps.google.com/?q=${o.geo.lat},${o.geo.lon}` : ''}\n` : '') + (o.note ? `💬 ${esc(o.note)}\n` : '');

const adminKb = (o) => ({ inline_keyboard: [
  [{ text: '✅ Qabul', callback_data: `st:${o.id}:accepted` }, { text: '🚚 Yo‘lda/Tayyor', callback_data: `st:${o.id}:delivering` }],
  [{ text: '🎉 Yakunlash', callback_data: `st:${o.id}:done` }, { text: '❌ Bekor', callback_data: `st:${o.id}:cancelled` }],
  [{ text: '📞 Mijoz: ' + o.phone, callback_data: 'noop' }],
] });

const getAdmins = async (env) => JSON.parse((await env.KV.get('admins')) || '[]');
const getOvr = async (env) => JSON.parse((await env.KV.get('ovr')) || '{}');
const getCats = async (env) => { const c = JSON.parse((await env.KV.get('cats')) || 'null'); return Array.isArray(c) && c.length ? c : CATEGORIES; };
const getCustom = async (env) => JSON.parse((await env.KV.get('custom')) || '[]');
const stat = (f) => (f.startsWith('/') ? f : '/img/' + f);
function mergeProduct(p, o = {}, stock) {
  const x = { ...p };
  if (stock !== undefined) x.stock = stock; else delete x.stock;
  for (const k of ['name', 'cat', 'size', 'desc']) if (o[k]) x[k] = o[k];
  if (o.art) x.art = o.art;
  if (o.price) x.price = o.price;
  x.oldPrice = o.oldPrice || undefined; x.hidden = !!o.hidden;
  const images = Array.isArray(o.images) ? o.images : (p.images || (p.img ? [stat(p.img)] : []));
  x.images = images; if (images[0]) x.img = images[0]; else delete x.img;
  if (!x.img && !x.art) x.art = ['box', '#c9ad6a', '#8a6f3a', String(x.name || '').slice(0, 10), x.size || ''];
  return x;
}
const getStock = async (env) => JSON.parse((await env.KV.get('stock')) || '{}');
const getCatalog = async (env) => { const o = await getOvr(env); const st = await getStock(env); return [...PRODUCTS, ...(await getCustom(env))].map((p) => mergeProduct(p, o[p.id], st[p.id])); };
// Avto-chegirma: xarid summasiga qarab bosqichlar (promokodsiz)
const DEF_AUTO = { enabled: true, tiers: [{ min: 0, pct: 3 }] };
const getAuto = async (env) => JSON.parse((await env.KV.get('autodisc')) || 'null') || DEF_AUTO;
// Summa bo'yicha chegirma. mode 'order': shu buyurtma summasi; mode 'total': mijozning jami xaridi (oldingilari + shu buyurtma)
function calcAuto(cfg, subtotal, spent = 0) {
  if (!cfg?.enabled) return { pct: 0, discount: 0 };
  const t = (cfg.tiers || []).filter((x) => (x.mode === 'total' ? spent + subtotal : subtotal) >= x.min).sort((x, y) => y.pct - x.pct)[0];
  return t ? { pct: t.pct, discount: Math.round((subtotal * t.pct) / 100), mode: t.mode === 'total' ? 'total' : 'order' } : { pct: 0, discount: 0 };
}
async function getSpent(env, uid) { // mijozning bekor qilinmagan buyurtmalari jami
  const v = await env.KV.get('spent:' + uid); if (v !== null) return Number(v) || 0;
  const ids = JSON.parse((await env.KV.get('u:' + uid)) || '[]'); let s = 0;
  for (const id of ids) { const o = JSON.parse((await env.KV.get('o:' + id)) || 'null'); if (o && o.status !== 'cancelled') s += o.total; }
  await env.KV.put('spent:' + uid, String(s)); return s;
}
async function spentAdd(env, uid, delta) { const s = await getSpent(env, uid); await env.KV.put('spent:' + uid, String(Math.max(0, s + delta))); }
async function stockAdd(env, items, sign) { // sign +1 qaytarish, -1 ayirish; faqat sanalayotgan mahsulotlar uchun
  const st = await getStock(env); const low = []; let ch = false;
  for (const i of items) if (st[i.id] !== undefined) { st[i.id] = Math.max(0, st[i.id] + sign * i.q); ch = true; if (sign < 0 && st[i.id] <= 3) low.push([i.name, st[i.id]]); }
  if (ch) await env.KV.put('stock', JSON.stringify(st)); return low;
}
async function saveImages(env, pid, list, prev) {
  const out = [];
  for (const it of (Array.isArray(list) ? list : []).slice(0, 10)) {
    if (typeof it !== 'string') continue;
    if (it.startsWith('/img/') || it.startsWith('/api/img/')) out.push(it);
    else if (it.startsWith('data:image/jpeg;base64,') && it.length < 900000) { const key = `${pid}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; await env.KV.put('img:' + key, it.split(',')[1]); out.push('/api/img/' + key); }
  }
  for (const u of prev || []) if (typeof u === 'string' && u.startsWith('/api/img/') && !out.includes(u)) await env.KV.delete('img:' + u.split('/').pop().split('?')[0]);
  return out;
}
const tashkent = (ts) => new Date(ts + 5 * 3600 * 1000).toISOString().slice(0, 10);

// ---------- Promokodlar ----------
const getPromos = async (env) => JSON.parse((await env.KV.get('promos')) || '{}');
const normCode = (s) => String(s || '').trim().toUpperCase().replace(/\s+/g, '');
const CODE_RE = /^[\p{L}\p{N}_-]{3,20}$/u;
function promoDiscount(promo, items) { // items: {id,price,q,cat}; chegirma faqat tanlangan mahsulotlarga (pids), eski kodlarda kategoriyalarga (cats)
  const eligible = (i) => (promo.pids?.length ? promo.pids.includes(i.id) : promo.cats?.length ? promo.cats.includes(i.cat) : true);
  const base = items.filter(eligible).reduce((s, i) => s + i.price * i.q, 0);
  return { base, discount: Math.round((base * promo.pct) / 100) };
}
async function checkPromo(env, codeRaw, uid, items) {
  const code = normCode(codeRaw); const promos = await getPromos(env); const pr = promos[code];
  if (!code || !pr) return { ok: false, reason: 'notfound' };
  if (!pr.active) return { ok: false, reason: 'inactive' };
  if (pr.exp && Date.now() > pr.exp) return { ok: false, reason: 'expired' };
  if (pr.max && pr.used >= pr.max) return { ok: false, reason: 'limit' };
  if (pr.once && (pr.usedBy || []).includes(uid)) return { ok: false, reason: 'used' };
  const { base, discount } = promoDiscount(pr, items);
  if (!discount) return { ok: false, reason: 'noitems' };
  return { ok: true, code, pct: pr.pct, discount, base, scope: pr.cats?.length ? pr.cats : null, pids: pr.pids?.length ? pr.pids : null };
}
async function promoUse(env, o, delta) { // delta +1 ishlatildi, -1 qaytarildi (buyurtma bekor bo'lsa)
  if (!o.promo) return; const promos = await getPromos(env); const pr = promos[o.promo]; if (!pr) return;
  pr.used = Math.max(0, (pr.used || 0) + delta); pr.usedBy = pr.usedBy || [];
  if (delta > 0) { if (!pr.usedBy.includes(o.uid)) pr.usedBy.push(o.uid); } else pr.usedBy = pr.usedBy.filter((x) => x !== o.uid);
  await env.KV.put('promos', JSON.stringify(promos));
}

async function setStatus(env, id, st) {
  const o = JSON.parse((await env.KV.get('o:' + id)) || 'null'); if (!o || !STATUS[st]) return null;
  const prev = o.status; o.status = st; await env.KV.put('o:' + id, JSON.stringify(o));
  if (st === 'cancelled' && prev !== 'cancelled') { await promoUse(env, o, -1); await stockAdd(env, o.items, +1); await spentAdd(env, o.uid, -o.total); } else if (prev === 'cancelled' && st !== 'cancelled') { await promoUse(env, o, 1); await spentAdd(env, o.uid, o.total); await stockAdd(env, o.items, -1); }
  for (const [c, m] of o.adminMsgs || []) await tg(env, 'editMessageText', { chat_id: c, message_id: m, parse_mode: 'HTML', text: orderText(o, true), reply_markup: adminKb(o) });
  await tg(env, 'sendMessage', { chat_id: o.uid, parse_mode: 'HTML', text: `📦 <b>Buyurtma #${o.id}</b>\n${STATUS[st].t}\n\n${STATUS[st].u}` });
  return o;
}

// Admin kiritish: asosiy parol BIR MARTA ishlaydi (keyin kuyadi); keyingi adminlar — bir martalik taklif kodi bilan.
// Admin bo'lgach Telegram ID eslab qolinadi — parol boshqa so'ralmaydi.
async function registerAdmin(env, uid, code, origin, who = {}) {
  const tries = Number((await env.KV.get('try:' + uid)) || 0);
  if (tries >= 5) return { ok: false, reason: 'locked' };
  code = String(code || '').trim(); let good = false;
  if (code && env.ADMIN_PIN && code === env.ADMIN_PIN) good = true; // asosiy parol: har bir akkaunt BIR MARTA kiritadi, keyin eslab qolinadi
  else if (code && /^[A-Z0-9]{8}$/i.test(code)) { const inv = await env.KV.get('inv:' + code.toUpperCase()); if (inv) { good = true; await env.KV.delete('inv:' + code.toUpperCase()); } }
  if (!good) { await env.KV.put('try:' + uid, String(tries + 1), { expirationTtl: 3600 }); return { ok: false, reason: 'bad' }; }
  await env.KV.delete('try:' + uid);
  const a = await getAdmins(env); if (!a.includes(uid)) a.push(uid); await env.KV.put('admins', JSON.stringify(a));
  const info = JSON.parse((await env.KV.get('adminfo')) || '{}'); info[uid] = { name: str(who.name, 40), username: str(who.username, 40), ts: Date.now() }; await env.KV.put('adminfo', JSON.stringify(info));
  await tg(env, 'setMyCommands', { scope: { type: 'chat', chat_id: uid }, commands: [
    { command: 'yangi', description: 'Yangi buyurtmalar' }, { command: 'stat', description: 'Bugungi statistika' }, { command: 'mahsulotlar', description: 'Mahsulot ID va narxlari' },
    { command: 'admin_yordam', description: 'Admin buyruqlari' }, { command: 'start', description: 'Boshlash' }, { command: 'narxlar', description: 'Narxlar ro‘yxati' }] });
  await tg(env, 'setChatMenuButton', { chat_id: uid, menu_button: { type: 'web_app', text: '🛠 Admin', web_app: { url: origin + '/admin/' } } });
  await tg(env, 'sendMessage', { chat_id: uid, parse_mode: 'HTML', text: '✅ <b>Siz admin sifatida ulandingiz.</b>\n\nEndi parol boshqa so‘ralmaydi. Menyudagi «🛠 Admin» tugmasi orqali admin panelni oching: buyurtmalar, kategoriyalar bo‘yicha mahsulotlar va statistika.\n\nYangi buyurtmalar shu yerga ham keladi.', reply_markup: { inline_keyboard: [[{ text: '🛠 Admin panelni ochish', web_app: { url: origin + '/admin/' } }]] } });
  return { ok: true };
}

async function createOrder(env, user, b) {
  const items = []; const cat = await getCatalog(env);
  for (const r of b.items || []) {
    const p = cat.find((x) => x.id === Number(r.id) && !x.hidden); const q = Math.min(99, Math.max(1, Number(r.q) | 0));
    if (p) items.push({ id: p.id, name: p.name, size: p.size, price: p.price, q, cat: p.cat });
  }
  const name = String(b.name || '').trim().slice(0, 80), phone = String(b.phone || '').trim().slice(0, 25);
  const type = b.type === 'pickup' ? 'pickup' : 'delivery', address = String(b.address || '').trim().slice(0, 200);
  const geo = b.geo && isFinite(b.geo.lat) && isFinite(b.geo.lon) ? { lat: +b.geo.lat, lon: +b.geo.lon } : null;
  if (!items.length || !name || phone.replace(/\D/g, '').length < 9 || (type === 'delivery' && !address && !geo)) return null;
  const stNow = await getStock(env); const short = items.filter((i) => stNow[i.id] !== undefined && i.q > stNow[i.id]).map((i) => ({ id: i.id, name: i.name, left: stNow[i.id] }));
  if (short.length) return { error: 'stock', short };
  const subtotal = items.reduce((s, i) => s + i.price * i.q, 0); const spentSoFar = await getSpent(env, user.id); const auto = calcAuto(await getAuto(env), subtotal, spentSoFar);
  let pm = null; if (b.promo) { pm = await checkPromo(env, b.promo, user.id, items); if (!pm.ok) return { error: 'promo', reason: pm.reason }; if (pm.discount <= auto.discount) pm = null; } // ikkalasi qo'shilmaydi: kattasi qo'llanadi
  const disc = pm ? { promo: pm.code, pct: pm.pct, discount: pm.discount } : auto.discount ? { pct: auto.pct, discount: auto.discount, auto: true, kind: auto.mode } : {};
  const n = Number((await env.KV.get('counter')) || 1000) + 1; await env.KV.put('counter', String(n));
  const o = { id: String(n), uid: user.id, username: user.username || '', name, phone, address, type,
    pay: b.pay === 'card' ? 'card' : 'cash', geo, when: ['asap', 'evening', 'tomorrow'].includes(b.when) ? b.when : 'asap', note: String(b.note || '').slice(0, 300), items,
    subtotal, total: subtotal - (disc.discount || 0), ...disc, status: 'new', ts: Date.now(), adminMsgs: [] };
  if (pm) await promoUse(env, o, 1);
  const low = await stockAdd(env, items, -1); await spentAdd(env, user.id, o.total);
  const key = 'u:' + user.id; const list = JSON.parse((await env.KV.get(key)) || '[]'); list.unshift(o.id);
  await env.KV.put(key, JSON.stringify(list.slice(0, 30)));
  for (const a of await getAdmins(env)) {
    const r = await tg(env, 'sendMessage', { chat_id: a, parse_mode: 'HTML', text: '🔔 <b>YANGI BUYURTMA!</b>\n\n' + orderText(o, true), reply_markup: adminKb(o) });
    if (r.ok) o.adminMsgs.push([a, r.result.message_id]);
  }
  await env.KV.put('o:' + o.id, JSON.stringify(o));
  const idx = JSON.parse((await env.KV.get('idx')) || '[]'); idx.unshift(o.id); await env.KV.put('idx', JSON.stringify(idx.slice(0, 300)));
  await tg(env, 'sendMessage', { chat_id: user.id, parse_mode: 'HTML', text: orderText(o) + '\n' + STATUS.new.u });
  if (low.length) for (const a of await getAdmins(env)) await tg(env, 'sendMessage', { chat_id: a, parse_mode: 'HTML', text: '⚠️ <b>Omborda kam qoldi:</b>\n' + low.map(([n, q]) => `• ${esc(n)} — ${q === 0 ? '<b>TUGADI</b>' : q + ' ta'}`).join('\n') });
  return o;
}

const publicOrder = ({ id, items, total, status, ts, type, pay, address, promo, pct, discount, auto, kind }) => ({ id, items: items.map(({ cat, ...r }) => r), total, status, ts, type, pay, address, promo, pct, discount, auto, kind });

async function api(env, req, url) {
  if (url.pathname === '/api/catalog') { const r = json({ overrides: await getOvr(env), custom: await getCustom(env), cats: await getCats(env), stock: await getStock(env), disc: await getAuto(env) }); r.headers.set('cache-control', 'public, max-age=20'); return r; }
  if (url.pathname.startsWith('/api/img/')) {
    const b64 = await env.KV.get('img:' + url.pathname.split('/').pop()); if (!b64) return new Response('', { status: 404 });
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); return new Response(bin, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
  }
  if (url.pathname === '/api/log' && req.method === 'POST') { // ilova xatolari / qurilma ma'lumoti (diagnostika). Faqat haqiqiy Telegram foydalanuvchisidan
    const u = await verifyInit(env, req.headers.get('x-init-data')); if (!u) return json({ ok: false }, 401);
    const key = 'logrl:' + u.id; const cnt = Number((await env.KV.get(key)) || 0); if (cnt >= 10) return json({ ok: true, skipped: true }); await env.KV.put(key, String(cnt + 1), { expirationTtl: 60 });
    let b = {}; try { b = await req.json(); } catch { /* */ }
    const list = JSON.parse((await env.KV.get('errlog')) || '[]'); const s = (v, n) => String(v ?? '').slice(0, n);
    list.unshift({ ts: new Date().toISOString(), uid: u.id, name: s(u.first_name, 30), kind: s(b.kind, 20), msg: s(b.msg, 400), ua: s(b.ua, 220), url: s(b.url, 40), vw: s(b.vw, 20), extra: s(b.extra, 1800) });
    await env.KV.put('errlog', JSON.stringify(list.slice(0, 60))); return json({ ok: true });
  }
  const user = await verifyInit(env, req.headers.get('x-init-data'));
  if (!user) return json({ error: 'auth' }, 401);
  if (url.pathname.startsWith('/api/admin/')) return adminApi(env, req, url, user);
  if (url.pathname === '/api/spent') return json({ spent: await getSpent(env, user.id) });
  if (url.pathname === '/api/promo' && req.method === 'POST') {
    const b = await req.json(); const cat = await getCatalog(env); const items = [];
    for (const r of b.items || []) { const p = cat.find((x) => x.id === Number(r.id) && !x.hidden); if (p) items.push({ id: p.id, price: p.price, q: Math.min(99, Math.max(1, Number(r.q) | 0)), cat: p.cat }); }
    const c = await checkPromo(env, b.code, user.id, items); return json(c, c.ok ? 200 : 400);
  }
  if (url.pathname === '/api/order' && req.method === 'POST') {
    const o = await createOrder(env, user, await req.json());
    if (o?.error) return json({ error: o.error, reason: o.reason, short: o.short }, 400);
    return o ? json({ ok: true, order: publicOrder(o) }) : json({ error: 'invalid' }, 400);
  }
  if (url.pathname === '/api/cancel' && req.method === 'POST') {
    const { id } = await req.json(); const o = JSON.parse((await env.KV.get('o:' + id)) || 'null');
    if (!o || o.uid !== user.id) return json({ error: 'not found' }, 404);
    if (o.status !== 'new') return json({ error: 'locked' }, 409);
    o.status = 'cancelled'; await env.KV.put('o:' + id, JSON.stringify(o)); await promoUse(env, o, -1); await stockAdd(env, o.items, +1); await spentAdd(env, o.uid, -o.total);
    for (const [c, m] of o.adminMsgs || []) await tg(env, 'editMessageText', { chat_id: c, message_id: m, parse_mode: 'HTML', text: '🚫 <b>MIJOZ BEKOR QILDI</b>\n\n' + orderText(o, true) });
    await tg(env, 'sendMessage', { chat_id: user.id, parse_mode: 'HTML', text: `📦 <b>Buyurtma #${o.id}</b>\n${STATUS.cancelled.t}` });
    return json({ ok: true });
  }
  if (url.pathname === '/api/orders') {
    const ids = JSON.parse((await env.KV.get('u:' + user.id)) || '[]'); const out = [];
    for (const id of ids.slice(0, 15)) { const o = JSON.parse((await env.KV.get('o:' + id)) || 'null'); if (o) out.push(publicOrder(o)); }
    return json({ orders: out });
  }
  return json({ error: 'not found' }, 404);
}

// ---------- Admin API ----------
const str = (v, n) => String(v ?? '').trim().slice(0, n);
async function adminApi(env, req, url, user) {
  const path = url.pathname.replace('/api/admin/', ''); const isAdmin = (await getAdmins(env)).includes(user.id);
  if (path === 'me') return json({ admin: isAdmin, name: user.first_name || '', id: user.id });
  if (path === 'login' && req.method === 'POST') {
    if (isAdmin) return json({ ok: true });
    const r = await registerAdmin(env, user.id, (await req.json()).pin, url.origin, { name: user.first_name, username: user.username }); return json(r, r.ok ? 200 : r.reason === 'locked' ? 429 : 403);
  }
  if (!isAdmin) return json({ error: 'forbidden' }, 403);
  if (path === 'convert' && req.method === 'POST') { // serverda rasm o'girish (HEIC/AVIF/TIFF/WebP/PNG/JPEG -> 800px JPEG)
    if (Number(req.headers.get('content-length') || 0) > 45e6) return json({ error: 'too large' }, 413);
    try {
      const out = await env.IMAGES.input(req.body).transform({ width: 800, height: 800, fit: 'scale-down' }).output({ format: 'image/jpeg', quality: 82 });
      const r = out.response(); return new Response(r.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'no-store' } });
    } catch (e) { return json({ error: 'convert', code: e && e.code, why: String((e && e.message) || e).slice(0, 120) }, 422); }
  }
  const body = req.method === 'POST' ? await req.json() : {};

  if (path === 'invite') { const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join(''); await env.KV.put('inv:' + code, '1', { expirationTtl: 86400 }); return json({ code }); }
  if (path === 'catalog') return json({ products: await getCatalog(env) });
  if (path === 'orders') {
    const idx = JSON.parse((await env.KV.get('idx')) || '[]'); const out = [];
    for (const i of idx.slice(0, 60)) { const o = JSON.parse((await env.KV.get('o:' + i)) || 'null'); if (o) { delete o.adminMsgs; out.push(o); } }
    return json({ orders: out });
  }
  if (path === 'status' && req.method === 'POST') { const o = await setStatus(env, String(body.id), body.status); return o ? json({ ok: true, status: o.status }) : json({ error: 'not found' }, 404); }
  if (path === 'stats') {
    const idx = JSON.parse((await env.KV.get('idx')) || '[]'); const orders = [];
    for (const i of idx.slice(0, 300)) { const o = JSON.parse((await env.KV.get('o:' + i)) || 'null'); if (o) orders.push(o); }
    const days = Array.from({ length: 7 }, (_, k) => tashkent(Date.now() - k * 86400000)); const top = {};
    const per = days.map((d) => { const t = orders.filter((o) => tashkent(o.ts) === d); const ok = t.filter((o) => o.status !== 'cancelled'); ok.forEach((o) => o.items.forEach((i) => { top[i.name] = (top[i.name] || 0) + i.q; }));
      return { d, n: t.length, ok: ok.length, sum: ok.reduce((s, o) => s + o.total, 0), cancelled: t.length - ok.length }; });
    const today = orders.filter((o) => tashkent(o.ts) === days[0]); const by = {}; today.forEach((o) => { by[o.status] = (by[o.status] || 0) + 1; });
    return json({ per, by, top: Object.entries(top).sort((x, y) => y[1] - x[1]).slice(0, 5) });
  }
  if (path === 'product' && req.method === 'POST') {
    const cats = await getCats(env); const id = Number(body.id); const ovr = await getOvr(env); const custom = await getCustom(env); const cust = custom.find((c) => c.id === id);
    const builtin = id > 0 && PRODUCTS.some((x) => x.id === id);
    const setStr = (o, k, v, n) => { const s = str(v, n); if (s) o[k] = s; else delete o[k]; };
    const setStock = async (pid) => { if (body.stock === undefined) return; const st = await getStock(env); const n = body.stock === null || body.stock === '' ? null : Math.max(0, Math.floor(Number(body.stock))); if (n === null || !isFinite(n)) delete st[pid]; else st[pid] = n; await env.KV.put('stock', JSON.stringify(st)); };
    const common = (o) => {
      if (body.price !== undefined) { const n = Number(body.price) | 0; if (n > 0) o.price = n; }
      if (body.oldPrice !== undefined) { const n = Number(body.oldPrice) | 0; if (n > 0) o.oldPrice = n; else delete o.oldPrice; }
      if (body.hidden !== undefined) { if (body.hidden) o.hidden = true; else delete o.hidden; }
    };
    if (builtin || (cust && !body.name)) { // asosiy mahsulot (yoki faqat yashirish/narx): override
      const o = (ovr[id] = ovr[id] || {}); common(o);
      if (builtin) {
        if (body.name !== undefined) setStr(o, 'name', body.name, 80);
        if (body.size !== undefined) setStr(o, 'size', body.size, 30);
        if (body.desc !== undefined) setStr(o, 'desc', body.desc, 300);
        if (body.cat !== undefined && cats.some((c) => c.id === body.cat)) o.cat = body.cat;
        if (body.art !== undefined) { if (Array.isArray(body.art) && body.art.length) o.art = body.art.slice(0, 5).map((x) => str(x, 30)); else delete o.art; }
        if (body.images !== undefined) o.images = await saveImages(env, id, body.images, o.images);
      }
      await env.KV.put('ovr', JSON.stringify(ovr)); await setStock(id); return json({ ok: true });
    }
    let pid = id; if (!pid) pid = Math.max(999, ...custom.map((c) => c.id)) + 1;
    const cat = cats.some((c) => c.id === body.cat) ? body.cat : cats[0].id; const name = str(body.name, 80); const price = Number(body.price) | 0;
    if (!name || price < 1) return json({ error: 'invalid' }, 400);
    const prevImgs = cust?.images || (cust?.img ? [cust.img] : []);
    const images = body.images !== undefined ? await saveImages(env, pid, body.images, prevImgs) : prevImgs;
    const prod = { id: pid, cat, name, size: str(body.size, 30), price, desc: str(body.desc, 300) || name, custom: true, confirmed: true, isNew: !cust, images };
    if (!images.length) prod.art = Array.isArray(body.art) && body.art.length ? body.art.slice(0, 5).map((x) => str(x, 30)) : ['box', '#c9ad6a', '#8a6f3a', name.slice(0, 10), prod.size];
    const o = ovr[pid]; if (o && body.hidden !== undefined) { if (body.hidden) o.hidden = true; else delete o.hidden; await env.KV.put('ovr', JSON.stringify(ovr)); }
    await env.KV.put('custom', JSON.stringify(cust ? custom.map((c) => (c.id === pid ? prod : c)) : [...custom, prod]));
    await setStock(pid); return json({ ok: true, product: prod });
  }
  if (path === 'admins') { const info = JSON.parse((await env.KV.get('adminfo')) || '{}'); return json({ me: user.id, admins: (await getAdmins(env)).map((id) => ({ id, ...(info[id] || {}) })) }); }
  if (path === 'adminremove' && req.method === 'POST') {
    const id = Number(body.id); const list = await getAdmins(env);
    if (id === user.id) return json({ error: 'self' }, 400); if (!list.includes(id)) return json({ error: 'not found' }, 404);
    await env.KV.put('admins', JSON.stringify(list.filter((x) => x !== id)));
    await tg(env, 'deleteMyCommands', { scope: { type: 'chat', chat_id: id } }); await tg(env, 'setChatMenuButton', { chat_id: id, menu_button: { type: 'default' } });
    await tg(env, 'sendMessage', { chat_id: id, text: 'ℹ️ Sizning admin huquqingiz olib tashlandi.' }); return json({ ok: true });
  }
  if (path === 'promos') return json({ promos: Object.values(await getPromos(env)).sort((x, y) => y.ts - x.ts).map(({ usedBy, ...r }) => ({ ...r, users: (usedBy || []).length })) });
  if (path === 'promo' && req.method === 'POST') {
    const code = normCode(body.code); if (!CODE_RE.test(code)) return json({ error: 'code' }, 400);
    const pct = Math.round(Number(body.pct)); if (!(pct >= 1 && pct <= 100)) return json({ error: 'pct' }, 400);
    const cats = await getCats(env); const promos = await getPromos(env); const old = promos[code];
    if (old && body.new) return json({ error: 'exists' }, 409);
    const allIds = new Set((await getCatalog(env)).map((x) => x.id)); const exp = Number(body.exp) > 0 ? Number(body.exp) : 0;
    promos[code] = { code, pct, pids: [...new Set((body.pids || []).map(Number))].filter((id) => allIds.has(id)).slice(0, 300), cats: (body.cats || []).filter((c) => cats.some((x) => x.id === c)).slice(0, 30), max: Math.max(0, Number(body.max) | 0), exp, once: body.once !== false, active: body.active !== false, used: old?.used || 0, usedBy: old?.usedBy || [], ts: old?.ts || Date.now() };
    await env.KV.put('promos', JSON.stringify(promos)); return json({ ok: true });
  }
  if (path === 'promodel' && req.method === 'POST') { const promos = await getPromos(env); delete promos[normCode(body.code)]; await env.KV.put('promos', JSON.stringify(promos)); return json({ ok: true }); }
  if (path === 'addimage' && req.method === 'POST') { // fonda tayyorlangan rasmni keyin qo'shish
    const d = String(body.image || ''); if (!d.startsWith('data:image/jpeg;base64,') || d.length > 900000) return json({ error: 'invalid' }, 400);
    const r = await addImageToProduct(env, Number(body.id), d.split(',')[1]); return json(r, r.ok ? 200 : r.error === 'full' ? 409 : 404);
  }
  if (path === 'imgtarget' && req.method === 'POST') { // rasmlarni bot chatidan qabul qilish uchun mahsulotni belgilash
    const pr = (await getCatalog(env)).find((x) => x.id === Number(body.id)); if (!pr) return json({ error: 'not found' }, 404);
    await env.KV.put('imgt:' + user.id, JSON.stringify({ id: pr.id, ts: Date.now() }), { expirationTtl: 1800 });
    await tg(env, 'sendMessage', { chat_id: user.id, parse_mode: 'HTML', text: `📷 <b>${esc(pr.name)}</b> uchun rasmlarni shu chatga yuboring (jami 10 tagacha, hozir ${pr.images.length} ta).\n\nRasmlarni <b>oddiy rasm</b> sifatida yuboring (fayl emas). Tugagach /tayyor deb yozing.` });
    return json({ ok: true });
  }
  if (path === 'autodisc') {
    if (req.method === 'POST') {
      const tiers = (Array.isArray(body.tiers) ? body.tiers : []).map((t) => ({ min: Math.max(0, Math.floor(Number(t.min) || 0)), pct: Math.round(Number(t.pct)), mode: t.mode === 'total' ? 'total' : 'order' })).filter((t) => t.pct >= 1 && t.pct <= 90).slice(0, 6).sort((x, y) => x.min - y.min);
      const cfg = { enabled: body.enabled !== false && tiers.length > 0, tiers }; await env.KV.put('autodisc', JSON.stringify(cfg)); return json({ ok: true, cfg });
    }
    return json({ cfg: await getAuto(env) });
  }
  if (path === 'cats') return json({ cats: await getCats(env) });
  if (path === 'cat' && req.method === 'POST') { // yangi kategoriya yoki mavjudini tahrirlash
    const cats = [...(await getCats(env))]; const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d);
    const name = str(body.name, 30); if (!name) return json({ error: 'invalid' }, 400);
    const icon = Array.from(String(body.icon || '🛒')).slice(0, 2).join('') || '🛒'; const c = [hex(body.c?.[0], '#f6c453'), hex(body.c?.[1], '#e08a1e')];
    const i = cats.findIndex((x) => x.id === body.id);
    if (i >= 0) cats[i] = { ...cats[i], name, icon, c }; else cats.push({ id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, icon, c, custom: true });
    await env.KV.put('cats', JSON.stringify(cats)); return json({ ok: true, cats });
  }
  if (path === 'catorder' && req.method === 'POST') {
    const cats = await getCats(env); const by = Object.fromEntries(cats.map((c) => [c.id, c])); const order = (body.order || []).filter((id) => by[id]);
    const rest = cats.filter((c) => !order.includes(c.id)); const next = [...order.map((id) => by[id]), ...rest];
    await env.KV.put('cats', JSON.stringify(next)); return json({ ok: true, cats: next });
  }
  const moveAll = async (ids, to) => { // mahsulotlarni kategoriyaga ko'chirish
    const ovr = await getOvr(env); const custom = await getCustom(env); let cc = false;
    for (const id of ids) { if (PRODUCTS.some((p) => p.id === id)) { (ovr[id] = ovr[id] || {}).cat = to; } else { const c = custom.find((x) => x.id === id); if (c) { c.cat = to; cc = true; } } }
    await env.KV.put('ovr', JSON.stringify(ovr)); if (cc) await env.KV.put('custom', JSON.stringify(custom));
  };
  if (path === 'move' && req.method === 'POST') {
    const cats = await getCats(env); if (!cats.some((c) => c.id === body.cat)) return json({ error: 'cat' }, 400);
    await moveAll((body.ids || []).map(Number).filter(Boolean), body.cat); return json({ ok: true });
  }
  if (path === 'catdel' && req.method === 'POST') {
    const cats = await getCats(env); if (cats.length < 2) return json({ error: 'last' }, 400);
    const inCat = (await getCatalog(env)).filter((p) => p.cat === body.id);
    if (inCat.length) { if (!cats.some((c) => c.id === body.moveTo && c.id !== body.id)) return json({ error: 'moveTo' }, 400); await moveAll(inCat.map((p) => p.id), body.moveTo); }
    const next = cats.filter((c) => c.id !== body.id); await env.KV.put('cats', JSON.stringify(next)); return json({ ok: true, cats: next });
  }
  if (path === 'reset' && req.method === 'POST') { // asosiy mahsulotni asl holatiga qaytarish
    const id = Number(body.id); const ovr = await getOvr(env); const o = ovr[id];
    if (o) { await saveImages(env, id, [], o.images); delete ovr[id]; await env.KV.put('ovr', JSON.stringify(ovr)); }
    return json({ ok: true });
  }
  if (path === 'delete' && req.method === 'POST') {
    const id = Number(body.id); if (id < 1000) return json({ error: 'builtin' }, 400);
    const custom = await getCustom(env); const c = custom.find((x) => x.id === id); await saveImages(env, id, [], c?.images || (c?.img ? [c.img] : []));
    await env.KV.put('custom', JSON.stringify(custom.filter((x) => x.id !== id))); return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
}

// ---------- Bot ----------
async function priceParts(env) {
  const cat = (await getCatalog(env)).filter((p) => !p.hidden); const parts = []; let cur = '💰 <b>Narxlar ro‘yxati</b>\n';
  for (const c of await getCats(env)) {
    const items = cat.filter((p) => p.cat === c.id); if (!items.length) continue;
    const block = `\n${c.icon} <b>${c.name}</b>\n` + items.map((p) => `▫️ ${esc(p.name)}${p.size ? ' · ' + esc(p.size) : ''} — <b>${fmt(p.price)}</b>${p.oldPrice ? ' <s>' + fmt(p.oldPrice) + '</s>' : ''}`).join('\n') + '\n';
    if ((cur + block).length > 3700) { parts.push(cur); cur = ''; } cur += block;
  }
  parts.push(cur); return parts;
}
const inlineApp = (app) => ({ inline_keyboard: [[{ text: "🛒 Do'konni ochish", web_app: { url: app } }], [{ text: '📍 Lokatsiya', url: MAP_URL }]] });
const replyKb = (app, admin) => ({ resize_keyboard: true, is_persistent: true, input_field_placeholder: 'Shodlik market', keyboard: [
  [{ text: "🛒 Do'kon", web_app: { url: app } }, { text: '📦 Buyurtmalarim' }],
  [{ text: '💰 Narxlar' }, { text: '📍 Lokatsiya' }],
  [{ text: 'ℹ️ Biz haqimizda' }, { text: '📞 Aloqa' }],
  ...(admin ? [[{ text: '🛠 Admin panel', web_app: { url: app + 'admin/' } }]] : []),
] });

async function myOrders(env, chat, app) {
  const ids = JSON.parse((await env.KV.get('u:' + chat)) || '[]');
  if (!ids.length) return tg(env, 'sendMessage', { chat_id: chat, text: '📦 Hali buyurtmangiz yo‘q.\nDo‘konni ochib birinchi buyurtmangizni bering 👇', reply_markup: inlineApp(app) });
  let t = '📦 <b>Oxirgi buyurtmalaringiz</b>\n\n';
  for (const id of ids.slice(0, 5)) { const o = JSON.parse((await env.KV.get('o:' + id)) || 'null'); if (o) t += `<b>#${o.id}</b> · ${STATUS[o.status].t} · ${fmt(o.total)}\n${esc(o.items.map((i) => i.name + ' ×' + i.q).join(', '))}\n\n`; }
  return tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', text: t, reply_markup: inlineApp(app) });
}

const ADMIN_HELP = '🛠 <b>Admin buyruqlari</b>\n\n/mahsulotlar — ID va narxlar ro‘yxati\n/narx 7 21000 — narxni o‘zgartirish\n/aksiya 7 25000 — eski (chizilgan) narx qo‘yish\n/aksiyaoff 7 — aksiyani o‘chirish\n/yashir 7 — mahsulotni yashirish (tugagan)\n/korsat 7 — qayta ko‘rsatish\n/yangi — yangi buyurtmalar\n/stat — bugungi statistika\n/admin_yordam — shu ro‘yxat';
async function adminCmd(env, chat, raw, text) {
  const [cmd, a1, a2] = raw.split(/\s+/); const c = cmd.toLowerCase().split('@')[0]; const id = Number(a1);
  const send = (t) => tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', text: t });
  const ovr = await getOvr(env); const save = () => env.KV.put('ovr', JSON.stringify(ovr));
  const pr = PRODUCTS.find((p) => p.id === id);
  if (c === '/tayyor') { await env.KV.delete('imgt:' + chat); await send('✅ Tayyor! Rasmlar saqlandi. Admin ilovada ko‘rishingiz mumkin.'); return true; }
  if (c === '/admin_yordam') { await send(ADMIN_HELP); return true; }
  if (c === '/mahsulotlar') {
    const cat = await getCatalog(env); let out = '📋 <b>Mahsulotlar</b> (ID · nom · narx)\n'; const parts = [];
    for (const p of cat) { out += `\n<code>${p.id}</code> ${p.hidden ? '🙈 ' : ''}${esc(p.name)} — ${fmt(p.price)}${p.oldPrice ? ' (eski ' + fmt(p.oldPrice) + ')' : ''}${p.confirmed ? '' : ' ⚠️'}`; if (out.length > 3500) { parts.push(out); out = ''; } }
    parts.push(out + '\n\n⚠️ — taxminiy narx, tekshiring: /narx ID NARX'); for (const t of parts) await send(t); return true;
  }
  if (['/narx', '/aksiya', '/aksiyaoff', '/yashir', '/korsat'].includes(c)) {
    if (!pr) { await send('❓ Bunday ID yo‘q. /mahsulotlar'); return true; }
    const o = (ovr[id] = ovr[id] || {}); const n = Number(String(a2 || '').replace(/\D/g, ''));
    if (c === '/narx') { if (!n) { await send('Namuna: /narx 7 21000'); return true; } o.price = n; }
    if (c === '/aksiya') { if (!n) { await send('Namuna: /aksiya 7 25000 (eski narx)'); return true; } o.oldPrice = n; }
    if (c === '/aksiyaoff') delete o.oldPrice;
    if (c === '/yashir') o.hidden = true;
    if (c === '/korsat') delete o.hidden;
    await save(); const cur = (await getCatalog(env)).find((p) => p.id === id);
    await send(`✅ <b>${esc(pr.name)}</b>\nNarx: ${fmt(cur.price)}${cur.oldPrice ? ' (eski ' + fmt(cur.oldPrice) + ')' : ''}${cur.hidden ? '\n🙈 Yashirilgan' : ''}\n\nIlovada 20 soniya ichida yangilanadi.`); return true;
  }
  if (c === '/yangi' || c === '/stat') {
    const idx = JSON.parse((await env.KV.get('idx')) || '[]'); const orders = [];
    for (const i of idx.slice(0, 60)) { const o = JSON.parse((await env.KV.get('o:' + i)) || 'null'); if (o) orders.push(o); }
    if (c === '/yangi') {
      const nw = orders.filter((o) => o.status === 'new').slice(0, 10);
      if (!nw.length) { await send('✅ Yangi buyurtma yo‘q.'); return true; }
      for (const o of nw) await tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', text: orderText(o, true), reply_markup: adminKb(o) });
      return true;
    }
    const today = tashkent(Date.now()); const t = orders.filter((o) => tashkent(o.ts) === today); const ok = t.filter((o) => o.status !== 'cancelled');
    const by = (s) => t.filter((o) => o.status === s).length;
    await send(`📊 <b>Bugun (${today})</b>\n\nBuyurtmalar: <b>${t.length}</b>\n🆕 Yangi: ${by('new')} · ✅ Qabul: ${by('accepted')} · 🚚 Yo‘lda: ${by('delivering')}\n🎉 Yakunlangan: ${by('done')} · ❌ Bekor: ${by('cancelled')}\n\n💰 Tushum (bekorsiz): <b>${fmt(ok.reduce((s, o) => s + o.total, 0))}</b>`);
    return true;
  }
  return false;
}

async function addImageToProduct(env, pid, b64) { // bitta rasmni (base64 JPEG) mahsulotga qo'shadi
  const pr = (await getCatalog(env)).find((x) => x.id === pid); if (!pr) return { error: 'not found' };
  if (pr.images.length >= 10) return { error: 'full', n: pr.images.length };
  const key = `${pid}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`; await env.KV.put('img:' + key, b64); const url = '/api/img/' + key; const images = [...pr.images, url];
  if (PRODUCTS.some((x) => x.id === pid)) { const ovr = await getOvr(env); (ovr[pid] = ovr[pid] || {}).images = images; await env.KV.put('ovr', JSON.stringify(ovr)); }
  else { const custom = await getCustom(env); const c = custom.find((x) => x.id === pid); if (c) { c.images = images; delete c.art; await env.KV.put('custom', JSON.stringify(custom)); } }
  return { ok: true, n: images.length, name: pr.name };
}

async function handlePhoto(env, chat, msg, origin) {
  const t = JSON.parse((await env.KV.get('imgt:' + chat)) || 'null'); const say = (x) => tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', text: x });
  if (!t) return say('ℹ️ Rasm qaysi mahsulotga qo‘shilishini bilmayman. Admin ilovada mahsulotni oching va «📨 Rasmni bot orqali yuborish» tugmasini bosing.');
  const pr = (await getCatalog(env)).find((x) => x.id === t.id); if (!pr) return say('❌ Mahsulot topilmadi.');
  if (pr.images.length >= 10) return say('⚠️ 10 ta rasm to‘ldi. Ortiqchasi qo‘shilmadi. /tayyor');
  const ph = msg.photo[msg.photo.length - 1]; const f = await tg(env, 'getFile', { file_id: ph.file_id });
  if (!f.ok) return say('❌ Rasmni olib bo‘lmadi, qayta yuboring.');
  const res = await fetch(`https://api.telegram.org/file/bot${env.BOT_TOKEN}/${f.result.file_path}`); if (!res.ok) return say('❌ Rasm yuklanmadi, qayta yuboring.');
  const buf = new Uint8Array(await res.arrayBuffer()); if (buf.length > 3e6) return say('❌ Rasm juda katta.');
  let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  const key = `${t.id}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`; await env.KV.put('img:' + key, btoa(bin)); const url = '/api/img/' + key;
  const images = [...pr.images, url];
  if (PRODUCTS.some((x) => x.id === t.id)) { const ovr = await getOvr(env); (ovr[t.id] = ovr[t.id] || {}).images = images; await env.KV.put('ovr', JSON.stringify(ovr)); }
  else { const custom = await getCustom(env); const c = custom.find((x) => x.id === t.id); if (c) { c.images = images; delete c.art; await env.KV.put('custom', JSON.stringify(custom)); } }
  const kb = { inline_keyboard: [[{ text: '✅ Tayyor', callback_data: 'imgdone' }, { text: '🛠 Admin panel', web_app: { url: origin + '/admin/' } }]] };
  if (msg.media_group_id) { const mk = 'mg:' + msg.media_group_id; if (await env.KV.get(mk)) return null; await env.KV.put(mk, '1', { expirationTtl: 90 }); return tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', reply_markup: kb, text: `📷 Rasmlar qabul qilinmoqda: <b>${esc(pr.name)}</b>\nTugagach «✅ Tayyor» ni bosing.` }); }
  return tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', reply_markup: kb, text: `✅ Rasm qo‘shildi: <b>${esc(pr.name)}</b> (${images.length}/10)${images.length < 10 ? '\nYana yuborishingiz mumkin yoki «✅ Tayyor» ni bosing' : ''}` });
}

async function handle(env, msg, origin) {
  const chat = msg.chat.id, app = origin + '/', name = esc(msg.from?.first_name || "do'stim");
  const raw = (msg.text || '').trim(); const text = raw.toLowerCase().split('@')[0];

  if (text === '/admin' || text.startsWith('/admin ')) {
    if ((await getAdmins(env)).includes(chat)) return tg(env, 'sendMessage', { chat_id: chat, text: '✅ Siz allaqachon adminsiz — parol kerak emas.', reply_markup: { inline_keyboard: [[{ text: '🛠 Admin panel', web_app: { url: origin + '/admin/' } }]] } });
    const r = await registerAdmin(env, chat, raw.split(/\s+/)[1], origin, { name: msg.from?.first_name, username: msg.from?.username });
    if (r.ok) return;
    return tg(env, 'sendMessage', { chat_id: chat, text: r.reason === 'locked' ? '⛔ Juda ko‘p urinish. 1 soatdan keyin qayta urinib ko‘ring.' : '⛔ Noto‘g‘ri yoki ishlatilgan kod.' });
  }
  const admins = await getAdmins(env);
  if (admins.includes(chat) && msg.photo) return handlePhoto(env, chat, msg, origin);
  if (admins.includes(chat) && text.startsWith('/') && (await adminCmd(env, chat, raw, text))) return;
  if (text.startsWith('/start')) {
    await tg(env, 'sendPhoto', { chat_id: chat, photo: origin + '/banner.jpg', parse_mode: 'HTML', reply_markup: replyKb(app, (await getAdmins(env)).includes(chat)),
      caption: `Assalomu alaykum, <b>${name}</b>! 👋\n\n<b>${SHOP_NAME} market</b>ga xush kelibsiz! 🛍\n\n✨ Yog', ichimlik, shirinlik, yangi non va boshqa kundalik mahsulotlar — qulay narxlarda.\n\n🛒 <b>Qanday buyurtma beriladi?</b>\n1️⃣ «Do'kon» tugmasini bosing\n2️⃣ Mahsulotlarni savatga qo'shing\n3️⃣ Manzilingizni yozing — tamom!\n\n📞 ${PHONE}` });
    return tg(env, 'sendMessage', { chat_id: chat, text: 'Boshlash uchun pastdagi tugmani bosing 👇', reply_markup: inlineApp(app) });
  }
  if (text === '/narxlar' || text === '/katalog' || raw === '💰 Narxlar')
{
    const parts = await priceParts(env);
    for (let i = 0; i < parts.length; i++) await tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', text: parts[i] + (i === parts.length - 1 ? '\nBuyurtma berish uchun do‘konni oching 👇' : ''), ...(i === parts.length - 1 ? { reply_markup: inlineApp(app) } : {}) });
    return;
  }
  if (text === '/lokatsiya' || raw === '📍 Lokatsiya')
    return tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', text: `📍 <b>${SHOP_NAME} market</b> lokatsiyasi`, reply_markup: { inline_keyboard: [[{ text: '🗺 Xaritada ochish', url: MAP_URL }]] } });
  if (text === '/aloqa' || raw === '📞 Aloqa')
    return tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', reply_markup: inlineApp(app), text: `📞 <b>Aloqa</b>\n\nTelefon: ${PHONE}\n\nSavol va buyurtmalar uchun qo‘ng‘iroq qiling yoki do‘konni oching.` });
  if (text === '/buyurtmalar' || raw === '📦 Buyurtmalarim') return myOrders(env, chat, app);
  if (text === '/yordam' || raw === 'ℹ️ Biz haqimizda')
    return tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', reply_markup: inlineApp(app), text: `ℹ️ <b>${SHOP_NAME} market</b>\n\nOilangiz uchun kerakli kundalik mahsulotlar bir joyda. Narxlar — ochiq va qulay, buyurtma — bir necha bosishda.\n\n🛒 Katalog · 📦 Buyurtmalar tarixi · 📍 Lokatsiya\n📞 ${PHONE}` });
  return tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', reply_markup: inlineApp(app), text: `Rahmat! 🙏 Mahsulot va narxlarni ko‘rish uchun do‘konni oching yoki ${PHONE} raqamiga qo‘ng‘iroq qiling.` });
}

async function callback(env, cq) {
  const admins = await getAdmins(env);
  if (cq.data === 'noop') return tg(env, 'answerCallbackQuery', { callback_query_id: cq.id });
  if (cq.data === 'imgdone' && admins.includes(cq.from.id)) {
    const t = JSON.parse((await env.KV.get('imgt:' + cq.from.id)) || 'null'); await env.KV.delete('imgt:' + cq.from.id);
    const pr = t && (await getCatalog(env)).find((x) => x.id === t.id);
    await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Tayyor ✅' });
    return tg(env, 'sendMessage', { chat_id: cq.from.id, parse_mode: 'HTML', text: pr ? `✅ <b>${esc(pr.name)}</b> — jami ${pr.images.length} ta rasm. Admin ilovada ko‘rishingiz mumkin.` : '✅ Tayyor.' });
  }
  if (!admins.includes(cq.from.id)) return tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Ruxsat yo‘q', show_alert: true });
  const [, id, st] = cq.data.split(':'); const o = await setStatus(env, id, st);
  if (!o) return tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Topilmadi' });
  return tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: STATUS[st].t });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) return api(env, req, url);
    if (url.pathname !== '/webhook') return env.ASSETS.fetch(req);
    if (req.method !== 'POST' || req.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) return new Response('forbidden', { status: 403 });
    const u = await req.json();
    try {
      if (u.message) await handle(env, u.message, url.origin);
      else if (u.callback_query) await callback(env, u.callback_query);
    } catch (e) { console.log('err', e && e.stack); }
    return new Response('ok');
  },
};
