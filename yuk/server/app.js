import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateInitData } from './telegram.js';
import { PLANS, planById } from './plans.js';
import { hashPassword, verifyPassword, newToken, createLimiter } from './security.js';

const ROLES = ['carrier', 'dispatcher', 'shipper'];
const LANGS = ['uz', 'uz_cyr', 'ru', 'en', 'fa', 'tr'];
const PAYMENTS = ['full', 'partial', 'cash'];
const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));
const str = (v, max = 200) => (v == null ? null : String(v).trim().slice(0, max) || null);
const normPhone = (v) => {
  const d = String(v || '').replace(/\D/g, '');
  if (d.length === 9) return '+998' + d;
  return d.length >= 11 && d.length <= 15 ? '+' + d : null;
};
const normEmail = (v) => {
  const e = String(v || '').trim().toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.length <= 120 ? e : null;
};

export function createApp({ db, botToken, devAuth = false, adminTgIds = [], notify = async () => {} }) {
  const app = express();
  app.use(express.json({ limit: '50kb' }));
  const limiter = createLimiter();

  const get = (sql, ...a) => db.prepare(sql).get(...a);
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);
  const nowIso = () => new Date().toISOString();

  const publicUser = (u) => u && ({
    id: u.id, name: u.name, phone: u.phone, email: u.email, role: u.role, lang: u.lang,
    inn: u.inn, org: u.org, onboarded: !!u.onboarded, has_password: !!u.password_hash, tg: !!u.tg_id,
    is_admin: !!u.tg_id && adminTgIds.includes(u.tg_id),
  });
  const activeSub = (userId) =>
    get("SELECT * FROM subscriptions WHERE user_id = ? AND status = 'active' AND ends_at > ? ORDER BY ends_at DESC LIMIT 1", userId, nowIso());

  // ---- ro'yxatdan o'tish / kirish (autentifikatsiyadan oldin) ----
  const startSession = (userId) => {
    const token = newToken();
    run('INSERT INTO sessions (token, user_id) VALUES (?, ?)', token, userId);
    return token;
  };
  const contactOf = (b) => {
    const phone = b.phone ? normPhone(b.phone) : null;
    const email = b.email ? normEmail(b.email) : null;
    return { phone, email, bad: (b.phone && !phone) || (b.email && !email) || (!phone && !email) };
  };

  app.post('/api/auth/register', async (req, res) => {
    const b = req.body || {};
    const { phone, email, bad } = contactOf(b);
    if (bad) return res.status(400).json({ error: "Telefon yoki email noto'g'ri" });
    if (String(b.password || '').length < 6) return res.status(400).json({ error: "Parol kamida 6 belgi bo'lsin" });
    if (get('SELECT 1 FROM users WHERE (phone IS NOT NULL AND phone = ?) OR (email IS NOT NULL AND email = ?)', phone, email))
      return res.status(409).json({ error: "Bu raqam yoki email ro'yxatdan o'tgan" });
    const r = run('INSERT INTO users (phone, email, password_hash) VALUES (?,?,?)', phone, email, await hashPassword(String(b.password)));
    res.status(201).json({ token: startSession(r.lastInsertRowid) });
  });

  app.post('/api/auth/login', async (req, res) => {
    const b = req.body || {};
    const { phone, email, bad } = contactOf(b);
    const key = `${req.ip}|${phone || email}`;
    if (bad) return res.status(400).json({ error: "Telefon yoki email noto'g'ri" });
    if (limiter.blocked(key)) return res.status(429).json({ error: "Juda ko'p urinish. Keyinroq qayta urinib ko'ring" });
    const u = phone ? get('SELECT * FROM users WHERE phone = ?', phone) : get('SELECT * FROM users WHERE email = ?', email);
    if (!u || !(await verifyPassword(String(b.password || ''), u.password_hash))) {
      limiter.fail(key);
      return res.status(401).json({ error: "Login yoki parol noto'g'ri" });
    }
    limiter.reset(key);
    res.json({ token: startSession(u.id) });
  });

  // ---- autentifikatsiya ----
  app.use('/api', (req, res, next) => {
    let user = null;
    const bearer = (req.get('authorization') || '').replace(/^Bearer /, '');
    if (bearer) user = get('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?', bearer);
    if (!user) {
      let tg = null;
      if (devAuth && req.get('x-dev-user')) {
        const id = Number(req.get('x-dev-user'));
        if (Number.isInteger(id)) tg = { id, first_name: `Dev ${id}` };
      }
      if (!tg) tg = validateInitData(req.get('x-init-data'), botToken);
      if (tg) {
        user = get('SELECT * FROM users WHERE tg_id = ?', tg.id);
        if (!user) {
          run('INSERT INTO users (tg_id, name) VALUES (?, ?)', tg.id, [tg.first_name, tg.last_name].filter(Boolean).join(' '));
          user = get('SELECT * FROM users WHERE tg_id = ?', tg.id);
        }
      }
    }
    if (!user) return res.status(401).json({ error: 'Kirish talab qilinadi' });
    req.user = user;
    next();
  });

  app.get('/api/me', (req, res) => res.json(publicUser(req.user)));
  app.post('/api/logout', (req, res) => {
    run('DELETE FROM sessions WHERE token = ?', (req.get('authorization') || '').replace(/^Bearer /, ''));
    res.json({ ok: true });
  });

  app.post('/api/me/password', async (req, res) => {
    const pw = String(req.body?.password || '');
    if (pw.length < 6) return res.status(400).json({ error: "Parol kamida 6 belgi bo'lsin" });
    if (pw !== String(req.body?.confirm ?? pw)) return res.status(400).json({ error: 'Parollar mos kelmadi' });
    if (req.user.password_hash && !(await verifyPassword(String(req.body?.current || ''), req.user.password_hash)))
      return res.status(403).json({ error: "Joriy parol noto'g'ri" });
    run('UPDATE users SET password_hash = ? WHERE id = ?', await hashPassword(pw), req.user.id);
    res.json({ ok: true });
  });

  // Profil: rol, ism, telefon, til, tashkilot. Rol faqat birinchi marta tanlanadi.
  app.put('/api/me', (req, res) => {
    const b = req.body || {};
    const role = req.user.role || b.role;
    if (b.role !== undefined && !ROLES.includes(role)) return res.status(400).json({ error: 'Rolni tanlang' });
    const inn = b.inn === undefined ? req.user.inn : str(b.inn, 9);
    if (inn && !/^\d{9}$/.test(inn)) return res.status(400).json({ error: "INN 9 xonali bo'lishi kerak" });
    let phone = req.user.phone;
    if (b.phone) {
      phone = normPhone(b.phone);
      if (!phone) return res.status(400).json({ error: "Telefon raqam noto'g'ri" });
      const other = get('SELECT id FROM users WHERE phone = ? AND id != ?', phone, req.user.id);
      if (other) return res.status(409).json({ error: "Bu raqam boshqa hisobda" });
    }
    const lang = b.lang && LANGS.includes(b.lang) ? b.lang : req.user.lang;
    run('UPDATE users SET role=?, name=?, phone=?, lang=?, inn=?, org=? WHERE id=?',
      role || null, b.name === undefined ? req.user.name : str(b.name), phone, lang, inn,
      b.org === undefined ? req.user.org : str(b.org), req.user.id);
    res.json(publicUser(get('SELECT * FROM users WHERE id = ?', req.user.id)));
  });
  app.post('/api/me/complete', (req, res) => {
    if (!req.user.role) return res.status(400).json({ error: 'Rolni tanlang' });
    run('UPDATE users SET onboarded = 1 WHERE id = ?', req.user.id);
    res.json(publicUser(get('SELECT * FROM users WHERE id = ?', req.user.id)));
  });

  // ---- transport (mashinalar) ----
  app.get('/api/vehicles', (req, res) => res.json(all('SELECT * FROM vehicles WHERE user_id = ? ORDER BY id DESC', req.user.id)));
  app.post('/api/vehicles', (req, res) => {
    const b = req.body || {};
    if (!str(b.brand)) return res.status(400).json({ error: 'Brendni kiriting' });
    const year = num(b.year);
    if (year != null && (year < 1950 || year > new Date().getFullYear() + 1)) return res.status(400).json({ error: "Yil noto'g'ri" });
    const r = run('INSERT INTO vehicles (user_id,brand,year,type,load_side,plate) VALUES (?,?,?,?,?,?)',
      req.user.id, str(b.brand), year, str(b.type), str(b.load_side), str(b.plate, 20));
    res.status(201).json(get('SELECT * FROM vehicles WHERE id = ?', r.lastInsertRowid));
  });
  app.delete('/api/vehicles/:id', (req, res) => {
    run('DELETE FROM vehicles WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
    res.json({ ok: true });
  });

  // ---- e'lonlar ----
  const listingSql = `SELECT l.*, u.name AS owner_name, u.org AS owner_org,
      EXISTS (SELECT 1 FROM favorites f WHERE f.listing_id = l.id AND f.user_id = ?) AS favorite
    FROM listings l JOIN users u ON u.id = l.owner_id`;

  app.get('/api/listings', (req, res) => {
    const kind = req.query.kind === 'transport' ? 'transport' : 'cargo';
    const where = ['l.kind = ?'], args = [req.user.id, kind];
    if (req.query.mine) { where.push('l.owner_id = ?'); args.push(req.user.id); }
    else where.push("l.status = 'active'");
    if (req.query.favorites) where.push('EXISTS (SELECT 1 FROM favorites f2 WHERE f2.listing_id = l.id AND f2.user_id = ' + Number(req.user.id) + ')');
    let { from, to, q, truck_type } = req.query;
    if (q) { // "Toshkentdan Samarqandga"
      const m = String(q).match(/^\s*(.+?)dan\s+(.+?)(?:ga|ka|qa|ya)?\s*$/i);
      if (m) { from = from || m[1]; to = to || m[2]; }
      else { where.push('(l.from_city LIKE ? OR l.to_city LIKE ? OR l.title LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`); }
    }
    if (from) { where.push('l.from_city LIKE ?'); args.push(`%${from}%`); }
    if (to) { where.push('l.to_city LIKE ?'); args.push(`%${to}%`); }
    if (truck_type) { where.push('l.truck_type = ?'); args.push(truck_type); }
    const rows = all(`${listingSql} WHERE ${where.join(' AND ')} ORDER BY l.id DESC LIMIT 100`, ...args);
    const total = get(`SELECT COUNT(*) AS n FROM listings l WHERE ${where.join(' AND ')}`, ...args.slice(1)).n;
    res.json({ total, items: rows });
  });

  app.post('/api/listings', (req, res) => {
    const b = req.body || {};
    const kind = b.kind === 'transport' ? 'transport' : 'cargo';
    if (kind === 'cargo' && req.user.role === 'carrier') return res.status(403).json({ error: "Yuk tashovchi yuk e'lon qila olmaydi" });
    if (kind === 'transport' && req.user.role === 'shipper') return res.status(403).json({ error: "Yuk egasi transport e'lon qila olmaydi" });
    if (!str(b.from_city) || !str(b.to_city)) return res.status(400).json({ error: 'Qayerdan va qayerga kiriting' });
    if (b.payment && !PAYMENTS.includes(b.payment)) return res.status(400).json({ error: "To'lov turi noto'g'ri" });
    const r = run(`INSERT INTO listings (kind,owner_id,from_city,from_country,to_city,to_country,title,weight,truck_type,payment,price,description)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, kind, req.user.id, str(b.from_city), str(b.from_country) || "O'zbekiston",
      str(b.to_city), str(b.to_country) || "O'zbekiston", str(b.title), num(b.weight), str(b.truck_type),
      b.payment || null, num(b.price), str(b.description, 1000));
    res.status(201).json(get(`${listingSql} WHERE l.id = ?`, req.user.id, r.lastInsertRowid));
  });

  app.get('/api/listings/:id', (req, res) => {
    const l = get(`${listingSql} WHERE l.id = ?`, req.user.id, req.params.id);
    if (!l) return res.status(404).json({ error: 'Topilmadi' });
    // Telefon raqamni faqat egasi yoki faol obunachi ko'radi
    const sub = l.owner_id === req.user.id || activeSub(req.user.id);
    l.owner_phone = sub ? get('SELECT phone FROM users WHERE id = ?', l.owner_id).phone : null;
    l.contact_locked = !sub;
    res.json(l);
  });

  app.delete('/api/listings/:id', (req, res) => {
    run('DELETE FROM listings WHERE id = ? AND owner_id = ?', req.params.id, req.user.id);
    res.json({ ok: true });
  });
  app.post('/api/listings/:id/close', (req, res) => {
    run("UPDATE listings SET status = 'closed' WHERE id = ? AND owner_id = ?", req.params.id, req.user.id);
    res.json({ ok: true });
  });

  app.post('/api/favorites/:id', (req, res) => {
    if (!get('SELECT 1 FROM listings WHERE id = ?', req.params.id)) return res.status(404).json({ error: 'Topilmadi' });
    const has = get('SELECT 1 FROM favorites WHERE user_id = ? AND listing_id = ?', req.user.id, req.params.id);
    if (has) run('DELETE FROM favorites WHERE user_id = ? AND listing_id = ?', req.user.id, req.params.id);
    else run('INSERT INTO favorites (user_id, listing_id) VALUES (?,?)', req.user.id, req.params.id);
    res.json({ favorite: !has });
  });

  // ---- saqlangan filtrlar ----
  app.get('/api/filters', (req, res) => res.json(all('SELECT * FROM saved_filters WHERE user_id = ? ORDER BY id DESC', req.user.id)));
  app.post('/api/filters', (req, res) => {
    const b = req.body || {};
    const r = run('INSERT INTO saved_filters (user_id,kind,from_city,to_city,truck_type) VALUES (?,?,?,?,?)',
      req.user.id, b.kind === 'transport' ? 'transport' : 'cargo', str(b.from), str(b.to), str(b.truck_type));
    res.status(201).json(get('SELECT * FROM saved_filters WHERE id = ?', r.lastInsertRowid));
  });
  app.delete('/api/filters/:id', (req, res) => {
    run('DELETE FROM saved_filters WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
    res.json({ ok: true });
  });

  // ---- bosh sahifa statistikasi (haqiqiy ma'lumot) ----
  app.get('/api/stats', (req, res) => {
    const out = {};
    for (const kind of ['cargo', 'transport']) {
      const total = get("SELECT COUNT(*) AS n FROM listings WHERE kind = ? AND status = 'active'", kind).n;
      const days = [];
      for (let i = 4; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        const day = d.toISOString().slice(0, 10);
        days.push({ day, dow: d.getUTCDay(), count: get('SELECT COUNT(*) AS n FROM listings WHERE kind = ? AND date(created_at) = ?', kind, day).n });
      }
      const [prev, last] = [days[3].count, days[4].count];
      out[kind] = { total, days, trend: prev ? Math.round(((last - prev) / prev) * 100) : null };
    }
    res.json(out);
  });

  // ---- xabarlar ----
  app.get('/api/chats', (req, res) => {
    const me = req.user.id;
    res.json(all(`SELECT u.id AS user_id, u.name, u.org, m.body, m.created_at,
        (SELECT COUNT(*) FROM messages x WHERE x.from_id = u.id AND x.to_id = ? AND x.read = 0) AS unread
      FROM messages m JOIN users u ON u.id = CASE WHEN m.from_id = ? THEN m.to_id ELSE m.from_id END
      WHERE m.id IN (SELECT MAX(id) FROM messages WHERE from_id = ? OR to_id = ?
        GROUP BY CASE WHEN from_id = ? THEN to_id ELSE from_id END)
      ORDER BY m.id DESC`, me, me, me, me, me));
  });
  app.get('/api/chats/:userId', (req, res) => {
    const me = req.user.id, other = Number(req.params.userId);
    run('UPDATE messages SET read = 1 WHERE from_id = ? AND to_id = ?', other, me);
    res.json({
      user: get('SELECT id, name, org FROM users WHERE id = ?', other),
      messages: all(`SELECT * FROM messages WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?) ORDER BY id LIMIT 500`, me, other, other, me),
    });
  });
  app.post('/api/chats/:userId', (req, res) => {
    const other = get('SELECT id, tg_id FROM users WHERE id = ?', req.params.userId);
    const body = str(req.body?.body, 2000);
    if (!other || other.id === req.user.id) return res.status(400).json({ error: 'Foydalanuvchi topilmadi' });
    if (!body) return res.status(400).json({ error: 'Xabar bo‘sh' });
    run('INSERT INTO messages (from_id,to_id,listing_id,body) VALUES (?,?,?,?)', req.user.id, other.id, num(req.body?.listing_id), body);
    if (other.tg_id) notify(other.tg_id, `Yangi xabar: ${req.user.name || 'foydalanuvchi'}\n${body.slice(0, 200)}`);
    res.status(201).json({ ok: true });
  });

  // ---- obunalar ----
  app.get('/api/plans', (req, res) => res.json(PLANS));
  app.get('/api/subscriptions', (req, res) => {
    const rows = all('SELECT * FROM subscriptions WHERE user_id = ? ORDER BY id DESC', req.user.id).map((s) => ({ ...s, title: planById(s.plan_id)?.title }));
    const now = nowIso();
    res.json({
      active: rows.filter((s) => s.status === 'active' && s.ends_at > now),
      expired: rows.filter((s) => s.status === 'active' && s.ends_at <= now),
      pending: rows.filter((s) => s.status === 'pending'),
    });
  });
  // To'lov tizimi (Payme/Click) ulanmaguncha: buyurtma "kutilmoqda" holatida yaratiladi,
  // to'lov tasdiqlangach admin faollashtiradi (yoki keyin webhook shu funksiyani chaqiradi).
  app.post('/api/subscriptions', (req, res) => {
    const plan = planById(req.body?.plan_id);
    if (!plan) return res.status(400).json({ error: 'Tarif topilmadi' });
    const r = run('INSERT INTO subscriptions (user_id, plan_id, amount) VALUES (?,?,?)', req.user.id, plan.id, plan.price);
    res.status(201).json({ id: r.lastInsertRowid, status: 'pending', amount: plan.price });
  });
  const isAdmin = (u) => u.tg_id && adminTgIds.includes(u.tg_id);
  app.post('/api/admin/subscriptions/:id/activate', (req, res) => {
    if (!isAdmin(req.user)) return res.status(403).json({ error: 'Ruxsat yo‘q' });
    const s = get("SELECT * FROM subscriptions WHERE id = ? AND status = 'pending'", req.params.id);
    if (!s) return res.status(404).json({ error: 'Topilmadi' });
    const cur = activeSub(s.user_id);
    const start = cur ? new Date(cur.ends_at) : new Date();
    const end = new Date(start.getTime() + planById(s.plan_id).days * 86400000);
    run("UPDATE subscriptions SET status='active', starts_at=?, ends_at=? WHERE id=?", start.toISOString(), end.toISOString(), s.id);
    const u = get('SELECT tg_id FROM users WHERE id = ?', s.user_id);
    if (u.tg_id) notify(u.tg_id, `Obunangiz faollashtirildi: ${planById(s.plan_id).title}`);
    res.json({ ok: true });
  });
  app.get('/api/admin/subscriptions', (req, res) => {
    if (!isAdmin(req.user)) return res.status(403).json({ error: 'Ruxsat yo‘q' });
    res.json(all(`SELECT s.*, u.name, u.phone FROM subscriptions s JOIN users u ON u.id = s.user_id WHERE s.status = 'pending' ORDER BY s.id`));
  });

  // ---- tayyor sayt ----
  const here = (() => { try { return path.dirname(fileURLToPath(import.meta.url)); } catch { return '.'; } })();
  const dist = path.join(here, '../web/dist');
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res, next) => res.sendFile(path.join(dist, 'index.html'), (e) => e && next()));
  return app;
}
