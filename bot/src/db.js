// Yardim ma'lumotlar bazasi — Durable Object (SQLite). Barcha yozuvlar shu yerda.
import { DurableObject } from 'cloudflare:workers';
import { SEED_CATEGORIES, SEED_PRODUCTS } from './seed.js';

export const STATUSES = ['new', 'confirmed', 'shipping', 'delivered', 'cancelled'];
const TZ = 5 * 3600 * 1000; // Toshkent UTC+5
const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const num = (v, max = 1e9) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
const dayKey = (ms) => new Date(ms + TZ).toISOString().slice(0, 10);

const DEFAULT_SETTINGS = {
  shop_name: 'Yardim', tagline: 'Ortopedik va tibbiy mahsulotlar', phone: '', address: '',
  work_hours: '09:00 – 19:00', map_url: 'https://maps.app.goo.gl/tzqWoBi4dZL6nsNR8',
  manager: '', delivery_fee: '25000', free_from: '300000',
};
export const PUBLIC_KEYS = Object.keys(DEFAULT_SETTINGS);

export class YardimDB extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    ctx.blockConcurrencyWhile(async () => this.init());
  }

  init() {
    const q = (s, ...a) => this.sql.exec(s, ...a);
    q(`CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY AUTOINCREMENT, model TEXT, cat TEXT, name TEXT, descr TEXT, price INTEGER, old_price INTEGER DEFAULT 0, img TEXT DEFAULT '', hit INTEGER DEFAULT 0, is_new INTEGER DEFAULT 0, active INTEGER DEFAULT 1, sort INTEGER DEFAULT 0, created INTEGER)`);
    q(`CREATE TABLE IF NOT EXISTS categories(id TEXT PRIMARY KEY, name TEXT, emoji TEXT, descr TEXT, sort INTEGER DEFAULT 0)`);
    q(`CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, created INTEGER, status TEXT, name TEXT, phone TEXT, address TEXT, note TEXT, mode TEXT, pay TEXT, sub INTEGER, delivery INTEGER, total INTEGER, items TEXT, tg_user INTEGER, admin_note TEXT DEFAULT '')`);
    q(`CREATE INDEX IF NOT EXISTS o_created ON orders(created)`);
    q(`CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT)`);
    q(`CREATE TABLE IF NOT EXISTS images(id INTEGER PRIMARY KEY AUTOINCREMENT, mime TEXT, data TEXT)`);
    q(`CREATE TABLE IF NOT EXISTS admins(chat_id INTEGER PRIMARY KEY)`);
    if (q(`SELECT COUNT(*) c FROM products`).one().c === 0 && q(`SELECT COUNT(*) c FROM categories`).one().c === 0) {
      const now = Date.now();
      for (const c of SEED_CATEGORIES) q(`INSERT INTO categories(id,name,emoji,descr,sort) VALUES(?,?,?,?,?)`, c.id, c.name, c.emoji, c.descr, c.sort);
      for (const p of SEED_PRODUCTS) q(`INSERT INTO products(id,model,cat,name,descr,price,old_price,img,hit,is_new,active,sort,created) VALUES(?,?,?,?,?,?,?,?,?,?,1,?,?)`, p.id, p.model, p.cat, p.name, p.descr, p.price, p.old_price, p.img, p.hit, p.is_new, p.sort, now);
    }
  }

  loginAllowed(ip) { const a = (this.fails ||= new Map()).get(ip); return !a || a.n < 5 || Date.now() - a.t > 600000; }
  loginFailed(ip) { const f = (this.fails ||= new Map()); const a = f.get(ip); f.set(ip, !a || Date.now() - a.t > 600000 ? { n: 1, t: Date.now() } : { n: a.n + 1, t: a.t }); }

  rows(s, ...a) { return this.sql.exec(s, ...a).toArray(); }

  /* ---- sozlamalar ---- */
  getSettings() {
    const o = { ...DEFAULT_SETTINGS };
    for (const r of this.rows(`SELECT k,v FROM settings`)) o[r.k] = r.v;
    return o;
  }
  setSettings(obj) {
    for (const k of PUBLIC_KEYS) if (k in obj) this.sql.exec(`INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v`, k, clip(obj[k], 300));
    return this.getSettings();
  }

  /* ---- do'kon (ommaviy) ---- */
  shop() {
    const prod = (r) => ({ id: r.id, model: r.model, cat: r.cat, name: r.name, desc: r.descr, price: r.price, oldPrice: r.old_price || 0, img: r.img, hit: !!r.hit, isNew: !!r.is_new, active: !!r.active });
    return {
      products: this.rows(`SELECT * FROM products WHERE active=1 ORDER BY sort, id`).map(prod),
      categories: this.rows(`SELECT * FROM categories ORDER BY sort, id`).map((c) => ({ id: c.id, name: c.name, emoji: c.emoji, desc: c.descr })),
      settings: this.getSettings(),
    };
  }
  adminProducts() {
    return this.rows(`SELECT * FROM products ORDER BY sort, id`).map((r) => ({ id: r.id, model: r.model, cat: r.cat, name: r.name, desc: r.descr, price: r.price, oldPrice: r.old_price || 0, img: r.img, hit: !!r.hit, isNew: !!r.is_new, active: !!r.active }));
  }

  /* ---- mahsulotlar ---- */
  saveProduct(p) {
    const v = [clip(p.model, 40), clip(p.cat, 40), clip(p.name, 160), clip(p.desc, 1200), num(p.price), num(p.oldPrice), clip(p.img, 80), p.hit ? 1 : 0, p.isNew ? 1 : 0, p.active === false ? 0 : 1];
    if (!v[2] || !v[4]) throw new Error('Nom va narx majburiy');
    if (p.id) {
      this.sql.exec(`UPDATE products SET model=?,cat=?,name=?,descr=?,price=?,old_price=?,img=?,hit=?,is_new=?,active=? WHERE id=?`, ...v, Number(p.id));
      return Number(p.id);
    }
    const minSort = this.sql.exec(`SELECT COALESCE(MIN(sort),0)-1 s FROM products`).one().s;
    return this.sql.exec(`INSERT INTO products(model,cat,name,descr,price,old_price,img,hit,is_new,active,sort,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`, ...v, minSort, Date.now()).one().id;
  }
  deleteProduct(id) { this.sql.exec(`DELETE FROM products WHERE id=?`, Number(id)); return true; }
  patchProduct(id, f) {
    const map = { active: 'active', hit: 'hit', isNew: 'is_new' };
    for (const [k, col] of Object.entries(map)) if (k in f) this.sql.exec(`UPDATE products SET ${col}=? WHERE id=?`, f[k] ? 1 : 0, Number(id));
    return true;
  }

  /* ---- kategoriyalar ---- */
  saveCategory(c) {
    const id = clip(c.id, 30).toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!id || !clip(c.name, 60)) throw new Error('ID va nom majburiy');
    const sort = this.sql.exec(`SELECT COALESCE(MAX(sort),0)+1 s FROM categories`).one().s;
    this.sql.exec(`INSERT INTO categories(id,name,emoji,descr,sort) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,emoji=excluded.emoji,descr=excluded.descr`, id, clip(c.name, 60), clip(c.emoji, 8), clip(c.desc, 160), sort);
    return id;
  }
  deleteCategory(id) {
    if (this.sql.exec(`SELECT COUNT(*) c FROM products WHERE cat=?`, id).one().c > 0) throw new Error('Bu kategoriyada mahsulotlar bor');
    this.sql.exec(`DELETE FROM categories WHERE id=?`, id); return true;
  }

  /* ---- rasmlar ---- */
  saveImage(mime, data) {
    if (!/^image\/(webp|jpeg|png)$/.test(mime)) throw new Error('Rasm turi noto‘g‘ri');
    if (data.length > 600000) throw new Error('Rasm juda katta');
    return this.sql.exec(`INSERT INTO images(mime,data) VALUES(?,?) RETURNING id`, mime, data).one().id;
  }
  getImage(id) { return this.rows(`SELECT mime,data FROM images WHERE id=?`, Number(id))[0] || null; }

  /* ---- buyurtmalar ---- */
  createOrder(o) {
    const items = [];
    for (const it of (o.items || []).slice(0, 60)) {
      const r = this.rows(`SELECT * FROM products WHERE id=? AND active=1`, Number(it.id))[0];
      const q = num(it.q, 99);
      if (r && q > 0) items.push({ id: r.id, name: r.name, model: r.model, cat: r.cat, price: r.price, q, img: r.img });
    }
    if (!items.length) throw new Error('Savat bo‘sh');
    const name = clip(o.name, 80), phone = clip(o.phone, 30);
    if (!name || phone.replace(/\D/g, '').length < 9) throw new Error('Ism yoki telefon noto‘g‘ri');
    const mode = o.mode === 'pickup' ? 'pickup' : 'delivery';
    const address = clip(o.address, 200);
    if (mode === 'delivery' && !address) throw new Error('Manzil kerak');
    const st = this.getSettings();
    const sub = items.reduce((s, i) => s + i.price * i.q, 0);
    const delivery = mode === 'pickup' || sub >= Number(st.free_from) ? 0 : Number(st.delivery_fee) || 0;
    const id = 'Y-' + String(Date.now()).slice(-6) + Math.floor(Math.random() * 10);
    this.sql.exec(`INSERT INTO orders(id,created,status,name,phone,address,note,mode,pay,sub,delivery,total,items,tg_user) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, Date.now(), 'new', name, phone, address, clip(o.note, 300), mode, o.pay === 'card' ? 'card' : 'cash', sub, delivery, sub + delivery, JSON.stringify(items), o.tgUser ? Number(o.tgUser) : null);
    return this.getOrder(id);
  }
  parseOrder(r) { return { id: r.id, created: r.created, status: r.status, name: r.name, phone: r.phone, address: r.address, note: r.note, mode: r.mode, pay: r.pay, sub: r.sub, delivery: r.delivery, total: r.total, items: JSON.parse(r.items), tgUser: r.tg_user, adminNote: r.admin_note }; }
  getOrder(id) { const r = this.rows(`SELECT * FROM orders WHERE id=?`, id)[0]; return r ? this.parseOrder(r) : null; }
  listOrders({ status, q, limit = 200 } = {}) {
    let s = `SELECT * FROM orders`; const a = [], w = [];
    if (status && STATUSES.includes(status)) { w.push('status=?'); a.push(status); }
    if (q) { w.push('(id LIKE ? OR name LIKE ? OR phone LIKE ?)'); a.push(`%${q}%`, `%${q}%`, `%${q}%`); }
    if (w.length) s += ' WHERE ' + w.join(' AND ');
    s += ' ORDER BY created DESC LIMIT ?'; a.push(Math.min(500, Number(limit) || 200));
    return this.rows(s, ...a).map((r) => this.parseOrder(r));
  }
  setOrder(id, f) {
    if ('status' in f) { if (!STATUSES.includes(f.status)) throw new Error('Holat noto‘g‘ri'); this.sql.exec(`UPDATE orders SET status=? WHERE id=?`, f.status, id); }
    if ('adminNote' in f) this.sql.exec(`UPDATE orders SET admin_note=? WHERE id=?`, clip(f.adminNote, 500), id);
    return this.getOrder(id);
  }
  deleteOrder(id) { this.sql.exec(`DELETE FROM orders WHERE id=?`, id); return true; }
  statuses(ids) {
    const out = {};
    for (const id of (ids || []).slice(0, 50)) { const r = this.rows(`SELECT status FROM orders WHERE id=?`, String(id))[0]; if (r) out[id] = r.status; }
    return out;
  }
  countNew() { return this.sql.exec(`SELECT COUNT(*) c FROM orders WHERE status='new'`).one().c; }

  /* ---- statistika ---- */
  stats() {
    const now = Date.now(), today = dayKey(now);
    const all = this.rows(`SELECT created,status,total,items FROM orders ORDER BY created`);
    const live = all.filter((o) => o.status !== 'cancelled');
    const sum = (l) => ({ orders: l.length, revenue: l.reduce((s, o) => s + o.total, 0) });
    const within = (days) => live.filter((o) => now - o.created < days * 86400000);
    const byDay = {};
    for (const o of live) { const k = dayKey(o.created); (byDay[k] ||= { orders: 0, revenue: 0 }); byDay[k].orders++; byDay[k].revenue += o.total; }
    const daily = [];
    for (let i = 13; i >= 0; i--) { const k = dayKey(now - i * 86400000); daily.push({ d: k, ...(byDay[k] || { orders: 0, revenue: 0 }) }); }
    const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
    for (const o of all) byStatus[o.status]++;
    const prod = {}, cat = {};
    for (const o of live) for (const i of JSON.parse(o.items)) {
      (prod[i.id] ||= { id: i.id, name: i.name, img: i.img, q: 0, revenue: 0 }); prod[i.id].q += i.q; prod[i.id].revenue += i.q * i.price;
      cat[i.cat] = (cat[i.cat] || 0) + i.q * i.price;
    }
    const cats = Object.fromEntries(this.rows(`SELECT id,name FROM categories`).map((c) => [c.id, c.name]));
    const all_sum = sum(live);
    return {
      today: sum(live.filter((o) => dayKey(o.created) === today)), week: sum(within(7)), month: sum(within(30)), all: all_sum,
      avg: all_sum.orders ? Math.round(all_sum.revenue / all_sum.orders) : 0,
      newCount: byStatus.new, byStatus, daily,
      top: Object.values(prod).sort((a, b) => b.q - a.q).slice(0, 8),
      categories: Object.entries(cat).map(([id, revenue]) => ({ id, name: cats[id] || id, revenue })).sort((a, b) => b.revenue - a.revenue),
      products: this.rows(`SELECT COUNT(*) c, SUM(active) a FROM products`)[0],
    };
  }

  /* ---- admin bildirishnoma chatlari ---- */
  addAdmin(chat) { this.sql.exec(`INSERT OR IGNORE INTO admins(chat_id) VALUES(?)`, Number(chat)); }
  removeAdmin(chat) { this.sql.exec(`DELETE FROM admins WHERE chat_id=?`, Number(chat)); }
  isAdminChat(id) { return this.rows(`SELECT 1 x FROM admins WHERE chat_id=?`, Number(id)).length > 0; }
  adminChats() { return this.rows(`SELECT chat_id FROM admins`).map((r) => r.chat_id); }
}
