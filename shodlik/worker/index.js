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
  `\n\n💰 <b>Jami: ${fmt(o.total)}</b>\n` +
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
const getCatalog = async (env) => { const o = await getOvr(env); return PRODUCTS.map((p) => ({ ...p, ...(o[p.id]?.price ? { price: o[p.id].price } : {}), oldPrice: o[p.id]?.oldPrice, hidden: !!o[p.id]?.hidden })); };
const tashkent = (ts) => new Date(ts + 5 * 3600 * 1000).toISOString().slice(0, 10);

async function createOrder(env, user, b) {
  const items = []; const cat = await getCatalog(env);
  for (const r of b.items || []) {
    const p = cat.find((x) => x.id === Number(r.id) && !x.hidden); const q = Math.min(99, Math.max(1, Number(r.q) | 0));
    if (p) items.push({ id: p.id, name: p.name, size: p.size, price: p.price, q });
  }
  const name = String(b.name || '').trim().slice(0, 80), phone = String(b.phone || '').trim().slice(0, 25);
  const type = b.type === 'pickup' ? 'pickup' : 'delivery', address = String(b.address || '').trim().slice(0, 200);
  const geo = b.geo && isFinite(b.geo.lat) && isFinite(b.geo.lon) ? { lat: +b.geo.lat, lon: +b.geo.lon } : null;
  if (!items.length || !name || phone.replace(/\D/g, '').length < 9 || (type === 'delivery' && !address && !geo)) return null;
  const n = Number((await env.KV.get('counter')) || 1000) + 1; await env.KV.put('counter', String(n));
  const o = { id: String(n), uid: user.id, username: user.username || '', name, phone, address, type,
    pay: b.pay === 'card' ? 'card' : 'cash', geo, when: ['asap', 'evening', 'tomorrow'].includes(b.when) ? b.when : 'asap', note: String(b.note || '').slice(0, 300), items,
    total: items.reduce((s, i) => s + i.price * i.q, 0), status: 'new', ts: Date.now(), adminMsgs: [] };
  const key = 'u:' + user.id; const list = JSON.parse((await env.KV.get(key)) || '[]'); list.unshift(o.id);
  await env.KV.put(key, JSON.stringify(list.slice(0, 30)));
  for (const a of await getAdmins(env)) {
    const r = await tg(env, 'sendMessage', { chat_id: a, parse_mode: 'HTML', text: '🔔 <b>YANGI BUYURTMA!</b>\n\n' + orderText(o, true), reply_markup: adminKb(o) });
    if (r.ok) o.adminMsgs.push([a, r.result.message_id]);
  }
  await env.KV.put('o:' + o.id, JSON.stringify(o));
  const idx = JSON.parse((await env.KV.get('idx')) || '[]'); idx.unshift(o.id); await env.KV.put('idx', JSON.stringify(idx.slice(0, 300)));
  await tg(env, 'sendMessage', { chat_id: user.id, parse_mode: 'HTML', text: orderText(o) + '\n' + STATUS.new.u });
  return o;
}

const publicOrder = ({ id, items, total, status, ts, type, pay, address }) => ({ id, items, total, status, ts, type, pay, address });

async function api(env, req, url) {
  if (url.pathname === '/api/catalog') { const r = json({ overrides: await getOvr(env) }); r.headers.set('cache-control', 'public, max-age=20'); return r; }
  const user = await verifyInit(env, req.headers.get('x-init-data'));
  if (!user) return json({ error: 'auth' }, 401);
  if (url.pathname === '/api/order' && req.method === 'POST') {
    const o = await createOrder(env, user, await req.json());
    return o ? json({ ok: true, order: publicOrder(o) }) : json({ error: 'invalid' }, 400);
  }
  if (url.pathname === '/api/cancel' && req.method === 'POST') {
    const { id } = await req.json(); const o = JSON.parse((await env.KV.get('o:' + id)) || 'null');
    if (!o || o.uid !== user.id) return json({ error: 'not found' }, 404);
    if (o.status !== 'new') return json({ error: 'locked' }, 409);
    o.status = 'cancelled'; await env.KV.put('o:' + id, JSON.stringify(o));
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

// ---------- Bot ----------
async function priceParts(env) {
  const cat = (await getCatalog(env)).filter((p) => !p.hidden); const parts = []; let cur = '💰 <b>Narxlar ro‘yxati</b>\n';
  for (const c of CATEGORIES) {
    const items = cat.filter((p) => p.cat === c.id); if (!items.length) continue;
    const block = `\n${c.icon} <b>${c.name}</b>\n` + items.map((p) => `▫️ ${esc(p.name)}${p.size ? ' · ' + esc(p.size) : ''} — <b>${fmt(p.price)}</b>${p.oldPrice ? ' <s>' + fmt(p.oldPrice) + '</s>' : ''}`).join('\n') + '\n';
    if ((cur + block).length > 3700) { parts.push(cur); cur = ''; } cur += block;
  }
  parts.push(cur); return parts;
}
const inlineApp = (app) => ({ inline_keyboard: [[{ text: "🛒 Do'konni ochish", web_app: { url: app } }], [{ text: '📍 Lokatsiya', url: MAP_URL }]] });
const replyKb = (app) => ({ resize_keyboard: true, is_persistent: true, input_field_placeholder: 'Shodlik market', keyboard: [
  [{ text: "🛒 Do'kon", web_app: { url: app } }, { text: '📦 Buyurtmalarim' }],
  [{ text: '💰 Narxlar' }, { text: '📍 Lokatsiya' }],
  [{ text: 'ℹ️ Biz haqimizda' }, { text: '📞 Aloqa' }],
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

async function handle(env, msg, origin) {
  const chat = msg.chat.id, app = origin + '/', name = esc(msg.from?.first_name || "do'stim");
  const raw = (msg.text || '').trim(); const text = raw.toLowerCase().split('@')[0];

  if (text === '/admin' || text.startsWith('/admin ')) {
    if (env.ADMIN_PIN && raw.split(/\s+/)[1] === env.ADMIN_PIN) {
      const a = await getAdmins(env); if (!a.includes(chat)) a.push(chat); await env.KV.put('admins', JSON.stringify(a));
      await tg(env, 'setMyCommands', { scope: { type: 'chat', chat_id: chat }, commands: [
        { command: 'yangi', description: 'Yangi buyurtmalar' }, { command: 'stat', description: 'Bugungi statistika' }, { command: 'mahsulotlar', description: 'Mahsulot ID va narxlari' },
        { command: 'admin_yordam', description: 'Admin buyruqlari' }, { command: 'start', description: 'Boshlash' }, { command: 'narxlar', description: 'Narxlar ro‘yxati' }] });
      return tg(env, 'sendMessage', { chat_id: chat, text: '✅ Siz admin sifatida ulandingiz. Endi yangi buyurtmalar shu yerga keladi.\n\nBuyruqlar uchun: /admin_yordam' });
    }
    return tg(env, 'sendMessage', { chat_id: chat, text: '⛔ Noto‘g‘ri kod.' });
  }
  const admins = await getAdmins(env);
  if (admins.includes(chat) && text.startsWith('/') && (await adminCmd(env, chat, raw, text))) return;
  if (text.startsWith('/start')) {
    await tg(env, 'sendPhoto', { chat_id: chat, photo: origin + '/banner.jpg', parse_mode: 'HTML', reply_markup: replyKb(app),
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
  if (!admins.includes(cq.from.id)) return tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Ruxsat yo‘q', show_alert: true });
  const [, id, st] = cq.data.split(':'); const o = JSON.parse((await env.KV.get('o:' + id)) || 'null');
  if (!o || !STATUS[st]) return tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Topilmadi' });
  o.status = st; await env.KV.put('o:' + id, JSON.stringify(o));
  for (const [c, m] of o.adminMsgs || []) await tg(env, 'editMessageText', { chat_id: c, message_id: m, parse_mode: 'HTML', text: orderText(o, true), reply_markup: adminKb(o) });
  await tg(env, 'sendMessage', { chat_id: o.uid, parse_mode: 'HTML', text: `📦 <b>Buyurtma #${o.id}</b>\n${STATUS[st].t}\n\n${STATUS[st].u}` });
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
