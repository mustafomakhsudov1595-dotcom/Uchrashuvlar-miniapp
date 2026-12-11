// Dolcina Gelato — Cloudflare Worker: API + Telegram bot (webhook). Ma'lumotlar Durable Object'da.
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(data));
}
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const safeEq = async (a, b) => (await sha(String(a))) === (await sha(String(b)));
const json = (data, code = 200) => new Response(JSON.stringify(data), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const money = (n) => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ') + " so'm";
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const num = (v) => Math.max(0, Math.round(Number(v) || 0));
const slug = (s) => str(s, 40).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const uid = () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 5);

export default {
  async fetch(req, env) {
    const stub = env.STORE.get(env.STORE.idFromName('main'));
    return stub.fetch(req);
  },
};

const seed = () => ({
  seq: 0,
  settings: { price: 10000, minQty: 5, deliveryNote: 'Yetkazib berish narxi manzilga qarab kelishiladi.' },
  branches: [], // filiallarni admin o'zi kiritadi
  categories: [
    { id: 'meva', name: 'Mevali', icon: '🍓', discountPct: 0 },
    { id: 'shokolad', name: 'Shokoladli', icon: '🍫', discountPct: 0 },
    { id: 'premium', name: 'Premium', icon: '⭐', discountPct: 0 },
  ],
  products: [
    { id: 'berry', cat: 'meva', name: 'Berry', desc: 'Yumshoq reza mevali krem, tabiiy rezavor mevalar bilan.', price: 10000, salePrice: null, img: 'berry.jpg', active: true, hit: true },
    { id: 'mango', cat: 'meva', name: 'Mango', desc: "Pishgan mango ta'mi — yorqin, sersuv va tetiklantiruvchi.", price: 10000, salePrice: null, img: 'mango.jpg', active: true },
    { id: 'choc-nut', cat: 'shokolad', name: "Shokolad-yong'oq", desc: "Sutli shokolad qobig'i va qovurilgan yong'oq bo'laklari.", price: 10000, salePrice: null, img: 'choc-nut.jpg', active: true, hit: true },
    { id: 'oreo', cat: 'shokolad', name: 'Oreo', desc: "Shokolad qobig'i ustida haqiqiy Oreo pechenesi.", price: 10000, salePrice: null, img: 'oreo.jpg', active: true, hit: true },
    { id: 'biscoff', cat: 'shokolad', name: 'Karamel pechene', desc: 'Karamellashtirilgan pechene (biscoff) uvoqlari bilan shokolad glazur.', price: 10000, salePrice: null, img: 'biscoff.jpg', active: true },
    { id: 'choc-crunch', cat: 'shokolad', name: 'Shokolad-krokant', desc: 'Qalin shokolad glazur va xrustlovchi krokant.', price: 10000, salePrice: null, img: 'choc-crunch.jpg', active: true },
    { id: 'pista', cat: 'premium', name: 'Pista', desc: "Haqiqiy pista kremi, ustida maydalangan pista yong'oqlari.", price: 10000, salePrice: null, img: 'pista.jpg', active: true, hit: true },
    { id: 'kokos', cat: 'premium', name: 'Kokos', desc: 'Oq shokolad glazur va nozik kokos qirindisi.', price: 10000, salePrice: null, img: 'kokos.jpg', active: true },
  ],
  adminChats: [],
});

const GELATO_INFO =
  `🍦 <b>Dolcina Gelato</b> — haqiqiy italyancha gelato, tayoqchada!\n\n<b>Gelato nima?</b>\n` +
  `Gelato — Italiyadan kelgan an'anaviy muzqaymoq. Oddiy muzqaymoqdan farqi:\n` +
  `• 🥛 yog'liligi kam (4–9%, oddiy muzqaymoqda 14–25%) — yengil va mayin;\n` +
  `• 🌬 havo kam aralashtiriladi — zich va ta'mi to'yingan;\n` +
  `• 🌡 yumshoqroq haroratda (−12…−14°C) beriladi — ta'm tezroq ochiladi;\n` +
  `• 🍫 tabiiy mahsulotlar: pista, shokolad, kokos, mevalar.\n\n` +
  `🧊 <b>Narxi:</b> har bir dona — 10 000 so'm\n📦 <b>Minimal buyurtma:</b> 5 dona\n\nPastdagi tugma orqali menyuni oching va buyurtma bering 👇`;

export class Store {
  constructor(state, env) { this.st = state.storage; this.env = env; this.fails = new Map(); this.meta = null; }

  async load() {
    if (!this.meta) {
      const m = (await this.st.get('meta')) || seed();
      m.adminChats ||= [];
      if (!m.branches) { // eski bitta manzildan filialga ko'chirish
        const o = m.settings;
        m.branches = o.address || o.phone ? [{ id: 'asosiy', name: 'Asosiy filial', address: o.address || '', mapUrl: o.mapUrl || '', phone: o.phone || '', hours: o.hours || '', active: true }] : [];
        for (const k of ['phone', 'address', 'mapUrl', 'hours']) delete o[k];
        await this.st.put('meta', m);
      }
      this.meta = m;
    }
    return this.meta;
  }
  save() { return this.st.put('meta', this.meta); }
  get adminPw() { return this.env.ADMIN_PASSWORD || ''; }
  get token() { return this.env.BOT_TOKEN || ''; }

  // ----- Telegram -----
  async tg(method, body) {
    if (!this.token) return null;
    try {
      const r = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      return await r.json();
    } catch { return null; }
  }
  async checkInitData(initData) {
    if (!this.token || !initData) return null;
    try {
      const p = new URLSearchParams(initData);
      const hash = p.get('hash'); p.delete('hash');
      const s = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
      const calc = hex(await hmac(await hmac('WebAppData', this.token), s));
      if (!hash || calc !== hash) return null;
      if (Date.now() / 1000 - Number(p.get('auth_date')) > 7 * 86400) return null;
      return JSON.parse(p.get('user'));
    } catch { return null; }
  }
  async hookSecret() { return (await sha('hook|' + this.token)).slice(0, 32); }

  priced(p) {
    const cat = this.meta.categories.find((c) => c.id === p.cat);
    if (p.salePrice && p.salePrice < p.price) return { ...p, price: p.salePrice, oldPrice: p.price };
    if (cat?.discountPct > 0) return { ...p, price: Math.round((p.price * (100 - cat.discountPct)) / 10000) * 100, oldPrice: p.price };
    return { ...p, oldPrice: null };
  }
  async makeToken() { const exp = Date.now() + 180 * 86400e3; return exp + '.' + hex(await hmac('sess|' + this.token + this.adminPw, String(exp))); }
  async validToken(t) {
    const [exp, sig] = (t || '').split('.');
    return !!(exp && sig && Number(exp) > Date.now() && sig === hex(await hmac('sess|' + this.token + this.adminPw, exp)));
  }
  async orders() {
    const m = await this.st.list({ prefix: 'o:' });
    return [...m.values()];
  }

  async botStart(chatId, origin) {
    const br = this.meta.branches.filter((b) => b.active !== false);
    const list = br.map((b) => `📍 <b>${esc(b.name)}</b>${b.address ? ' — ' + esc(b.address) : ''}${b.hours ? `\n🕘 ${esc(b.hours)}` : ''}${b.phone ? `\n📞 ${esc(b.phone)}` : ''}`).join('\n\n');
    const caption = GELATO_INFO + (list ? `\n\n<b>Filiallarimiz:</b>\n${list}` : '');
    const rows = [[{ text: '🍦 Buyurtma berish', web_app: { url: origin + '/' } }], ...br.filter((b) => b.mapUrl).map((b) => [{ text: `📍 ${b.name} — xarita`, url: b.mapUrl }])];
    const r = await this.tg('sendPhoto', { chat_id: chatId, photo: origin + '/img/logo.jpg', caption, parse_mode: 'HTML', reply_markup: { inline_keyboard: rows } });
    if (!r?.ok) await this.tg('sendMessage', { chat_id: chatId, text: caption, parse_mode: 'HTML', reply_markup: { inline_keyboard: rows } });
  }
  async onUpdate(u, origin) {
    const m = u.message;
    if (!m?.text) return;
    const parts = m.text.trim().split(/\s+/);
    const cmd = parts[0].split('@')[0].toLowerCase();
    if (cmd === '/start' || cmd === '/menu') return this.botStart(m.chat.id, origin);
    if (cmd === '/admin' && parts[1]) {
      // Yashirin buyruq: "/admin <kod>" — kodni yozgan odam admin bo'ladi (menyuda ko'rinmaydi)
      const key = 'bot:' + m.chat.id, f = this.fails.get(key);
      if (f && f.n >= 5 && f.until > Date.now()) return;
      if (this.adminPw && (await safeEq(parts[1].toLowerCase(), this.adminPw.toLowerCase()))) {
        this.fails.delete(key);
        if (!this.meta.adminChats.includes(m.chat.id)) { this.meta.adminChats.push(m.chat.id); await this.save(); }
        await this.tg('deleteMessage', { chat_id: m.chat.id, message_id: m.message_id });
        return this.tg('sendMessage', { chat_id: m.chat.id, text: '✅ Siz admin bo\'ldingiz. Yangi buyurtmalar shu yerga keladi.', reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panelni ochish', web_app: { url: origin + '/admin.html' } }]] } });
      }
      this.fails.set(key, { n: (f?.n || 0) + 1, until: Date.now() + 10 * 60e3 });
    }
    if (cmd === '/location') {
      const br = this.meta.branches.filter((b) => b.active !== false);
      if (!br.length) return this.tg('sendMessage', { chat_id: m.chat.id, text: "📍 Filial ma'lumotlari tez orada qo'shiladi." });
      return this.tg('sendMessage', { chat_id: m.chat.id, parse_mode: 'HTML', text: '📍 <b>Filiallarimiz</b>\n\n' + br.map((b) => `<b>${esc(b.name)}</b>\n${b.address ? esc(b.address) : ''}${b.hours ? `\n🕘 ${esc(b.hours)}` : ''}${b.phone ? `\n📞 ${esc(b.phone)}` : ''}`).join('\n\n'), reply_markup: { inline_keyboard: br.filter((b) => b.mapUrl).map((b) => [{ text: `📍 ${b.name} — xarita`, url: b.mapUrl }]) } });
    }
    return this.tg('sendMessage', { chat_id: m.chat.id, text: 'Menyuni ochish uchun /start ni bosing 🍦' });
  }
  async notifyAdmins(o) {
    const lines = o.items.map((i) => `• ${esc(i.name)} × ${i.qty} = ${money(i.price * i.qty)}`).join('\n');
    const text = `🆕 <b>Yangi buyurtma #${o.id}</b>\n\n${lines}\n\n💰 <b>Jami: ${money(o.total)}</b>\n👤 ${esc(o.customer.name)}\n📞 ${esc(o.customer.phone)}\n` +
      (o.type === 'delivery' ? `🚚 Yetkazib berish: ${esc(o.address)}` : `🏪 Olib ketish: ${esc(o.branch?.name || '')}`) + (o.comment ? `\n💬 ${esc(o.comment)}` : '');
    const envIds = (this.env.ADMIN_CHAT_IDS || '').split(',').map((s) => Number(s.trim())).filter(Boolean);
    await Promise.allSettled([...new Set([...envIds, ...this.meta.adminChats])].map((id) => this.tg('sendMessage', { chat_id: id, parse_mode: 'HTML', text })));
  }

  // ----- HTTP -----
  async fetch(req) {
    try { return await this.handle(req); } catch (e) { return json({ error: e.status ? e.message : 'Server xatosi' }, e.status || 500); }
  }
  async body(req, max = 4e6) {
    const t = await req.text();
    if (t.length > max) throw Object.assign(new Error('Juda katta'), { status: 413 });
    try { return t ? JSON.parse(t) : {}; } catch { throw Object.assign(new Error("Noto'g'ri so'rov"), { status: 400 }); }
  }

  async handle(req) {
    const url = new URL(req.url);
    const origin = url.origin;
    const meta = await this.load();
    const s = meta.settings;
    const path = url.pathname;
    const route = req.method + ' ' + path;

    if (path.startsWith('/uploads/')) {
      const d = await this.st.get('up:' + path.split('/').pop());
      if (!d) return new Response('Not found', { status: 404 });
      return new Response(d.data, { headers: { 'Content-Type': d.type, 'Cache-Control': 'public, max-age=86400' } });
    }

    if (route === 'GET /api/menu') return json({ settings: s, branches: meta.branches.filter((b) => b.active !== false), categories: meta.categories, products: meta.products.filter((p) => p.active !== false).map((p) => this.priced(p)) });

    // Telegram webhook
    if (req.method === 'POST' && path === '/api/tg/' + (await this.hookSecret())) {
      const u = await this.body(req);
      await this.onUpdate(u, origin).catch(() => {});
      return json({ ok: true });
    }

    if (route === 'POST /api/orders') {
      const b = await this.body(req);
      const items = [];
      for (const it of Array.isArray(b.items) ? b.items.slice(0, 100) : []) {
        const p = meta.products.find((x) => x.id === it.id && x.active !== false);
        const qty = Math.min(999, num(it.qty));
        if (p && qty > 0) { const pp = this.priced(p); items.push({ id: p.id, name: p.name, qty, price: pp.price, oldPrice: pp.oldPrice }); }
      }
      const count = items.reduce((a, i) => a + i.qty, 0);
      if (count < s.minQty) return json({ error: `Minimal buyurtma — ${s.minQty} dona` }, 400);
      const name = str(b.name, 60), phone = str(b.phone, 20).replace(/[^\d+]/g, '');
      if (name.length < 2) return json({ error: 'Ismingizni kiriting' }, 400);
      if (phone.replace(/\D/g, '').length < 9) return json({ error: "Telefon raqamini to'g'ri kiriting" }, 400);
      const type = b.type === 'delivery' ? 'delivery' : 'pickup';
      const address = str(b.address, 200);
      if (type === 'delivery' && address.length < 4) return json({ error: 'Yetkazib berish manzilini kiriting' }, 400);
      const branch = meta.branches.find((x) => x.id === b.branchId && x.active !== false);
      if (type === 'pickup' && !branch) return json({ error: meta.branches.some((x) => x.active !== false) ? 'Olib ketish uchun filialni tanlang' : 'Hozircha faqat yetkazib berish mavjud' }, 400);
      const user = await this.checkInitData(b.initData);
      const order = {
        id: ++meta.seq, createdAt: new Date().toISOString(), status: 'new',
        customer: { name, phone, tgId: user?.id || null, tgUsername: user?.username || null },
        type, address: type === 'delivery' ? address : '', branch: type === 'pickup' ? { id: branch.id, name: branch.name, address: branch.address } : null, comment: str(b.comment, 300),
        items, count, total: items.reduce((a, i) => a + i.qty * i.price, 0),
      };
      await this.st.put('o:' + String(order.id).padStart(8, '0'), order);
      await this.save();
      await this.notifyAdmins(order);
      if (user?.id) await this.tg('sendMessage', { chat_id: user.id, parse_mode: 'HTML', text: `✅ <b>Buyurtmangiz #${order.id} qabul qilindi!</b>\nJami: ${money(order.total)}\nTez orada siz bilan bog'lanamiz 🍦` });
      return json({ ok: true, id: order.id, total: order.total, branch: branch && type === 'pickup' ? branch : null });
    }

    if (route === 'POST /api/my-orders') {
      const user = await this.checkInitData((await this.body(req)).initData);
      if (!user) return json({ orders: [], guest: true });
      return json({ orders: (await this.orders()).filter((o) => o.customer.tgId === user.id).slice(-30).reverse() });
    }

    if (route === 'POST /api/admin/login') {
      const ip = req.headers.get('CF-Connecting-IP') || 'x';
      const f = this.fails.get(ip);
      if (f && f.n >= 5 && f.until > Date.now()) return json({ error: "Juda ko'p urinish. Birozdan so'ng qayta urining." }, 429);
      const b = await this.body(req);
      if (!this.adminPw || !(await safeEq(String(b.password || '').toLowerCase(), this.adminPw.toLowerCase()))) { this.fails.set(ip, { n: (f?.n || 0) + 1, until: Date.now() + 5 * 60e3 }); return json({ error: "Parol noto'g'ri" }, 401); }
      this.fails.delete(ip);
      const user = await this.checkInitData(b.initData);
      if (user && !meta.adminChats.includes(user.id)) { meta.adminChats.push(user.id); await this.save(); }
      return json({ token: await this.makeToken(), notifications: !!user });
    }

    if (path.startsWith('/api/admin/')) {
      if (!(await this.validToken((req.headers.get('Authorization') || '').replace('Bearer ', '')))) return json({ error: 'Kirish kerak' }, 401);

      if (route === 'GET /api/admin/data') return json({ settings: s, branches: meta.branches, categories: meta.categories, products: meta.products, orders: await this.orders(), bot: { token: !!this.token } });

      if (route === 'POST /api/admin/setup-bot') {
        if (!this.token) return json({ error: "BOT_TOKEN o'rnatilmagan" }, 400);
        const me = await this.tg('getMe', {});
        if (!me?.ok) return json({ error: "Bot tokeni noto'g'ri" }, 400);
        const hook = await this.tg('setWebhook', { url: `${origin}/api/tg/${await this.hookSecret()}`, allowed_updates: ['message'] });
        await this.tg('setMyCommands', { commands: [{ command: 'start', description: 'Boshlash / menyu' }, { command: 'location', description: 'Filiallar va manzillar' }] });
        await this.tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Menyu', web_app: { url: origin + '/' } } });
        return json({ ok: !!hook?.ok, username: me.result.username, url: origin });
      }

      if (route === 'POST /api/admin/product') {
        const b = await this.body(req);
        const name = str(b.name, 60);
        if (!name) return json({ error: 'Nomini kiriting' }, 400);
        if (!meta.categories.some((c) => c.id === b.cat)) return json({ error: 'Kategoriyani tanlang' }, 400);
        const price = num(b.price);
        if (!price) return json({ error: 'Narxni kiriting' }, 400);
        const sale = num(b.salePrice);
        const p = { id: b.id && meta.products.some((x) => x.id === b.id) ? b.id : (slug(name) || 'p') + '-' + uid(), cat: b.cat, name, desc: str(b.desc, 300), price, salePrice: sale && sale < price ? sale : null, img: str(b.img, 200) || 'logo.jpg', active: b.active !== false, hit: !!b.hit };
        const i = meta.products.findIndex((x) => x.id === p.id);
        if (i >= 0) meta.products[i] = p; else meta.products.push(p);
        await this.save();
        return json({ ok: true, product: p });
      }
      if (req.method === 'DELETE' && path.startsWith('/api/admin/product/')) {
        meta.products = meta.products.filter((p) => p.id !== path.split('/').pop());
        await this.save();
        return json({ ok: true });
      }

      if (route === 'POST /api/admin/category') {
        const b = await this.body(req);
        const name = str(b.name, 40);
        if (!name) return json({ error: 'Nomini kiriting' }, 400);
        const c = { id: meta.categories.some((x) => x.id === b.id) ? b.id : (slug(name) || 'k') + '-' + uid(), name, icon: str(b.icon, 4) || '🍦', discountPct: Math.min(90, num(b.discountPct)) };
        const i = meta.categories.findIndex((x) => x.id === c.id);
        if (i >= 0) meta.categories[i] = c; else meta.categories.push(c);
        await this.save();
        return json({ ok: true });
      }
      if (req.method === 'DELETE' && path.startsWith('/api/admin/category/')) {
        const id = path.split('/').pop();
        if (meta.products.some((p) => p.cat === id)) return json({ error: "Avval bu kategoriyadagi mahsulotlarni o'chiring yoki ko'chiring" }, 400);
        meta.categories = meta.categories.filter((c) => c.id !== id);
        await this.save();
        return json({ ok: true });
      }

      if (route === 'POST /api/admin/branch') {
        const b = await this.body(req);
        const name = str(b.name, 60), mapUrl = str(b.mapUrl, 400);
        if (!name) return json({ error: 'Filial nomini kiriting' }, 400);
        if (mapUrl && !/^https:\/\//.test(mapUrl)) return json({ error: "Lokatsiya havolasi https:// bilan boshlansin" }, 400);
        const br = { id: meta.branches.some((x) => x.id === b.id) ? b.id : (slug(name) || 'f') + '-' + uid(), name, address: str(b.address, 200), mapUrl, phone: str(b.phone, 30), hours: str(b.hours, 80), active: b.active !== false };
        const i = meta.branches.findIndex((x) => x.id === br.id);
        if (i >= 0) meta.branches[i] = br; else meta.branches.push(br);
        await this.save();
        return json({ ok: true });
      }
      if (req.method === 'DELETE' && path.startsWith('/api/admin/branch/')) {
        meta.branches = meta.branches.filter((x) => x.id !== path.split('/').pop());
        await this.save();
        return json({ ok: true });
      }

      if (route === 'POST /api/admin/settings') {
        const b = await this.body(req);
        s.minQty = Math.max(1, num(b.minQty) || s.minQty);
        if (typeof b.deliveryNote === 'string') s.deliveryNote = str(b.deliveryNote, 200);
        await this.save();
        return json({ ok: true, settings: s });
      }

      const mo = path.match(/^\/api\/admin\/order\/(\d+)\/status$/);
      if (req.method === 'POST' && mo) {
        const b = await this.body(req);
        const key = 'o:' + mo[1].padStart(8, '0');
        const o = await this.st.get(key);
        if (!o || !['new', 'accepted', 'ready', 'done', 'cancelled'].includes(b.status)) return json({ error: 'Xato' }, 400);
        o.status = b.status;
        await this.st.put(key, o);
        const msg = { accepted: '👨‍🍳 qabul qilindi va tayyorlanmoqda', ready: '🍦 tayyor!', done: '✅ yakunlandi. Yoqimli ishtaha!', cancelled: '❌ bekor qilindi' }[b.status];
        if (o.customer.tgId && msg) await this.tg('sendMessage', { chat_id: o.customer.tgId, text: `Buyurtma #${o.id} ${msg}` });
        return json({ ok: true });
      }

      if (route === 'POST /api/admin/upload') {
        const b = await this.body(req);
        const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(b.dataUrl || '');
        if (!m) return json({ error: 'Faqat JPG/PNG/WEBP rasm' }, 400);
        const bin = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
        if (bin.length > 1.5e6) return json({ error: "Rasm 1.5 MB dan kichik bo'lsin" }, 400);
        const name = uid() + uid() + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
        await this.st.put('up:' + name, { type: 'image/' + m[1], data: bin });
        return json({ url: '/uploads/' + name });
      }
    }
    return json({ error: 'Topilmadi' }, 404);
  }
}
