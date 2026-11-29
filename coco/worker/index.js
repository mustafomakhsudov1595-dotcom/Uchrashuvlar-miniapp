import { SHOP, STATUSES } from '../server/config.js';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const clean = (s, n = 500) => String(s ?? '').trim().slice(0, n);
const fmt = (n) => new Intl.NumberFormat('ru-RU').format(n) + " so'm";
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const adminIds = (env) => String(env.ADMIN_IDS || '').split(',').map((s) => Number(s.trim())).filter(Boolean);
const isAdminId = (env, sql, id) =>
  adminIds(env).includes(id) || sql.exec('SELECT 1 FROM admins WHERE user_id = ?', id).toArray().length > 0;
const allAdmins = (env, sql) => [...new Set([...adminIds(env), ...sql.exec('SELECT user_id FROM admins').toArray().map((r) => r.user_id)])];
async function sha(s) { return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); }
async function passwordOk(env, given) {
  if (!env.ADMIN_PASSWORD) return false;
  const [a, b] = await Promise.all([sha(String(given)), sha(env.ADMIN_PASSWORD)]);
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
const base = (env) => String(env.WEBAPP_URL || '').replace(/\/$/, '');

/* ---------- Telegram ---------- */
async function tg(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) console.error('tg', method, j.description);
  return j;
}
const say = (env, chat_id, text, extra = {}) =>
  tg(env, 'sendMessage', { chat_id, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...extra });

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data));
}
async function verifyInitData(env, initData, maxAge = 86400) {
  if (!env.BOT_TOKEN || !initData) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const check = [...params.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = await hmac(new TextEncoder().encode('WebAppData'), env.BOT_TOKEN);
  const calc = hex(await hmac(secret, check));
  if (calc.length !== hash.length) return null;
  let diff = 0;
  for (let i = 0; i < calc.length; i++) diff |= calc.charCodeAt(i) ^ hash.charCodeAt(i);
  if (diff) return null;
  if (Date.now() / 1000 - Number(params.get('auth_date') || 0) > maxAge) return null;
  try { return JSON.parse(params.get('user')); } catch { return null; }
}

/* ---------- Bot ---------- */
function keyboard(env, isAdmin) {
  const rows = [
    [{ text: '🛍 Buyurtma berish', web_app: { url: base(env) + '/' } }],
    [{ text: '📍 Lokatsiya', url: SHOP.location }],
    [{ text: '✈️ Telegram', url: SHOP.telegram }, { text: '📸 Instagram', url: SHOP.instagram }],
  ];
  if (isAdmin) rows.push([{ text: '⚙️ Admin panel', web_app: { url: base(env) + '/admin.html' } }]);
  return { inline_keyboard: rows };
}
const welcome = (name) =>
  `Assalomu alaykum${name ? ', <b>' + esc(name) + '</b>' : ''}! 🎂\n\n<b>COCO</b> — <i>made with love</i>.\n` +
  `Mazali va chiroyli tortlarni shu yerning o'zida buyurtma qiling: pastdagi <b>«Buyurtma berish»</b> tugmasini bosing.\n\n📞 Telefon: ${SHOP.phone}`;

const saveUser = (sql, u) => u && sql.exec('INSERT INTO users (id, name, username, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, username = excluded.username', u.id, u.first_name || '', u.username || '', new Date().toISOString());
async function onMessage(env, m, sql) {
  const text = (m.text || '').trim();
  const id = m.from?.id;
  if (m.chat?.type === 'private') saveUser(sql, m.from);
  const isAdmin = isAdminId(env, sql, id);
  if (text.startsWith('/id')) return say(env, m.chat.id, `Sizning Telegram ID: <code>${id}</code>`);
  if (text.startsWith('/admin')) {
    return say(env, m.chat.id, isAdmin ? '⚙️ Admin panel' : '⚙️ Admin panel (parol kerak bo\'ladi)', { reply_markup: { inline_keyboard: [[{ text: 'Ochish', web_app: { url: base(env) + '/admin.html' } }]] } });
  }
  if (text.startsWith('/start')) {
    // Animatsiyali kirish: videoni bir marta yuklab, keyin file_id bilan yuboramiz (tez va arzon)
    const KEY = 'intro_fid_v1';
    const saved = sql.exec('SELECT value FROM settings WHERE key = ?', KEY).toArray()[0]?.value;
    const r = await tg(env, 'sendAnimation', {
      chat_id: m.chat.id, animation: saved || base(env) + '/img/intro-v1.mp4', width: 720, height: 720, duration: 5,
      caption: welcome(m.from?.first_name), parse_mode: 'HTML', reply_markup: keyboard(env, isAdmin),
    });
    if (r.ok) {
      const fid = r.result?.animation?.file_id || r.result?.document?.file_id;
      if (fid && fid !== saved) sql.exec('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', KEY, fid);
      return;
    }
    if (saved) sql.exec('DELETE FROM settings WHERE key = ?', KEY); // eskirgan file_id bo'lsa qayta yuklash
  }
  const caption = text.startsWith('/start') ? welcome(m.from?.first_name) : 'Buyurtma berish uchun pastdagi tugmani bosing 👇';
  return tg(env, 'sendPhoto', {
    chat_id: m.chat.id, photo: base(env) + '/img/logo.jpg', caption, parse_mode: 'HTML', reply_markup: keyboard(env, isAdmin),
  });
}

const TZ = 'Asia/Tashkent';
// Sana: ofsetli ISO (…Z) bo'lsa Toshkent vaqtiga o'tkaziladi; eski "2026-12-01T18:00" ko'rinishi allaqachon mahalliy hisoblanadi.
function tash(d) {
  if (!d) return null;
  if (!/(Z|[+-]\d\d:?\d\d)$/.test(d) && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(d)) return { date: d.slice(0, 10), time: d.slice(11, 16) };
  const t = new Date(d);
  if (isNaN(t)) return null;
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
const todayStr = (plus = 0) => tash(new Date(Date.now() + plus * 86400e3).toISOString()).date;
const fmtDate = (d) => {
  const t = tash(d);
  if (!t) return d || '';
  const [y, m, dd] = t.date.split('-');
  return `${dd}.${m}.${y} ${t.time}`;
};
const NEXT = { new: ['confirmed', 'cancelled'], awaiting: ['confirmed', 'cancelled'], confirmed: ['ready', 'cancelled'], ready: ['delivered'], delivered: [], cancelled: [] };
const btnLabel = (prev, st) => (prev === 'awaiting' ? { confirmed: "✅ To'lovni tasdiqlash", cancelled: '❌ Rad etish' }[st] : BTN[st]);
const BTN = { confirmed: '✅ Tasdiqlash', ready: '🎂 Tayyor', delivered: '📦 Topshirildi', cancelled: '❌ Bekor qilish' };
const CUSTOMER_MSG = {
  confirmed: 'Buyurtmangiz <b>tasdiqlandi</b> ✅ Tayyorlashni boshlaymiz!',
  ready: 'Buyurtmangiz <b>tayyor</b> 🎂 Olib ketishingiz yoki yetkazilishini kutishingiz mumkin.',
  delivered: 'Buyurtmangiz <b>topshirildi</b> 📦 Yoqimli ishtaha! COCO ni tanlaganingiz uchun rahmat 💛',
  cancelled: 'Buyurtmangiz <b>bekor qilindi</b>. Savollar bo\'lsa: ' + SHOP.phone,
};
const customerMsg = (prev, st) => (prev === 'awaiting'
  ? { confirmed: "To'lovingiz <b>tasdiqlandi</b> ✅ Buyurtma qabul qilindi, tayyorlashni boshlaymiz!", cancelled: "To'lov tasdiqlanmadi, buyurtma <b>bekor qilindi</b>. Savollar bo'lsa: " + SHOP.phone }[st]
  : CUSTOMER_MSG[st]) || '';
// Holatni o'zgartiradi; to'lov kutilayotgan buyurtma tasdiqlansa "to'langan" deb belgilanadi
function applyStatus(sql, row, status) {
  let data = row.data;
  if (row.status === 'awaiting' && status === 'confirmed') {
    try { data = JSON.stringify({ ...JSON.parse(row.data), paid: true }); } catch {}
  }
  sql.exec('UPDATE orders SET status = ?, data = ? WHERE id = ?', status, data, row.id);
  return { ...row, status, data };
}
function adminMarkup(env, id, status) {
  const rows = [];
  const next = NEXT[status] || [];
  if (next.length) rows.push(next.map((st) => ({ text: btnLabel(status, st), callback_data: `o:${id}:${st}` })));
  rows.push([{ text: '⚙️ Admin panel', web_app: { url: base(env) + '/admin.html' } }]);
  return { inline_keyboard: rows };
}
function orderText(o, head) {
  const items = o.items.map((i) => `• ${esc(i.name)}${i.option ? ' (' + esc(i.option) + ')' : ''} × ${i.qty} = ${fmt(i.price * i.qty)}`).join('\n') + (o.fee ? `\n• Yetkazish: ${fmt(o.fee)}` : '') + (o.discount ? `\n• Promokod ${esc(o.promo)}: −${fmt(o.discount)}` : '');
  return (
    `${head} <b>#${o.id}</b> · ${esc(STATUSES[o.status] || '')}\n\n${items}\n\n💰 Jami: <b>${fmt(o.total)}</b>\n` +
    `${o.delivery === 'delivery' ? '🚚 Yetkazib berish' : '🏪 Olib ketish'}\n` +
    (o.payment === 'card' ? (o.paid ? '💳 Karta — to\'langan ✅\n' : '💳 Karta — <b>to\'lov tekshirilishi kerak</b> ⏳\n') : '💵 Naqd pul\n') +
    (o.address ? `📍 ${esc(o.address)}\n` : '') + (o.date ? `🗓 ${fmtDate(o.date)}\n` : '') +
    (o.inscription ? `✍️ Yozuv: «${esc(o.inscription)}»\n` : '') +
    `👤 ${esc(o.name)}\n📞 ${esc(o.phone)}\n` + (o.comment ? `💬 ${esc(o.comment)}\n` : '') + (o.username ? `✈️ @${esc(o.username)}` : '') + (o.guest ? '🌐 Saytdan buyurtma' : '')
  );
}
async function notifyAdmins(env, o, ids) {
  const text = orderText(o, o.status === 'awaiting' ? '💳 Yangi buyurtma (to\'lov kutilmoqda)' : '🆕 Yangi buyurtma');
  const reply_markup = adminMarkup(env, o.id, o.status);
  await Promise.all(ids.map(async (id) => {
    if (o.receipt) {
      const r = await tg(env, 'sendPhoto', { chat_id: id, photo: base(env) + o.receipt, caption: text.slice(0, 1000), parse_mode: 'HTML', reply_markup });
      if (r.ok) return;
    }
    await say(env, id, text, { reply_markup });
  }));
}
async function notifyCancelled(env, o, ids) {
  await Promise.all(ids.map((id) => say(env, id, `⚠️ Mijoz buyurtmani bekor qildi: <b>#${o.id}</b> (${esc(o.name)}, ${esc(o.phone)})`)));
}

// Admin Telegram'dagi tugmani bosganda
async function onCallback(env, q, sql) {
  const m = /^o:(\d+):(\w+)$/.exec(q.data || '');
  const answer = (text) => tg(env, 'answerCallbackQuery', { callback_query_id: q.id, text, show_alert: false });
  if (!m || !isAdminId(env, sql, q.from.id)) return answer('Ruxsat yo\'q');
  const id = +m[1], status = m[2];
  const row = sql.exec('SELECT * FROM orders WHERE id = ?', id).toArray()[0];
  if (!row || !STATUSES[status]) return answer('Topilmadi');
  if (!(NEXT[row.status] || []).includes(status)) return answer('Holat allaqachon o\'zgargan');
  const upd = applyStatus(sql, row, status);
  const o = ord(upd);
  const txt = orderText(o, '📋 Buyurtma');
  const isPhoto = !!q.message?.photo;
  await Promise.all([
    answer(STATUSES[status]),
    q.message && tg(env, isPhoto ? 'editMessageCaption' : 'editMessageText', {
      chat_id: q.message.chat.id, message_id: q.message.message_id, ...(isPhoto ? { caption: txt.slice(0, 1000) } : { text: txt }),
      parse_mode: 'HTML', reply_markup: adminMarkup(env, id, status),
    }),
    row.user_id && say(env, row.user_id, `Buyurtma <b>#${id}</b>\n${customerMsg(row.status, status)}`),
  ]);
}

/* ---------- DB helpers ---------- */
const cat = (r) => ({ id: r.id, name: r.name, sort: r.sort });
const prod = (r) => ({ id: r.id, categoryId: r.category_id, name: r.name, description: r.description || '', price: r.price, active: !!r.active, images: JSON.parse(r.images || '[]'), options: parseOptions(r.options), badge: r.badge || '' });
const ord = (r) => ({ ...JSON.parse(r.data), id: r.id, userId: r.user_id, status: r.status, createdAt: r.created_at });
const RL = new Map(); // yuklashlarni cheklash (xotirada)
const DEFAULTS = { open: true, banner: '', deliveryFee: 0, minLeadHours: 3, hours: '09:00 – 21:00', dailyLimit: 0 };
const getSettings = (sql) => {
  const r = sql.exec("SELECT value FROM settings WHERE key = 'main'").toArray()[0];
  try { return { ...DEFAULTS, ...(r ? JSON.parse(r.value) : {}) }; } catch { return { ...DEFAULTS }; }
};
const parseOptions = (raw) => { try { return JSON.parse(raw || '[]'); } catch { return []; } };
const cleanOptions = (arr) => (Array.isArray(arr) ? arr : []).slice(0, 8)
  .map((o) => ({ label: clean(o.label, 30), price: Math.max(0, Math.round(num(o.price))) })).filter((o) => o.label && o.price > 0);
function calcPromo(sql, raw, subtotal) {
  const code = String(raw || '').trim().toUpperCase().slice(0, 30);
  const r = sql.exec('SELECT * FROM promos WHERE code = ?', code).toArray()[0];
  if (!r || !r.active) return { error: 'Promokod topilmadi' };
  if (r.expires && new Date(r.expires + 'T23:59:59+05:00') < new Date()) return { error: 'Promokod muddati tugagan' };
  if (r.max_uses > 0 && r.uses >= r.max_uses) return { error: 'Promokod limiti tugagan' };
  const discount = r.type === 'percent' ? Math.floor((subtotal * Math.min(100, r.value)) / 100) : Math.min(r.value, subtotal);
  return { code, discount, label: r.type === 'percent' ? `-${r.value}%` : `-${fmt(r.value)}` };
}
const IMG_OK = /^\/(img|uploads)\/[\w.-]+$/;

async function api(req, env, ctx, url, sql) {
  const p = url.pathname, m = req.method;
  const all = (q, ...b) => sql.exec(q, ...b).toArray();
  const first = (q, ...b) => all(q, ...b)[0];
  const run = (q, ...b) => { sql.exec(q, ...b); return first('SELECT last_insert_rowid() id').id; };
  const body = async () => { try { return await req.json(); } catch { return {}; } };
  const resolveItems = (list) => {
    const items = []; let soldOut = '';
    for (const it of Array.isArray(list) ? list.slice(0, 50) : []) {
      const r = first('SELECT * FROM products WHERE id = ? AND active = 1', num(it.id));
      if (!r) continue;
      if (r.badge === 'Tugagan') { soldOut = r.name; continue; }
      const opts = parseOptions(r.options);
      const opt = opts.length ? opts[Math.floor(num(it.opt, 0))] || opts[0] : null;
      items.push({ id: r.id, name: r.name, option: opt?.label || '', price: opt ? opt.price : r.price, qty: Math.min(50, Math.max(1, Math.floor(num(it.qty, 1)))) });
    }
    return { items, soldOut };
  };

  if (p === '/api/shop' && m === 'GET') {
    const [c, pr] = await Promise.all([
      all('SELECT * FROM categories ORDER BY sort, id'),
      all('SELECT * FROM products WHERE active = 1 ORDER BY id'),
    ]);
    return json({ shop: SHOP, settings: getSettings(sql), categories: c.map(cat), products: pr.map(prod) });
  }

  let u = await verifyInitData(env, req.headers.get('x-init-data'));
  // Sayt (Telegram'siz) rejimi: faqat buyurtma va promokod tekshiruvi ruxsat etiladi
  const guestOk = (p === '/api/orders' && m === 'POST') || (p === '/api/receipt' && m === 'POST') || (p === '/api/promo' && m === 'POST');
  if (!u && guestOk) u = { id: 0, guest: true };
  if (!u) return json({ error: 'Telegram orqali oching' }, 401);
  const isAdmin = isAdminId(env, sql, u.id);

  if (p === '/api/me') return json({ id: u.id, isAdmin });

  if (p === '/api/orders' && m === 'POST') {
    const b = await body();
    const recent = first('SELECT COUNT(*) c FROM orders WHERE user_id = ? AND created_at > ?', u.id, new Date(Date.now() - 3600e3).toISOString());
    if (u.guest && recent.c >= 40) return json({ error: "Juda ko'p buyurtma. Birozdan keyin urinib ko'ring" }, 429);
    if (!u.guest && recent.c >= 5) return json({ error: "Juda ko'p buyurtma. Birozdan keyin urinib ko'ring" }, 429);
    const settings = getSettings(sql);
    if (!settings.open) return json({ error: "Hozir buyurtmalar qabul qilinmayapti. Keyinroq urinib ko'ring" }, 400);
    const { items, soldOut } = resolveItems(b.items);
    if (soldOut) return json({ error: `«${soldOut}» hozircha tugagan. Savatdan olib tashlang` }, 400);
    if (!items.length) return json({ error: "Savat bo'sh" }, 400);
    const name = clean(b.name, 80), phone = clean(b.phone, 30);
    if (!name || phone.replace(/\D/g, '').length < 9) return json({ error: "Ism va telefonni to'g'ri kiriting" }, 400);
    if (b.website) return json({ id: 0 }); // bot tuzog'i: odam to'ldirmaydigan maydon
    const digits = phone.replace(/\D/g, '');
    const samePhone = all('SELECT data FROM orders WHERE created_at > ?', new Date(Date.now() - 3600e3).toISOString()).filter((r) => { try { return JSON.parse(r.data).phone.replace(/\D/g, '') === digits; } catch { return false; } }).length;
    if (samePhone >= 3) return json({ error: "Bu raqamdan juda ko'p buyurtma berildi. Qo'ng'iroq qiling: " + SHOP.phone }, 429);
    const delivery = b.delivery === 'delivery' ? 'delivery' : 'pickup';
    const address = clean(b.address, 300);
    if (delivery === 'delivery' && !address) return json({ error: 'Manzilni kiriting' }, 400);
    const when = new Date(clean(b.date, 40));
    const dueDay = tash(clean(b.date, 40))?.date;
    if (isNaN(when)) return json({ error: 'Qachonga kerakligini tanlang' }, 400);
    if (when.getTime() < Date.now() + settings.minLeadHours * 3600e3 - 15 * 60000) return json({ error: `Buyurtma kamida ${settings.minLeadHours} soat oldin berilishi kerak` }, 400);
    if (settings.dailyLimit > 0 && dueDay) {
      const cnt = all("SELECT data, status FROM orders WHERE status != 'cancelled'").filter((r) => tash(JSON.parse(r.data).date)?.date === dueDay).length;
      if (cnt >= settings.dailyLimit) return json({ error: 'Bu kunga buyurtmalar to\'lgan. Boshqa kunni tanlang yoki qo\'ng\'iroq qiling: ' + SHOP.phone }, 400);
    }
    const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
    let promo = null, discount = 0;
    if (clean(b.promo, 30)) {
      const pr = calcPromo(sql, b.promo, subtotal);
      if (pr.error) return json({ error: pr.error }, 400);
      promo = pr.code; discount = pr.discount;
    }
    const fee = delivery === 'delivery' ? settings.deliveryFee : 0;
    const payment = b.payment === 'card' ? 'card' : 'cash';
    let receipt = '';
    if (payment === 'card') {
      receipt = clean(b.receipt, 80);
      if (!/^\/uploads\/rc[\w]+\.(jpg|png|webp)$/.test(receipt) || !first('SELECT 1 FROM uploads WHERE id = ?', receipt.slice(9))) return json({ error: "To'lov chekining rasmini yuklang" }, 400);
    }
    const data = { payment, receipt, paid: false, guest: !!u.guest, promo, discount, inscription: clean(b.inscription, 120), username: u.username || '', items, fee, total: subtotal - discount + fee, name, phone, delivery, address, date: clean(b.date, 40), comment: clean(b.comment, 500) };
    const createdAt = new Date().toISOString();
    const r = await run('INSERT INTO orders (user_id, status, created_at, data) VALUES (?, ?, ?, ?)', u.id, payment === 'card' ? 'awaiting' : 'new', createdAt, JSON.stringify(data));
    if (promo) run('UPDATE promos SET uses = uses + 1 WHERE code = ?', promo);
    if (!u.guest) saveUser(sql, u);
    const order = { ...data, id: r, userId: u.id, status: payment === 'card' ? 'awaiting' : 'new', createdAt };
    if (payment === 'card' && !u.guest) ctx.waitUntil(say(env, u.id, `Buyurtma <b>#${r}</b> qabul qilindi 🙌\nTo'lovingiz tekshirilmoqda — tasdiqlangach xabar beramiz.`));
    ctx.waitUntil(notifyAdmins(env, order, allAdmins(env, sql)));
    return json({ id: order.id });
  }

  if (p === '/api/receipt' && m === 'POST') {
    const type = req.headers.get('content-type') || '';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) return json({ error: 'Faqat JPG, PNG yoki WEBP rasm' }, 400);
    const rk = 'r:' + u.id, now = Date.now();
    const hits = (RL.get(rk) || []).filter((t) => now - t < 3600e3);
    if (hits.length >= (u.guest ? 6 : 12)) return json({ error: "Juda ko'p yuklash. Birozdan keyin urinib ko'ring" }, 429);
    const buf = await req.arrayBuffer();
    if (buf.byteLength > 1_500_000 || buf.byteLength < 200) return json({ error: 'Rasm hajmi 1.5 MB dan oshmasin' }, 400);
    hits.push(now); RL.set(rk, hits);
    const id = 'rc' + hex(crypto.getRandomValues(new Uint8Array(10))) + { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[type];
    run('INSERT INTO uploads (id, type, data) VALUES (?, ?, ?)', id, type, buf);
    return json({ url: '/uploads/' + id });
  }

  if (p === '/api/promo' && m === 'POST') {
    const b = await body();
    const { items } = resolveItems(b.items);
    const sub = items.reduce((t, i) => t + i.price * i.qty, 0);
    const pr = calcPromo(sql, b.code, sub);
    return pr.error ? json({ error: pr.error }, 400) : json({ code: pr.code, discount: pr.discount, label: pr.label });
  }

  let cm;
  if ((cm = p.match(/^\/api\/orders\/(\d+)\/cancel$/)) && m === 'POST') {
    const row = first('SELECT * FROM orders WHERE id = ? AND user_id = ?', +cm[1], u.id);
    if (!row) return json({ error: 'topilmadi' }, 404);
    if (row.status !== 'new' && row.status !== 'awaiting') return json({ error: "Buyurtma allaqachon qabul qilingan. Telefon orqali bog'laning: " + SHOP.phone }, 400);
    run('UPDATE orders SET status = ? WHERE id = ?', 'cancelled', row.id);
    ctx.waitUntil(notifyCancelled(env, ord(row), allAdmins(env, sql)));
    return json({ ok: true });
  }

  if (p === '/api/my-orders' && m === 'GET') {
    const r = await all('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 30', u.id);
    return json(r.map(ord));
  }

  if (p === '/api/admin/login' && m === 'POST') {
    if (isAdmin) return json({ ok: true });
    const now = Date.now();
    const att = first('SELECT * FROM attempts WHERE user_id = ?', u.id);
    if (att && att.until > now) return json({ error: "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring" }, 429);
    if (await passwordOk(env, (await body()).password)) {
      run('INSERT OR IGNORE INTO admins (user_id, created_at) VALUES (?, ?)', u.id, new Date().toISOString());
      run('DELETE FROM attempts WHERE user_id = ?', u.id);
      return json({ ok: true });
    }
    const count = (att?.count || 0) + 1;
    run('INSERT OR REPLACE INTO attempts (user_id, count, until) VALUES (?, ?, ?)', u.id, count >= 5 ? 0 : count, count >= 5 ? now + 15 * 60000 : 0);
    return json({ error: "Parol noto'g'ri" }, 401);
  }

  if (!p.startsWith('/api/admin/')) return json({ error: 'not found' }, 404);
  if (!isAdmin) return json({ error: 'Faqat admin uchun' }, 403);

  if (p === '/api/admin/data' && m === 'GET') {
    const [c, pr, o] = await Promise.all([
      all('SELECT * FROM categories ORDER BY sort, id'),
      all('SELECT * FROM products ORDER BY id'),
      all('SELECT * FROM orders ORDER BY id DESC LIMIT 1000'),
    ]);
    return json({ categories: c.map(cat), products: pr.map(prod), orders: o.map(ord), statuses: STATUSES });
  }

  if (p === '/api/admin/upload' && m === 'POST') {
    const type = req.headers.get('content-type') || '';
    const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[type];
    if (!ext) return json({ error: 'Faqat JPG, PNG yoki WEBP' }, 400);
    const buf = await req.arrayBuffer();
    if (buf.byteLength > 1_500_000) return json({ error: 'Rasm juda katta' }, 400);
    const id = hex(crypto.getRandomValues(new Uint8Array(8))) + ext;
    await run('INSERT INTO uploads (id, type, data) VALUES (?, ?, ?)', id, type, buf);
    return json({ url: '/uploads/' + id });
  }

  let mm;
  if (p === '/api/admin/settings') {
    if (m === 'GET') return json({ ...getSettings(sql), users: first('SELECT COUNT(*) c FROM users').c });
    if (m === 'PUT') {
      const b = await body();
      const cur = getSettings(sql);
      const next = {
        open: b.open !== undefined ? !!b.open : cur.open,
        banner: b.banner !== undefined ? clean(b.banner, 200) : cur.banner,
        deliveryFee: b.deliveryFee !== undefined ? Math.max(0, Math.round(num(b.deliveryFee))) : cur.deliveryFee,
        minLeadHours: b.minLeadHours !== undefined ? Math.min(168, Math.max(0, Math.round(num(b.minLeadHours)))) : cur.minLeadHours,
        hours: b.hours !== undefined ? clean(b.hours, 40) : cur.hours,
        dailyLimit: b.dailyLimit !== undefined ? Math.min(200, Math.max(0, Math.round(num(b.dailyLimit)))) : cur.dailyLimit,
      };
      run("INSERT INTO settings (key, value) VALUES ('main', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(next));
      return json(next);
    }
  }
  // Ommaviy xabar: bir so'rovda 40 tadan (Cloudflare chegarasi), mijoz tomoni takrorlaydi
  if (p === '/api/admin/broadcast' && m === 'POST') {
    const b = await body();
    const text = clean(b.text, 1500);
    if (!text) return json({ error: 'Xabar matnini kiriting' }, 400);
    const offset = Math.max(0, Math.floor(num(b.offset)));
    const total = first('SELECT COUNT(*) c FROM users').c;
    const batch = all('SELECT id FROM users ORDER BY id LIMIT 40 OFFSET ?', offset);
    const res = await Promise.all(batch.map((r) => tg(env, 'sendMessage', { chat_id: r.id, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } }).then((x) => !!x.ok).catch(() => false)));
    return json({ sent: res.filter(Boolean).length, failed: res.filter((x) => !x).length, next: offset + batch.length, total, done: offset + batch.length >= total });
  }

  if (p === '/api/admin/promos') {
    if (m === 'GET') return json(all('SELECT * FROM promos ORDER BY rowid DESC'));
    if (m === 'POST') {
      const b = await body();
      const code = clean(b.code, 30).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      const type = b.type === 'fixed' ? 'fixed' : 'percent';
      const value = Math.round(num(b.value));
      if (!code) return json({ error: 'Kod kiriting (lotin harf va raqam)' }, 400);
      if (value <= 0 || (type === 'percent' && value > 100)) return json({ error: "Chegirma qiymati noto'g'ri" }, 400);
      const exp = /^\d{4}-\d\d-\d\d$/.test(b.expires || '') ? b.expires : null;
      run('INSERT OR REPLACE INTO promos (code, type, value, active, uses, max_uses, expires) VALUES (?, ?, ?, 1, COALESCE((SELECT uses FROM promos WHERE code = ?), 0), ?, ?)', code, type, value, code, Math.max(0, Math.round(num(b.maxUses))), exp);
      return json({ ok: true });
    }
  }
  if ((mm = p.match(/^\/api\/admin\/promos\/([\w-]+)$/))) {
    if (m === 'DELETE') { run('DELETE FROM promos WHERE code = ?', mm[1]); return json({ ok: true }); }
    if (m === 'PUT') { const b = await body(); run('UPDATE promos SET active = ? WHERE code = ?', b.active ? 1 : 0, mm[1]); return json({ ok: true }); }
  }

  if (p === '/api/admin/categories' && m === 'POST') {
    const name = clean((await body()).name, 60);
    if (!name) return json({ error: 'Nom kerak' }, 400);
    const r = await run('INSERT INTO categories (name, sort) VALUES (?, (SELECT COALESCE(MAX(sort),0)+1 FROM categories))', name);
    return json({ id: r, name });
  }
  if ((mm = p.match(/^\/api\/admin\/categories\/(\d+)$/))) {
    const id = +mm[1];
    if (m === 'PUT') {
      const name = clean((await body()).name, 60);
      if (name) await run('UPDATE categories SET name = ? WHERE id = ?', name, id);
      return json({ ok: true });
    }
    if (m === 'DELETE') {
      const n = await first('SELECT COUNT(*) c FROM products WHERE category_id = ?', id);
      if (n.c) return json({ error: "Bu kategoriyada mahsulotlar bor. Avval ularni boshqa kategoriyaga o'tkazing" }, 400);
      await run('DELETE FROM categories WHERE id = ?', id);
      return json({ ok: true });
    }
  }

  const fields = async (b, old = {}) => {
    const cid = num(b.categoryId);
    const okCat = cid && (await first('SELECT id FROM categories WHERE id = ?', cid));
    return {
      category_id: okCat ? cid : old.category_id ?? null,
      name: clean(b.name, 100) || old.name,
      description: b.description !== undefined ? clean(b.description, 1000) : old.description || '',
      price: Math.max(0, Math.round(num(b.price, old.price || 0))) || (cleanOptions(b.options)[0]?.price ?? 0),
      active: b.active !== undefined ? (b.active ? 1 : 0) : old.active ?? 1,
      options: JSON.stringify(b.options !== undefined ? cleanOptions(b.options) : parseOptions(old.options)),
      badge: b.badge !== undefined ? (['Yangi', 'Mashhur', 'Aksiya', 'Tugagan'].includes(b.badge) ? b.badge : '') : old.badge || '',
      images: JSON.stringify(Array.isArray(b.images) ? b.images.filter((x) => typeof x === 'string' && IMG_OK.test(x)).slice(0, 6) : JSON.parse(old.images || '[]')),
    };
  };
  if (p === '/api/admin/products' && m === 'POST') {
    const f = await fields(await body());
    if (!f.name) return json({ error: 'Nom kerak' }, 400);
    const r = await run('INSERT INTO products (category_id, name, description, price, active, images, options, badge) VALUES (?,?,?,?,?,?,?,?)', f.category_id, f.name, f.description, f.price, f.active, f.images, f.options, f.badge);
    return json({ id: r });
  }
  if ((mm = p.match(/^\/api\/admin\/products\/(\d+)$/))) {
    const id = +mm[1];
    const old = await first('SELECT * FROM products WHERE id = ?', id);
    if (!old) return json({ error: 'topilmadi' }, 404);
    if (m === 'PUT') {
      const f = await fields(await body(), old);
      await run('UPDATE products SET category_id=?, name=?, description=?, price=?, active=?, images=?, options=?, badge=? WHERE id=?', f.category_id, f.name, f.description, f.price, f.active, f.images, f.options, f.badge, id);
      return json({ ok: true });
    }
    if (m === 'DELETE') { await run('DELETE FROM products WHERE id = ?', id); return json({ ok: true }); }
  }
  if ((mm = p.match(/^\/api\/admin\/orders\/(\d+)$/)) && m === 'PUT') {
    const id = +mm[1];
    const b = await body();
    const o = await first('SELECT * FROM orders WHERE id = ?', id);
    if (!o || !STATUSES[b.status]) return json({ error: "noto'g'ri" }, 400);
    applyStatus(sql, o, b.status);
    if (o.status !== b.status && o.user_id) ctx.waitUntil(say(env, o.user_id, `Buyurtma <b>#${id}</b>\n${customerMsg(o.status, b.status)}`));
    return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
}

import { DurableObject } from 'cloudflare:workers';
import SCHEMA from './schema.sql';

// Barcha ma'lumotlar bitta Durable Object ichidagi SQLite'da saqlanadi (ketma-ket, poyga holatlarisiz).
export class Store extends DurableObject {
  constructor(state, env) {
    super(state, env);
    this.sql = state.storage.sql;
    state.blockConcurrencyWhile(async () => {
      const has = this.sql.exec("SELECT name FROM sqlite_master WHERE name = 'categories'").toArray().length;
      if (!has) this.sql.exec(SCHEMA);
      const cols = this.sql.exec('PRAGMA table_info(products)').toArray().map((c) => c.name);
      if (!cols.includes('options')) this.sql.exec("ALTER TABLE products ADD COLUMN options TEXT NOT NULL DEFAULT '[]'");
      if (!cols.includes('badge')) this.sql.exec("ALTER TABLE products ADD COLUMN badge TEXT NOT NULL DEFAULT ''");
      this.sql.exec('CREATE TABLE IF NOT EXISTS promos (code TEXT PRIMARY KEY, type TEXT NOT NULL, value INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1, uses INTEGER NOT NULL DEFAULT 0, max_uses INTEGER NOT NULL DEFAULT 0, expires TEXT)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT, username TEXT, created_at TEXT)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS admins (user_id INTEGER PRIMARY KEY, created_at TEXT)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS attempts (user_id INTEGER PRIMARY KEY, count INTEGER, until INTEGER)');
    });
  }
  async fetch(req) {
    const url = new URL(req.url);
    const pending = [];
    const ctx = { waitUntil: (p) => pending.push(p) };
    let res;
    try {
      if (url.pathname.startsWith('/webhook/')) {
        const upd = await req.json();
        if (upd.message) ctx.waitUntil(onMessage(this.env, upd.message, this.sql));
        if (upd.callback_query) ctx.waitUntil(onCallback(this.env, upd.callback_query, this.sql));
        res = new Response('ok');
      } else if (url.pathname.startsWith('/cron/')) {
        ctx.waitUntil(report(this.env, this.sql, url.pathname.slice(6)));
        res = new Response('ok');
      } else if (url.pathname.startsWith('/uploads/')) {
        const r = this.sql.exec('SELECT type, data FROM uploads WHERE id = ?', url.pathname.slice(9)).toArray()[0];
        res = r ? new Response(r.data, { headers: { 'content-type': r.type, 'cache-control': 'public, max-age=31536000, immutable' } }) : new Response('Not found', { status: 404 });
      } else {
        res = await api(req, this.env, ctx, url, this.sql);
      }
    } catch (e) {
      console.error(e);
      res = json({ error: 'server xatosi' }, 500);
    }
    await Promise.allSettled(pending);
    return res;
  }
}

async function report(env, sql, kind) {
  const ids = allAdmins(env, sql);
  if (!ids.length) return;
  const rows = sql.exec("SELECT * FROM orders WHERE status != 'cancelled'").toArray().map(ord);
  const dueOn = (day) => rows.filter((o) => o.status !== 'delivered' && o.status !== 'awaiting' && tash(o.date)?.date === day).sort((a, b) => (tash(a.date).time > tash(b.date).time ? 1 : -1));
  const line = (o) => `• <b>${tash(o.date).time}</b> #${o.id} ${esc(o.name)} — ${o.items.map((i) => esc(i.name) + (i.option ? ' ' + esc(i.option) : '') + ' ×' + i.qty).join(', ')}${o.inscription ? ' ✍️«' + esc(o.inscription) + '»' : ''} · ${o.delivery === 'delivery' ? '🚚' : '🏪'}`;
  const pending = rows.filter((o) => o.status === 'new').length;
  const unpaid = rows.filter((o) => o.status === 'awaiting').length;
  let text;
  if (kind === 'morning') {
    const list = dueOn(todayStr());
    text = `☀️ <b>Xayrli tong! Bugungi buyurtmalar</b> (${list.length})\n\n` + (list.length ? list.map(line).join('\n') : 'Bugunga buyurtma yo\'q.') + (pending ? `\n\n⏳ Tasdiqlanmagan: <b>${pending}</b> ta` : '') + (unpaid ? `\n💳 To'lovi tekshirilmagan: <b>${unpaid}</b> ta` : '');
  } else {
    const today = todayStr();
    const made = rows.filter((o) => o.status !== 'awaiting' && tash(o.createdAt)?.date === today);
    const sum = made.reduce((t, o) => t + o.total, 0);
    const tomorrow = dueOn(todayStr(1));
    text = `🌙 <b>Kun yakuni</b>\n\nBugun kelgan buyurtmalar: <b>${made.length}</b> ta, ${fmt(sum)}\n` + (pending ? `⏳ Tasdiqlanmagan: <b>${pending}</b> ta\n` : '') +
      `\n📅 <b>Ertaga tayyorlanadi</b> (${tomorrow.length})\n` + (tomorrow.length ? tomorrow.map(line).join('\n') : 'Ertaga buyurtma yo\'q.');
  }
  await Promise.all(ids.map((id) => say(env, id, text)));
}

export default {
  async scheduled(event, env) {
    const kind = event.cron === '0 3 * * *' ? 'morning' : 'evening';
    await env.STORE.get(env.STORE.idFromName('main')).fetch('https://do/cron/' + kind, { method: 'POST' });
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/webhook/') && (url.pathname !== '/webhook/' + env.WEBHOOK_SECRET || req.method !== 'POST'))
      return new Response('no', { status: 403 });
    if (/^\/(api|uploads|webhook)\//.test(url.pathname)) {
      const stub = env.STORE.get(env.STORE.idFromName('main'));
      return stub.fetch(req);
    }
    return env.ASSETS.fetch(req);
  },
};
