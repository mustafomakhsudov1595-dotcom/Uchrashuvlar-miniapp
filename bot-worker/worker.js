// Cloudflare Worker: Telegram bot webhook + do'kon API + admin API.
// Maxfiy ma'lumotlar (BOT_TOKEN, WEBHOOK_SECRET, ADMIN_PASSWORD, ADMIN_CHAT_ID) Worker secrets'da — kodda emas.
// Ma'lumotlar KV (BANAN) da: catalog, orders, seq, img:<id>.
const money = (n) => Number(n).toLocaleString('ru-RU') + " so'm";
const STATUS = {
  new: 'Yangi', accepted: 'Qabul qilindi', delivering: "Yo'lda", done: 'Yetkazildi', cancelled: 'Bekor qilindi',
};
const NOTIFY = {
  accepted: "✅ Buyurtmangiz qabul qilindi. Tez orada tayyorlab yo'lga chiqamiz!",
  delivering: "🚚 Buyurtmangiz yo'lda! Kuryer tez orada eshigingizda bo'ladi.",
  done: '🎉 Buyurtmangiz yetkazildi. Xaridingiz uchun rahmat, mazali bo‘lsin! 🍌',
  cancelled: "❌ Buyurtmangiz bekor qilindi. Savollar bo'lsa: 94 858 07 77",
};
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type, authorization',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...CORS } });
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const hmac = async (key, data) => {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(data));
};
const safeEq = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const clip = (v, n) => String(v ?? '').slice(0, n);

const tgApi = (env, method, body) => fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
});

// ---- admin token (HMAC, 7 kun) ----
async function makeToken(env) {
  const exp = Date.now() + 7 * 864e5;
  return `${exp}.${hex(await hmac('adm:' + env.WEBHOOK_SECRET, String(exp)))}`;
}
async function isAdmin(req, env) {
  const t = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const [exp, sig] = t.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEq(sig, hex(await hmac('adm:' + env.WEBHOOK_SECRET, exp)));
}

// ---- Telegram initData tekshiruvi ----
async function tgUser(env, initData) {
  try {
    if (!initData) return null;
    const p = new URLSearchParams(initData);
    const hash = p.get('hash'); p.delete('hash');
    const str = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
    const secret = await hmac('WebAppData', env.BOT_TOKEN);
    if (!safeEq(hex(await hmac(secret, str)), hash || '')) return null;
    if (Date.now() / 1000 - Number(p.get('auth_date')) > 86400 * 3) return null;
    const u = JSON.parse(p.get('user'));
    return { id: u.id, username: u.username || '', first_name: u.first_name || '' };
  } catch { return null; }
}

const adminChat = async (env) => env.ADMIN_CHAT_ID || (await env.BANAN.get('admin_chat'));
const getCatalog = async (env) => (await env.BANAN.get('catalog', 'json')) || { categories: [], products: [] };
const getOrders = async (env) => (await env.BANAN.get('orders', 'json')) || [];

async function createOrder(req, env) {
  const b = await req.json();
  const cat = await getCatalog(env);
  const items = [];
  for (const it of (b.items || []).slice(0, 60)) {
    const p = cat.products.find((x) => x.id === it.id && !x.hidden);
    const opt = p?.opts?.[Number(it.o)];
    const q = Math.floor(Number(it.q));
    if (!p || !opt || !(q > 0) || q > 999) continue;
    items.push({ id: p.id, name: p.name, label: opt.label, price: opt.price, q, img: p.img });
  }
  if (!items.length) return json({ ok: false, error: 'empty' }, 400);
  const name = clip(b.name, 80).trim(), phone = clip(b.phone, 30).trim(), address = clip(b.address, 200).trim();
  if (!name || phone.replace(/\D/g, '').length < 9 || !address) return json({ ok: false, error: 'invalid' }, 400);
  const total = items.reduce((s, i) => s + i.price * i.q, 0);
  const seq = Number((await env.BANAN.get('seq')) || 1000) + 1;
  await env.BANAN.put('seq', String(seq));
  const user = await tgUser(env, b.initData);
  const order = { id: seq, ts: Date.now(), items, total, name, phone, address, note: clip(b.note, 300).trim(), status: 'new', tg: user };
  const orders = await getOrders(env);
  orders.unshift(order);
  await env.BANAN.put('orders', JSON.stringify(orders.slice(0, 2000)));

  const adminId = await adminChat(env);
  if (adminId) {
    const lines = items.map((i, n) => `${n + 1}. ${i.name} (${i.label}) × ${i.q} = ${money(i.price * i.q)}`).join('\n');
    await tgApi(env, 'sendMessage', {
      chat_id: adminId,
      text: `🍌 Yangi buyurtma #${seq}\n\n${lines}\n\n💰 Jami: ${money(total)}\n\n👤 ${name}\n📞 ${phone}\n📍 ${address}` +
        (order.note ? `\n💬 ${order.note}` : '') + (user ? `\n✈️ ${user.username ? '@' + user.username : user.id}` : ''),
      reply_markup: { inline_keyboard: [[{ text: '🛠 Admin panel', web_app: { url: env.WEBAPP_URL + '/?admin=1' } }]] },
    }).catch(() => {});
  }
  if (user) await tgApi(env, 'sendMessage', { chat_id: user.id, text: `✅ Buyurtma #${seq} qabul qilindi!\n💰 Jami: ${money(total)}\n🚚 Qo'qon bo'ylab 1 soat ichida yetkazamiz.\n📞 94 858 07 77` }).catch(() => {});
  return json({ ok: true, id: seq, total, items });
}

async function api(req, env, path) {
  const m = req.method;
  if (path === '/catalog' && m === 'GET') return json({ catalog: await env.BANAN.get('catalog', 'json') });
  if (path.startsWith('/img/') && m === 'GET') {
    const o = await env.BANAN.getWithMetadata(`img:${path.slice(5)}`, 'arrayBuffer');
    if (!o.value) return new Response('not found', { status: 404, headers: CORS });
    return new Response(o.value, { headers: { 'content-type': o.metadata?.type || 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', ...CORS } });
  }
  if (path === '/order' && m === 'POST') return createOrder(req, env);
  if (path === '/order-status' && m === 'POST') {
    const { ids } = await req.json();
    const set = new Set((ids || []).slice(0, 100).map(Number));
    return json({ statuses: Object.fromEntries((await getOrders(env)).filter((o) => set.has(o.id)).map((o) => [o.id, o.status])) });
  }
  if (path === '/admin/login' && m === 'POST') {
    const { password } = await req.json();
    await new Promise((r) => setTimeout(r, 400));
    if (!env.ADMIN_PASSWORD || !safeEq(String(password || ''), env.ADMIN_PASSWORD)) return json({ ok: false }, 401);
    return json({ ok: true, token: await makeToken(env) });
  }
  if (path.startsWith('/admin/')) {
    if (!(await isAdmin(req, env))) return json({ error: 'unauthorized' }, 401);
    if (path === '/admin/orders' && m === 'GET') return json({ orders: await getOrders(env) });
    let mm = path.match(/^\/admin\/orders\/(\d+)$/);
    if (mm) {
      const id = Number(mm[1]);
      const orders = await getOrders(env);
      const i = orders.findIndex((o) => o.id === id);
      if (i < 0) return json({ error: 'not found' }, 404);
      if (m === 'DELETE') { orders.splice(i, 1); await env.BANAN.put('orders', JSON.stringify(orders)); return json({ ok: true }); }
      if (m === 'POST') {
        const { status } = await req.json();
        if (!STATUS[status]) return json({ error: 'bad status' }, 400);
        const prev = orders[i].status;
        orders[i].status = status;
        await env.BANAN.put('orders', JSON.stringify(orders));
        if (status !== prev && NOTIFY[status] && orders[i].tg?.id) {
          await tgApi(env, 'sendMessage', { chat_id: orders[i].tg.id, text: `Buyurtma #${id}\n${NOTIFY[status]}` }).catch(() => {});
        }
        return json({ ok: true });
      }
    }
    if (path === '/admin/catalog' && m === 'PUT') {
      const c = await req.json();
      if (!Array.isArray(c.categories) || !Array.isArray(c.products)) return json({ error: 'bad catalog' }, 400);
      await env.BANAN.put('catalog', JSON.stringify({ categories: c.categories, products: c.products }));
      return json({ ok: true });
    }
    if (path === '/admin/img' && m === 'POST') {
      const buf = await req.arrayBuffer();
      if (buf.byteLength > 8_000_000 || buf.byteLength < 100) return json({ error: 'Rasm hajmi juda katta' }, 400);
      const type = (req.headers.get('content-type') || '').toLowerCase();
      if (!/^image\/(jpeg|png|webp|gif|avif|heic|heif)$/.test(type)) return json({ error: 'Rasm formati qo‘llanmaydi' }, 400);
      const id = crypto.randomUUID().replace(/-/g, '').slice(0, 14);
      await env.BANAN.put(`img:${id}`, buf, { metadata: { type } });
      return json({ ok: true, id });
    }
  }
  return json({ error: 'not found' }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url.pathname.slice(4)); } catch (e) { return json({ error: String(e.message || e) }, 500); }
    }
    if (req.method !== 'POST') return new Response('Madina banan markazi bot ok');
    if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.WEBHOOK_SECRET) return new Response('forbidden', { status: 403 });
    const u = await req.json();
    const m = u.message;
    if (!m) return new Response('ok');
    const chat = m.chat.id;

    if (m.web_app_data) {
      // eski usul (zaxira): ilova to'g'ridan-to'g'ri botga yuborgan buyurtma
      let d; try { d = JSON.parse(m.web_app_data.data); } catch { return new Response('ok'); }
      const lines = (d.items || []).map((i, n) => `${n + 1}. ${i.name} (${i.opt}) × ${i.q} = ${money(i.price * i.q)}`).join('\n');
      const text = `🍌 Yangi buyurtma\n\n${lines}\n\n💰 Jami: ${money(d.total)}\n\n👤 ${d.name}\n📞 ${d.phone}\n📍 ${d.address}` +
        (d.note ? `\n💬 ${d.note}` : '') + `\n\nTelegram: ${m.from.username ? '@' + m.from.username : m.from.id}`;
      const aid = await adminChat(env);
      if (aid) await tgApi(env, 'sendMessage', { chat_id: aid, text });
      await tgApi(env, 'sendMessage', { chat_id: chat, text: "✅ Buyurtmangiz qabul qilindi! Qo'qon bo'ylab 1 soat ichida yetkazib beramiz.\n📞 94 858 07 77" });
    } else if (m.text === '/id') {
      await tgApi(env, 'sendMessage', { chat_id: chat, text: `Chat ID: ${chat}` });
    } else if (/^\/admin(\s|$)/.test(m.text || '')) {
      const arg = m.text.replace(/^\/admin\s*/, '').trim();
      const btn = { inline_keyboard: [[{ text: '🛠 Admin panelni ochish', web_app: { url: env.WEBAPP_URL + '/?admin=1' } }]] };
      if (arg) {
        // parol chatda qolmasligi uchun xabarni o'chiramiz
        await tgApi(env, 'deleteMessage', { chat_id: chat, message_id: m.message_id }).catch(() => {});
        if (env.ADMIN_PASSWORD && safeEq(arg, env.ADMIN_PASSWORD)) {
          await env.BANAN.put('admin_chat', String(chat));
          await tgApi(env, 'sendMessage', { chat_id: chat, text: '✅ Siz admin sifatida ulandingiz. Yangi buyurtmalar shu chatga keladi.\n\n(Parol xavfsizlik uchun xabardan o‘chirildi.)', reply_markup: btn });
        } else {
          await tgApi(env, 'sendMessage', { chat_id: chat, text: "❌ Parol noto'g'ri." });
        }
      } else {
        await tgApi(env, 'sendMessage', { chat_id: chat, text: '🛠 Admin panel (kirishda parol so‘raladi).\nBuyurtmalar xabarini olish uchun: /admin PAROL', reply_markup: btn });
      }
    } else {
      const name = m.from?.first_name ? `, ${m.from.first_name}` : '';
      await tgApi(env, 'sendMessage', {
        chat_id: chat,
        text:
          `✨ Assalomu alaykum${name}!\n\n` +
          '🍌 <b>Madina banan markazi</b> ostonasiga xush kelibsiz.\n\n' +
          "<i>Har bir meva — quyoshning mehri, tabiatning saxiy tortig'i. " +
          "Shirin banan, xushbo'y mandarin, sershira olma va noyob tropik ne'matlar — barchasi dasturxoningiz ko'rki uchun sinchiklab saralab keltirilgan.</i>\n\n" +
          "🚚 Qo'qon shahri bo'ylab yetkazish — <b>bepul</b>,\n⏱ atigi <b>1 soatda</b> eshigingizgacha.\n\n" +
          'Mazali hayot bir tugma uzoqda 👇',
        parse_mode: 'HTML',
        reply_markup: { keyboard: [[{ text: "🛒 Do'konni ochish", web_app: { url: env.WEBAPP_URL } }]], resize_keyboard: true },
      });
    }
    return new Response('ok');
  },
};
