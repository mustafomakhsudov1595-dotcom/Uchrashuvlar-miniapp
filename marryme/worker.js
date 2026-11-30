// Cloudflare Workers varianti: statik fayllar (public/) + Durable Object (ma'lumot + API + Telegram webhook).
import { DurableObject } from 'cloudflare:workers';
import { computePrice, sanitizeCatalog, CATALOG, PHONE } from './public/catalog.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/') || pathname === '/tg') {
      return env.BOOKINGS.get(env.BOOKINGS.idFromName('main')).fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
};

const QUOTES = [
  ['Baxtli turmush — doimo juda qisqa tuyuladigan uzoq suhbatdir.', 'Andre Morua'],
  ['Muvaffaqiyatli nikoh bir insonga qayta-qayta oshiq bo‘lishni talab qiladi.', 'Minyon Maklafflin'],
  ['Haqiqiy sevgi evaziga hech narsa kutmaslikdan boshlanadi.', 'Antuan de Sent-Ekzyuperi'],
  ['Dunyoda sizdan boshqa hech kimni yonimda ko‘rishni istamayman.', 'Shekspir, “Bo‘ron”'],
  ['Sevgi — ikki yurakning bir ritmda urishi.', ''],
  ['Eng go‘zal taklif — yuragingizdan chiqqan bitta so‘z: “Turmushga chiqasizmi?”', ''],
  ['Bir umrlik hikoya bir lahzadan boshlanadi. Keling, o‘sha lahzani birga yaratamiz.', ''],
  ['Sevgi so‘zlarda emas, qilingan g‘amxo‘rlikda ko‘rinadi.', ''],
];
const STATUS = { pending: 'Kutilmoqda', confirmed: 'Tasdiqlandi', cancelled: 'Bekor qilindi', done: 'Yakunlandi' };
const money = (n) => `${n.toLocaleString('en-US')}$`;
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const json = (code, obj) => new Response(JSON.stringify(obj), { status: code, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? new TextEncoder().encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data));
}

export class Bookings extends DurableObject {
  constructor(state, env) {
    super(state, env);
    this.env = env;
    this.envAdmins = (env.ADMIN_IDS || '').split(',').map((s) => s.trim()).filter(Boolean).map(Number);
    this.fails = new Map();
    this.ready = state.blockConcurrencyWhile(async () => {
      this.db = (await state.storage.get('db')) || { seq: 0, bookings: [] };
      this.regAdmins = (await state.storage.get('admins')) || [];
      this.pend = (await state.storage.get('pend')) || {};
      this.catalog = (await state.storage.get('catalog')) || CATALOG;
    });
  }
  save() { return this.ctx.storage.put('db', this.db); }
  get admins() { return [...new Set([...this.envAdmins, ...this.regAdmins])]; }
  isAdmin(id) { return this.admins.includes(Number(id)); }

  async tg(method, body) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${this.env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
      const j = await r.json();
      if (!j.ok) console.error('TG', method, j.description);
      return j.result;
    } catch (e) { console.error('TG net', method, e.message); }
  }

  async verify(initData) {
    if (!initData) return null;
    const p = new URLSearchParams(initData);
    const h = p.get('hash'); if (!h) return null;
    p.delete('hash');
    const str = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
    const secret = await hmac('WebAppData', this.env.BOT_TOKEN);
    if (hex(await hmac(secret, str)) !== h) return null;
    if (Date.now() / 1000 - Number(p.get('auth_date') || 0) > 86400) return null;
    try { return JSON.parse(p.get('user')); } catch { return null; }
  }

  summary(b) {
    const lines = b.price.items.map((i) => `• ${esc(i.label)}${i.negotiable ? ' — kelishiladi' : ` — ${money(i.amount)}${i.from ? ' dan' : ''}`}`);
    return [`<b>Bron #${b.id}</b> — ${STATUS[b.status]}`, `📅 ${esc(b.date)}${b.time ? ' ' + esc(b.time) : ''}${b.guests ? ` · 👥 ${b.guests} kishi` : ''}`,
      `👤 ${esc(b.name)} · ${esc(b.phone)}`, '', ...lines, '',
      `💰 <b>Jami: ${money(b.price.total)}${b.price.hasFrom ? ' dan' : ''}</b>${b.price.hasNegotiable ? ' (+ xonanda narxi)' : ''}`,
      b.comment ? `\n💬 ${esc(b.comment)}` : '', b.adminNote ? `\n📝 Admin: ${esc(b.adminNote)}` : ''].filter((x) => x !== '').join('\n');
  }
  buttons(b) {
    return { inline_keyboard: [
      b.status !== 'confirmed' && b.status !== 'done' ? [{ text: '✅ Tasdiqlash', callback_data: `c:${b.id}` }] : [],
      b.status !== 'cancelled' ? [{ text: '❌ Bekor qilish', callback_data: `x:${b.id}` }] : [],
    ].filter((r) => r.length) };
  }
  async notifyAdmins(b, head) {
    const res = await Promise.all(this.admins.map(async (id) => [id, await this.tg('sendMessage', { chat_id: id, text: `${head}\n\n` + this.summary(b), parse_mode: 'HTML', reply_markup: this.buttons(b) })]));
    b.adminMsgs = [...(b.adminMsgs || []), ...res.filter(([, r]) => r).map(([chat, r]) => ({ chat, mid: r.message_id }))];
    await this.save();
  }
  // Bitta joydan (bot yoki mini ilova) holat o'zgarsa, adminlarning barcha xabarlari yangilanadi
  async refreshAdminMsgs(b) {
    await Promise.all((b.adminMsgs || []).map((m) => this.tg('editMessageText', { chat_id: m.chat, message_id: m.mid, text: this.summary(b), parse_mode: 'HTML', reply_markup: this.buttons(b) })));
  }
  async setStatus(id, status, note) {
    const b = this.db.bookings.find((x) => x.id === id);
    if (!b || !STATUS[status]) return null;
    if (status === 'confirmed' && this.db.bookings.some((x) => x.id !== b.id && x.status === 'confirmed' && x.date === b.date)) return { error: 'Bu sanada boshqa bron allaqachon tasdiqlangan' };
    b.status = status;
    if (note !== undefined) b.adminNote = String(note).slice(0, 300);
    b.updatedAt = new Date().toISOString();
    await this.save();
    const msg = {
      confirmed: `✅ Bron #${b.id} tasdiqlandi! Sizni ${b.date} kuni kutamiz. Savollar uchun: ${PHONE}`,
      cancelled: `❌ Bron #${b.id} bekor qilindi.${b.adminNote ? '\nSabab: ' + b.adminNote : ''}\nBatafsil: ${PHONE}`,
      done: `🎉 Bron #${b.id} yakunlandi. Marry Me xizmatidan foydalanganingiz uchun rahmat!`,
    }[status];
    this.ctx.waitUntil(Promise.all([this.tg('sendMessage', { chat_id: b.userId, text: msg }), this.refreshAdminMsgs(b)]));
    return b;
  }

  async fetch(request) {
    await this.ready;
    const url = new URL(request.url);
    try {
      if (url.pathname === '/tg') return await this.webhook(request, url);
      return await this.api(request, url);
    } catch (e) { console.error(e); return json(500, { error: 'Server xatosi' }); }
  }

  async api(req, url) {
    const route = url.pathname;
    if (route === '/api/busy') return json(200, this.db.bookings.filter((b) => b.status === 'confirmed').map((b) => b.date));
    if (route === '/api/catalog') return json(200, this.catalog);
    const user = await this.verify(req.headers.get('x-init-data'));
    if (!user) return json(401, { error: 'Telegram orqali oching' });
    const admin = this.isAdmin(user.id);
    const body = ['POST', 'PATCH', 'PUT'].includes(req.method) ? await req.json().catch(() => ({})) : {};

    if (route === '/api/me') return json(200, { id: user.id, admin });
    if (route === '/api/admin/login' && req.method === 'POST') {
      if (admin) return json(200, { ok: true });
      const f = this.fails.get(user.id) || { n: 0, until: 0 };
      if (Date.now() < f.until) return json(429, { error: 'Ko‘p urinish. 10 daqiqadan keyin qayta urining' });
      const a = new TextEncoder().encode(String(body.password || '')), b2 = new TextEncoder().encode(String(this.env.ADMIN_PASSWORD || '\0'));
      const ha = await crypto.subtle.digest('SHA-256', a), hb = await crypto.subtle.digest('SHA-256', b2);
      const same = hex(ha) === hex(hb);
      if (!same) {
        f.n++; if (f.n >= 5) { f.until = Date.now() + 600000; f.n = 0; }
        this.fails.set(user.id, f);
        return json(401, { error: 'Parol noto‘g‘ri' });
      }
      this.fails.delete(user.id);
      this.regAdmins.push(user.id); await this.ctx.storage.put('admins', this.regAdmins);
      this.ctx.waitUntil(Promise.all([
        this.tg('sendMessage', { chat_id: user.id, text: '🔐 Siz admin sifatida ro‘yxatdan o‘tdingiz. Endi yangi bronlar shu yerga keladi va parol qayta so‘ralmaydi.' }),
        this.tg('setChatMenuButton', { chat_id: user.id, menu_button: { type: 'web_app', text: 'Admin panel', web_app: { url: new URL(req.url).origin + '/admin' } } }),
      ]));
      return json(200, { ok: true });
    }
    if (route === '/api/bookings' && req.method === 'POST') {
      const price = computePrice(body.selection, this.catalog);
      if (!price.items.length) return json(400, { error: 'Kamida bitta xizmat tanlang' });
      const date = clip(body.date, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < new Date().toISOString().slice(0, 10)) return json(400, { error: 'Sanani to‘g‘ri tanlang' });
      const name = clip(body.name, 60), phone = clip(body.phone, 20);
      if (name.length < 2) return json(400, { error: 'Ismingizni kiriting' });
      if (phone.replace(/\D/g, '').length < 9) return json(400, { error: 'Telefon raqamni to‘g‘ri kiriting' });
      if (this.db.bookings.some((b) => b.status === 'confirmed' && b.date === date)) return json(409, { error: 'Bu sana band, boshqa sanani tanlang' });
      if (this.db.bookings.filter((b) => b.userId === user.id && b.status === 'pending').length >= 5) return json(429, { error: 'Juda ko‘p kutilayotgan bron bor' });
      const b = { id: ++this.db.seq, userId: user.id, tgName: [user.first_name, user.last_name].filter(Boolean).join(' '), tgUsername: user.username || '',
        name, phone, date, time: clip(body.time, 5), guests: Math.min(5000, Math.max(0, Math.floor(Number(body.guests) || 0))), comment: clip(body.comment, 500),
        selection: body.selection, price, status: 'pending', adminNote: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      this.db.bookings.push(b); await this.save();
      this.ctx.waitUntil(Promise.all([this.notifyAdmins(b, '🆕 Yangi bron!'),
        this.tg('sendMessage', { chat_id: user.id, text: `✅ Arizangiz qabul qilindi!\n\n${this.summary(b)}\n\nTez orada administrator siz bilan bog‘lanadi.`, parse_mode: 'HTML' })]));
      return json(201, b);
    }
    if (route === '/api/my') return json(200, this.db.bookings.filter((b) => b.userId === user.id).sort((a, b) => b.id - a.id));
    const cm = route.match(/^\/api\/my\/(\d+)\/cancel$/);
    if (cm && req.method === 'POST') {
      const b = this.db.bookings.find((x) => x.id === Number(cm[1]) && x.userId === user.id);
      if (!b || b.status !== 'pending') return json(400, { error: 'Bekor qilib bo‘lmaydi' });
      await this.setStatus(b.id, 'cancelled', 'Mijoz bekor qildi');
      this.ctx.waitUntil(this.notifyAdmins(b, '⚠️ Mijoz bronni bekor qildi'));
      return json(200, b);
    }
    if (route.startsWith('/api/admin')) {
      if (!admin) return json(403, { error: 'Ruxsat yo‘q' });
      if (route === '/api/admin/catalog' && req.method === 'PUT') {
        const c = sanitizeCatalog(body.catalog);
        if (!c) return json(400, { error: 'Katalog noto‘g‘ri to‘ldirilgan' });
        this.catalog = c; await this.ctx.storage.put('catalog', c);
        return json(200, c);
      }
      if (route === '/api/admin/catalog/reset' && req.method === 'POST') {
        this.catalog = CATALOG; await this.ctx.storage.delete('catalog');
        return json(200, CATALOG);
      }
      if (route === '/api/admin/bookings' && req.method === 'GET') return json(200, [...this.db.bookings].sort((a, b) => b.id - a.id));
      const m = route.match(/^\/api\/admin\/bookings\/(\d+)$/);
      if (m && req.method === 'PATCH') {
        const r = await this.setStatus(Number(m[1]), body.status, body.note);
        return r ? (r.error ? json(409, r) : json(200, r)) : json(404, { error: 'Topilmadi' });
      }
      if (m && req.method === 'DELETE') {
        const i = this.db.bookings.findIndex((x) => x.id === Number(m[1]));
        if (i < 0) return json(404, { error: 'Topilmadi' });
        this.db.bookings.splice(i, 1); await this.save();
        return json(200, { ok: true });
      }
    }
    return json(404, { error: 'Topilmadi' });
  }

  async webhook(req, url) {
    if (req.headers.get('x-telegram-bot-api-secret-token') !== this.env.WEBHOOK_SECRET) return new Response('no', { status: 403 });
    const u = await req.json();
    const origin = url.origin;
    if (u.message) {
      const m = u.message, id = m.from.id, text = m.text || '';
      // Admin "bekor qilish" bosgan bo'lsa, keyingi oddiy xabar — sabab
      if (this.pend[id] && text && !text.startsWith('/')) {
        const bid = this.pend[id]; delete this.pend[id]; await this.ctx.storage.put('pend', this.pend);
        const note = text.trim() === '-' ? '' : text.trim().slice(0, 300);
        const r = await this.setStatus(bid, 'cancelled', note);
        await this.tg('sendMessage', { chat_id: id, text: r && !r.error ? `❌ Bron #${bid} bekor qilindi.${note ? '\nSabab: ' + note : ''}\nMijozga xabar yuborildi.` : 'Bronni topib bo‘lmadi.' });
        return new Response('ok');
      }
      if (this.pend[id] && text.startsWith('/')) { delete this.pend[id]; await this.ctx.storage.put('pend', this.pend); }
      if (text.startsWith('/id')) await this.tg('sendMessage', { chat_id: id, text: `Sizning Telegram ID: ${id}` });
      else if (text.startsWith('/admin')) {
        await this.tg('sendMessage', { chat_id: id, text: this.isAdmin(id) ? 'Admin panel:' : 'Admin panelga kirish (parol bir marta so‘raladi):', reply_markup: { inline_keyboard: [[{ text: '🛠 Admin panelni ochish', web_app: { url: origin + '/admin' } }]] } });
      } else {
        const q = QUOTES[Math.floor(Math.random() * QUOTES.length)];
        const caption = `Assalomu alaykum, <b>${esc(m.from.first_name)}</b>! 💍\n\n<i>“${esc(q[0])}”</i>${q[1] ? `\n— ${esc(q[1])}` : ''}\n\n✨ <b>Marry Me Uzb</b> — taklifingizni unutilmas qiladigan joy: bezak, foto-video, dron, skripka, salyut, svet shou va estrada xonandalari.\n\n👇 Pastdagi tugma orqali o‘zingiz yig‘ing — narx lahzada hisoblanadi.\n📞 ${PHONE}`;
        await this.tg('sendPhoto', { chat_id: id, photo: origin + '/hero.jpg', caption, parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '💍 Bron qilish', web_app: { url: origin + '/' } }]] } });
      }
    } else if (u.callback_query) {
      const q = u.callback_query;
      if (!this.isAdmin(q.from.id)) await this.tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Ruxsat yo‘q', show_alert: true });
      else {
        const [act, idStr] = q.data.split(':');
        if (act === 'x') {
          const bk = this.db.bookings.find((x) => x.id === Number(idStr));
          if (!bk || bk.status === 'cancelled') return (await this.tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Allaqachon bekor qilingan', show_alert: true }), new Response('ok'));
          this.pend[q.from.id] = bk.id; await this.ctx.storage.put('pend', this.pend);
          await this.tg('answerCallbackQuery', { callback_query_id: q.id });
          await this.tg('sendMessage', { chat_id: q.from.id, text: `❌ Bron #${bk.id} ni bekor qilish.\n\n✍️ Bekor qilish sababini yozing (mijozga yuboriladi).\nSababsiz bekor qilish uchun “-” yuboring.\nBekor qilmaslik uchun istalgan buyruqni (masalan /start) yuboring.`, reply_markup: { force_reply: true, input_field_placeholder: 'Sabab...' } });
          return new Response('ok');
        }
        const r = await this.setStatus(Number(idStr), 'confirmed');
        if (!r || r.error) await this.tg('answerCallbackQuery', { callback_query_id: q.id, text: r?.error || 'Topilmadi', show_alert: true });
        else {
          await this.tg('answerCallbackQuery', { callback_query_id: q.id, text: STATUS[r.status] });
        }
      }
    }
    return new Response('ok');
  }
}
