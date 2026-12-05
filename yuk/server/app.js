import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateInitData } from './telegram.js';
import { PLANS, planById } from './plans.js';
import { hashPassword, verifyPassword, newToken, createLimiter } from './security.js';
import { computeDistance } from './geo.js';
import { expireGroupListings } from './db.js';
import { TEMPLATE } from './parser.js';
import { registerAdmin } from './admin.js';
import { groupPostText } from './format.js';
import { normKind, kindSql, dbKind } from './kinds.js';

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

export function createApp({ db, botToken, devAuth = false, adminTgIds = [], botUsername = '', supportUrl = '', supportPhone = '', adminPassword = '', freeAccess = false, isMember = null, joinLink = '', joinLinks = [], notify = async () => {}, sendDocument = async () => {}, reingest = async () => ({ ok: false, error: 'Mavjud emas' }), defer, distance = true }) {
  // notify(chatId, text, replyMarkup?) — Telegram orqali xabar yuborish
  const app = express();
  app.use(express.json({ limit: '50kb' }));
  const limiter = createLimiter();

  // Masofani javobni kutdirmasdan hisoblaydi (Workers'da ctx.waitUntil orqali)
  const background = (promise) => { const p = promise.catch(() => {}); if (defer) defer(p); };
  const ensureDistance = (id) => { if (distance) background(computeDistance(db, id)); };
  const get = (sql, ...a) => db.prepare(sql).get(...a);
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);
  const nowIso = () => new Date().toISOString();

  const publicUser = (u) => u && ({
    id: u.id, name: u.name, surname: u.surname, location: u.location, role_request: u.role_request, phone: u.phone, email: u.email, role: u.role, lang: u.lang,
    inn: u.inn, org: u.org, onboarded: !!u.onboarded, has_password: !!u.password_hash, tg: !!u.tg_id,
    is_admin: isAdmin(u),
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
    const r = run('INSERT INTO users (phone, email, password_hash, lang) VALUES (?,?,?,NULL)', phone, email, await hashPassword(String(b.password)));
    res.status(201).json({ token: startSession(r.lastInsertRowid) });
  });

  // Sog'liq tekshiruvi: baza javob beryaptimi (monitoring uchun, ma'lumot oshkor qilmaydi)
  app.get('/api/health', (req, res) => { try { get('SELECT 1 AS ok'); res.json({ ok: true, time: new Date().toISOString() }); } catch (e) { res.status(503).json({ ok: false }); } });

  // Admin panelga bitta parol bilan kirish (Telegram yoki ro'yxatdan o'tish shart emas): umumiy admin akkaunti uchun sessiya beradi
  app.post('/api/auth/admin', (req, res) => {
    const key = `${req.ip}|admin`;
    if (limiter.blocked(key)) return res.status(429).json({ error: "Juda ko'p urinish. Keyinroq qayta urinib ko'ring" });
    const pw = String(req.body?.password || '');
    const ok = adminPassword && pw.length === adminPassword.length && [...pw].every((ch, i) => ch === adminPassword[i]);
    if (!ok) { limiter.fail(key); return res.status(403).json({ error: "Parol noto'g'ri" }); }
    limiter.reset(key);
    let u = get("SELECT * FROM users WHERE email = 'admin@yukfargo.local'");
    if (!u) { run("INSERT INTO users (email, name, is_admin, onboarded, lang) VALUES ('admin@yukfargo.local', 'Administrator', 1, 1, 'uz')"); u = get("SELECT * FROM users WHERE email = 'admin@yukfargo.local'"); }
    res.json({ token: startSession(u.id) });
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
  app.use('/api', async (req, res, next) => {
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
          run('INSERT INTO users (tg_id, name, lang) VALUES (?, ?, NULL)', tg.id, [tg.first_name, tg.last_name].filter(Boolean).join(' '));
          user = get('SELECT * FROM users WHERE tg_id = ?', tg.id);
        }
      }
    }
    if (!user) return res.status(401).json({ error: 'Kirish talab qilinadi' });
    if (user.blocked) return res.status(403).json({ error: 'Akkaunt bloklangan. Yordam uchun administratorga yozing' });
    req.user = user;
    // Majburiy guruhga a'zo bo'lmaganlar uchun faqat profil va chiqish ochiq (mini ilova "Guruhga qo'shiling" oynasini ko'rsatadi)
    if (isMember && user.tg_id && !isAdmin(user) && !/^(\/api)?\/(me(\/|$)|logout|support|admin-login|auth\/)/.test(req.path) && !(await isMember(user.tg_id))) return res.status(403).json({ error: "Avval guruhga qo'shiling", code: 'join', link: joinLink, links: joinLinks });
    // Ro'yxatdan to'liq o'tmaguncha (rol tanlanmaguncha) ishlatib bo'lmaydi: faqat profil va chiqish ochiq
    if (!user.onboarded && !isAdmin(user) && !/^(\/api)?\/(me(\/|$)|logout|support|admin-login|auth\/)/.test(req.path)) return res.status(403).json({ error: "Avval ro'yxatdan o'ting: rolni tanlang", code: 'onboarding' });
    next();
  });

  app.get('/api/me', async (req, res) => {
    const me = publicUser(req.user);
    if (isMember && req.user.tg_id && !isAdmin(req.user) && !(await isMember(req.user.tg_id))) { me.must_join = true; me.join_link = joinLink; me.join_links = joinLinks; }
    res.json(me);
  });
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
    run('UPDATE users SET role=?, name=?, surname=?, location=?, phone=?, lang=?, inn=?, org=? WHERE id=?',
      role || null, b.name === undefined ? req.user.name : str(b.name),
      b.surname === undefined ? req.user.surname : str(b.surname),
      b.location === undefined ? req.user.location : str(b.location, 100), phone, lang, inn,
      b.org === undefined ? req.user.org : str(b.org), req.user.id);
    if (b.ref && !req.user.referred_by) {
      const r = get('SELECT id FROM users WHERE referral_code = ? AND id != ?', String(b.ref).toUpperCase().slice(0, 12), req.user.id);
      if (r) run('UPDATE users SET referred_by = ? WHERE id = ?', r.id, req.user.id);
    }
    res.json(publicUser(get('SELECT * FROM users WHERE id = ?', req.user.id)));
  });
  app.post('/api/me/complete', (req, res) => {
    if (!req.user.role) return res.status(400).json({ error: 'Rolni tanlang' });
    const first = !req.user.onboarded;
    run('UPDATE users SET onboarded = 1 WHERE id = ?', req.user.id);
    if (first && req.user.referred_by) rewardReferrer(req.user.referred_by);
    res.json(publicUser(get('SELECT * FROM users WHERE id = ?', req.user.id)));
  });

  // ---- transport (mashinalar) ----
  app.get('/api/vehicles', (req, res) => res.json(all('SELECT * FROM vehicles WHERE user_id = ? ORDER BY id DESC', req.user.id)));
  app.post('/api/vehicles', (req, res) => {
    const b = req.body || {};
    if (!str(b.brand)) return res.status(400).json({ error: 'Brendni kiriting' });
    const year = num(b.year);
    if (year != null && (year < 1950 || year > new Date().getFullYear() + 1)) return res.status(400).json({ error: "Yil noto'g'ri" });
    const r = run('INSERT INTO vehicles (user_id,brand,year,type,load_side,plate,trailer_type,trailer_capacity) VALUES (?,?,?,?,?,?,?,?)',
      req.user.id, str(b.brand), year, str(b.type), str(b.load_side), str(b.plate, 20), str(b.trailer_type), num(b.trailer_capacity));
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

  const hideContact = (rows) => rows.map(({ contact, ...rest }) => ({ ...rest, has_contact: !!contact }));
  app.get('/api/listings', (req, res) => {
    expireGroupListings(db); // eskirgan guruh e'lonlari yopiladi
    const kind = normKind(req.query.kind);
    const where = [kindSql(kind)], args = [req.user.id];
    if (req.query.mine) { where.push('l.owner_id = ?'); args.push(req.user.id); }
    else where.push("l.status = 'active'");
    if (req.query.favorites) where.push('EXISTS (SELECT 1 FROM favorites f2 WHERE f2.listing_id = l.id AND f2.user_id = ' + Number(req.user.id) + ')');
    let { from, to, q, truck_type } = req.query;
    if (q) { // "Toshkentdan Samarqandga"
      const m = String(q).match(/^\s*(.+?)dan\s+(.+?)(?:ga|ka|qa|ya)?\s*$/i);
      if (m) { from = from || m[1]; to = to || m[2]; }
      else { where.push('(l.from_city LIKE ? OR l.to_city LIKE ? OR l.from_country LIKE ? OR l.to_country LIKE ? OR l.title LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`); }
    }
    if (from) { where.push('(l.from_city LIKE ? OR l.from_country LIKE ?)'); args.push(`%${from}%`, `%${from}%`); }
    if (to) { where.push('(l.to_city LIKE ? OR l.to_country LIKE ?)'); args.push(`%${to}%`, `%${to}%`); }
    if (truck_type) { where.push('l.truck_type = ?'); args.push(truck_type); }
    const UZ = "O'zbekiston";
    if (req.query.scope === 'uz') { // ikkala tomon ham O'zbekiston (kamida biri aniq)
      where.push("l.from_country IN (?, '—') AND l.to_country IN (?, '—') AND (l.from_country = ? OR l.to_country = ?)"); args.push(UZ, UZ, UZ, UZ);
    } else if (req.query.scope === 'intl') { // kamida bir tomoni boshqa davlat
      where.push("(l.from_country NOT IN (?, '—') OR l.to_country NOT IN (?, '—'))"); args.push(UZ, UZ);
    }
    if (req.query.fc) { where.push('l.from_country LIKE ?'); args.push(`%${req.query.fc}%`); }
    if (req.query.tc) { where.push('l.to_country LIKE ?'); args.push(`%${req.query.tc}%`); }
    const rows = all(`${listingSql} WHERE ${where.join(' AND ')} ORDER BY l.id DESC LIMIT 100`, ...args);
    const total = get(`SELECT COUNT(*) AS n FROM listings l WHERE ${where.join(' AND ')}`, ...args.slice(1)).n;
    for (const r of rows.filter((x) => x.distance_km == null && x.distance_try < 3).slice(0, 3)) ensureDistance(r.id); // eski e'lonlarga ham masofa qo'shiladi
    res.json({ total, items: hideContact(rows) });
  });

  app.post('/api/listings', (req, res) => {
    const b = req.body || {};
    const kind = normKind(b.kind);
    if (kind === 'cargo' && req.user.role === 'carrier') return res.status(403).json({ error: "Yuk tashovchi yuk e'lon qila olmaydi" });
    if (kind !== 'cargo' && req.user.role === 'shipper') return res.status(403).json({ error: kind === 'trailer' ? "Yuk egasi prisep e'lon qila olmaydi" : "Yuk egasi transport e'lon qila olmaydi" });
    // Prisep: faqat turgan joyi majburiy ("qayerga" — ixtiyoriy: qayerga olib borish kerak)
    if (!str(b.from_city) || (kind !== 'trailer' && !str(b.to_city))) return res.status(400).json({ error: kind === 'trailer' ? 'Prisep turgan joyni kiriting' : 'Qayerdan va qayerga kiriting' });
    const dk = dbKind(kind);
    if (b.payment && !PAYMENTS.includes(b.payment)) return res.status(400).json({ error: "To'lov turi noto'g'ri" });
    const r = run(`INSERT INTO listings (kind,is_trailer,owner_id,from_city,from_country,to_city,to_country,title,weight,truck_type,payment,price,currency,description,trailer_type,trailer_capacity)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, dk.kind, dk.is_trailer, req.user.id, str(b.from_city), str(b.from_country) || "O'zbekiston",
      str(b.to_city) || '—', str(b.to_country) || (str(b.to_city) ? "O'zbekiston" : '—'), str(b.title), num(b.weight), str(b.truck_type),
      b.payment || null, num(b.price), ['USD', 'RUB'].includes(b.currency) ? b.currency : 'UZS', str(b.description, 1000), str(b.trailer_type), num(b.trailer_capacity));
    const created = get(`${listingSql} WHERE l.id = ?`, req.user.id, r.lastInsertRowid);
    postToGroups(req.user, created);
    ensureDistance(created.id);
    res.status(201).json(hideContact([created])[0]);
  });

  app.get('/api/listings/:id', (req, res) => {
    const l = get(`${listingSql} WHERE l.id = ?`, req.user.id, req.params.id);
    if (!l) return res.status(404).json({ error: 'Topilmadi' });
    // Telefon raqamni faqat egasi yoki faol obunachi ko'radi
    const sub = freeAccess || l.owner_id === req.user.id || activeSub(req.user.id); // freeAccess: hozircha hamma narsa bepul
    l.owner_phone = sub ? get('SELECT phone FROM users WHERE id = ?', l.owner_id).phone : null;
    l.contact_text = sub ? l.contact : null; // guruhdan olingan e'londagi aloqa (telefon yoki @username)
    l.contact_locked = !sub;
    if (l.distance_km == null && l.distance_try < 3) ensureDistance(l.id);
    res.json(hideContact([l])[0]);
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
      req.user.id, normKind(b.kind), str(b.from), str(b.to), str(b.truck_type));
    res.status(201).json(get('SELECT * FROM saved_filters WHERE id = ?', r.lastInsertRowid));
  });
  app.delete('/api/filters/:id', (req, res) => {
    run('DELETE FROM saved_filters WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
    res.json({ ok: true });
  });

  // ---- bosh sahifa statistikasi (haqiqiy ma'lumot): 5 daqiqa keshlanadi, 2 ta so'rov bilan hisoblanadi ----
  let statsCache = { at: 0, data: null };
  app.get('/api/stats', (req, res) => {
    if (statsCache.data && Date.now() - statsCache.at < 300000) return res.json(statsCache.data);
    const kinds = ['cargo', 'transport', 'trailer'];
    const keyOf = (r) => (r.kind === 'cargo' ? 'cargo' : r.is_trailer ? 'trailer' : 'transport');
    const totals = Object.fromEntries(kinds.map((k) => [k, 0]));
    for (const r of all("SELECT kind, is_trailer, COUNT(*) AS n FROM listings WHERE status = 'active' GROUP BY kind, is_trailer")) totals[keyOf(r)] += r.n;
    const since = new Date(Date.now() - 4 * 86400000).toISOString().slice(0, 10);
    const per = {};
    for (const r of all('SELECT date(created_at) AS d, kind, is_trailer, COUNT(*) AS n FROM listings WHERE created_at >= ? GROUP BY d, kind, is_trailer', since)) per[`${keyOf(r)}|${r.d}`] = (per[`${keyOf(r)}|${r.d}`] || 0) + r.n;
    const out = {};
    for (const kind of kinds) {
      const days = [];
      for (let i = 4; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        const day = d.toISOString().slice(0, 10);
        days.push({ day, dow: d.getUTCDay(), count: per[`${kind}|${day}`] || 0 });
      }
      const [prev, last] = [days[3].count, days[4].count];
      out[kind] = { total: totals[kind], days, trend: prev ? Math.round(((last - prev) / prev) * 100) : null };
    }
    statsCache = { at: Date.now(), data: out };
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
      free: !!freeAccess,
      active: rows.filter((s) => s.status === 'active' && s.ends_at > now),
      expired: rows.filter((s) => s.status === 'active' && s.ends_at <= now),
      pending: rows.filter((s) => s.status === 'pending' && s.pay_state !== 'cancelled'),
    });
  });
  // ---- karta orqali to'lov: buyurtma -> foydalanuvchi o'tkazadi va "to'ladim" bosadi (chek bilan) -> admin tasdiqlaydi -> obuna faol ----
  const paySettings = () => Object.fromEntries(all('SELECT key, value FROM settings').map((r) => [r.key, r.value]));
  const fmtCard = (n) => String(n || '').replace(/(\d{4})(?=\d)/g, '$1 ');
  app.get('/api/pay-info', (req, res) => {
    const s = paySettings();
    res.json({ ready: !!s.card_number, card_number: fmtCard(s.card_number), card_holder: s.card_holder || '', card_bank: s.card_bank || '', note: s.pay_note || '' });
  });
  app.post('/api/subscriptions', (req, res) => {
    const plan = planById(req.body?.plan_id);
    if (!plan) return res.status(400).json({ error: 'Tarif topilmadi' });
    const open = all("SELECT * FROM subscriptions WHERE user_id = ? AND status = 'pending' AND pay_state IN ('created','submitted','rejected')", req.user.id);
    const same = open.find((s) => s.plan_id === plan.id);
    if (same) return res.status(200).json({ id: same.id, status: 'pending', amount: same.amount, pay_state: same.pay_state }); // takroriy buyurtma ochilmaydi
    if (open.length >= 3) return res.status(429).json({ error: "Juda ko'p ochiq buyurtma. Avval eskilarini yakunlang yoki bekor qiling" });
    const r = run('INSERT INTO subscriptions (user_id, plan_id, amount) VALUES (?,?,?)', req.user.id, plan.id, plan.price);
    res.status(201).json({ id: r.lastInsertRowid, status: 'pending', amount: plan.price, pay_state: 'created' });
  });
  app.post('/api/subscriptions/:id/paid', (req, res) => {
    const s = get("SELECT * FROM subscriptions WHERE id = ? AND user_id = ? AND status = 'pending'", req.params.id, req.user.id);
    if (!s || !['created', 'rejected'].includes(s.pay_state)) return res.status(404).json({ error: 'Buyurtma topilmadi yoki allaqachon yuborilgan' });
    if (!paySettings().card_number) return res.status(400).json({ error: "To'lov usuli hali sozlanmagan" });
    const card4 = req.body?.card4 ? String(req.body.card4).replace(/\D/g, '') : '';
    if (card4 && card4.length !== 4) return res.status(400).json({ error: 'Karta raqamining oxirgi 4 ta raqamini kiriting' });
    let receipt = null;
    if (req.body?.receipt) {
      const m = String(req.body.receipt).match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!m) return res.status(400).json({ error: 'Chek rasmi noto‘g‘ri (JPG, PNG yoki WebP)' });
      if (m[2].length > 950000) return res.status(413).json({ error: 'Chek rasmi juda katta' });
      receipt = m;
    }
    if (!receipt && !card4) return res.status(400).json({ error: "Chek rasmini yuklang yoki karta oxirgi 4 raqamini kiriting: shunda to'lovni topish oson bo'ladi" });
    run("UPDATE subscriptions SET pay_state = 'submitted', paid_at = ?, payer_card4 = ?, reject_reason = NULL WHERE id = ?", nowIso(), card4 || null, s.id);
    if (receipt) run('INSERT INTO receipts (sub_id, mime, b64) VALUES (?,?,?) ON CONFLICT(sub_id) DO UPDATE SET mime = excluded.mime, b64 = excluded.b64', s.id, receipt[1], receipt[2]);
    for (const id of adminChats()) notify(id, `💳 Yangi to'lov so'rovi #${s.id}\n${planById(s.plan_id)?.title}: ${Number(s.amount).toLocaleString('ru')} so'm\n${[req.user.name, req.user.surname].filter(Boolean).join(' ') || 'Foydalanuvchi'} ${req.user.phone || ''}${card4 ? `\nKarta: ••••${card4}` : ''}\nIlova → Admin panel → To'lovlar`);
    res.json({ ok: true, pay_state: 'submitted' });
  });
  app.post('/api/subscriptions/:id/cancel', (req, res) => {
    run("UPDATE subscriptions SET pay_state = 'cancelled' WHERE id = ? AND user_id = ? AND status = 'pending'", req.params.id, req.user.id);
    res.json({ ok: true });
  });

  // Faol obuna berish (to'lov tasdiqlanganda yoki admin sovg'a qilganda). Mavjud obuna tugagach davom etadi.
  function grantSub(userId, daysCount, planId, amount = 0) {
    const cur = activeSub(userId);
    const start = cur ? new Date(cur.ends_at) : new Date();
    const end = new Date(start.getTime() + daysCount * 86400000);
    run("INSERT INTO subscriptions (user_id, plan_id, amount, status, pay_state, starts_at, ends_at) VALUES (?,?,?,'active','approved',?,?)", userId, planId, amount, start.toISOString(), end.toISOString());
    const u = get('SELECT tg_id FROM users WHERE id = ?', userId);
    if (u?.tg_id) notify(u.tg_id, `✅ Obunangiz faollashtirildi: ${daysCount} kun (${end.toLocaleDateString('ru')} gacha)`);
  }
  function approveSub(s, admin) {
    const plan = planById(s.plan_id);
    const cur = activeSub(s.user_id);
    const start = cur ? new Date(cur.ends_at) : new Date();
    const end = new Date(start.getTime() + (plan?.days || 30) * 86400000);
    run("UPDATE subscriptions SET status = 'active', pay_state = 'approved', starts_at = ?, ends_at = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?", start.toISOString(), end.toISOString(), admin.id, nowIso(), s.id);
    const u = get('SELECT tg_id FROM users WHERE id = ?', s.user_id);
    if (u?.tg_id) notify(u.tg_id, `✅ To'lovingiz tasdiqlandi! Obuna faol: ${plan?.title || ''}, ${end.toLocaleDateString('ru')} gacha.`);
  }
  function isAdmin(u) { return !!u && (u.is_admin === 1 || (!!u.tg_id && adminTgIds.includes(u.tg_id))); }
  const adminChats = () => [...new Set([...adminTgIds, ...all('SELECT tg_id FROM users WHERE is_admin = 1 AND tg_id IS NOT NULL').map((r) => r.tg_id)])];
  registerAdmin(app, { reingest, get, all, run, notify, sendDocument, isAdmin, planById, approveSub, grantSub, adminChats, nowIso });

  // ---- do'stlarni taklif qilish: har 3 ta tasdiqlangan do'st = 3 kunlik obuna ----
  const REF_GOAL = 3;
  const refCode = (userId) => {
    const u = get('SELECT referral_code FROM users WHERE id = ?', userId);
    if (u.referral_code) return u.referral_code;
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (;;) {
      const bytes = crypto.getRandomValues(new Uint8Array(6));
      const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
      if (!get('SELECT 1 FROM users WHERE referral_code = ?', code)) {
        run('UPDATE users SET referral_code = ? WHERE id = ?', code, userId);
        return code;
      }
    }
  };
  function rewardReferrer(referrerId) {
    const confirmed = get('SELECT COUNT(*) AS n FROM users WHERE referred_by = ? AND onboarded = 1', referrerId).n;
    if (confirmed === 0 || confirmed % REF_GOAL !== 0) return;
    const cur = activeSub(referrerId);
    const start = cur ? new Date(cur.ends_at) : new Date();
    const end = new Date(start.getTime() + 3 * 86400000);
    run("INSERT INTO subscriptions (user_id, plan_id, amount, status, starts_at, ends_at) VALUES (?, 'ref3', 0, 'active', ?, ?)", referrerId, start.toISOString(), end.toISOString());
    const u = get('SELECT tg_id FROM users WHERE id = ?', referrerId);
    if (u?.tg_id) notify(u.tg_id, "Tabriklaymiz! 3 ta do'stingiz ro'yxatdan o'tdi: sizga 3 kunlik obuna sovg'a qilindi.");
  }
  app.rewardReferrer = rewardReferrer; // bot ro'yxatdan o'tkazganda ham chaqiriladi
  app.get('/api/referral', (req, res) => {
    const code = refCode(req.user.id);
    const invited = get('SELECT COUNT(*) AS n FROM users WHERE referred_by = ?', req.user.id).n;
    const confirmed = get('SELECT COUNT(*) AS n FROM users WHERE referred_by = ? AND onboarded = 1', req.user.id).n;
    res.json({
      code, goal: REF_GOAL, invited, confirmed, progress: confirmed % REF_GOAL, rewards: Math.floor(confirmed / REF_GOAL),
      link: botUsername ? `https://t.me/${botUsername}?start=${code}` : null,
    });
  });
  app.get('/api/support', (req, res) => res.json({ url: supportUrl || (botUsername ? `https://t.me/${botUsername}` : null), bot: botUsername || null, phone: supportPhone || null }));

  // ---- admin panelga kirish: bitta umumiy parol (ro'yxatdan o'tish kerak emas), urinishlar cheklangan ----
  const adminTries = new Map();
  app.post('/api/admin-login', (req, res) => {
    const pw = String(req.body?.password || '');
    const now = Date.now();
    const tries = (adminTries.get(req.user.id) || []).filter((x) => now - x < 15 * 60000);
    if (tries.length >= 5) return res.status(429).json({ error: "Ko'p urinish. 15 daqiqadan keyin qayta urinib ko'ring." });
    const ok = adminPassword && pw.length === adminPassword.length && [...pw].every((ch, i) => ch === adminPassword[i]);
    if (!ok) { tries.push(now); adminTries.set(req.user.id, tries); return res.status(403).json({ error: "Parol noto'g'ri" }); }
    adminTries.delete(req.user.id);
    run('UPDATE users SET is_admin = 1 WHERE id = ?', req.user.id);
    res.json(publicUser(get('SELECT * FROM users WHERE id = ?', req.user.id)));
  });

  // ---- rol almashtirish so'rovi ----
  app.post('/api/me/role-request', (req, res) => {
    const role = req.body?.role;
    if (!ROLES.includes(role) || role === req.user.role) return res.status(400).json({ error: 'Boshqa rolni tanlang' });
    run('UPDATE users SET role_request = ? WHERE id = ?', role, req.user.id);
    for (const id of adminChats()) notify(id, `Rol so'rovi: ${req.user.name || 'foydalanuvchi'} (#${req.user.id}) ${req.user.role} → ${role}`);
    res.json({ ok: true });
  });

  // ---- akkauntni o'chirish ----
  app.post('/api/me/delete', (req, res) => {
    if (req.body?.confirm !== 'DELETE') return res.status(400).json({ error: 'Tasdiqlanmadi' });
    const id = req.user.id;
    for (const sql of [
      'DELETE FROM messages WHERE from_id = ? OR to_id = ?', 'DELETE FROM favorites WHERE user_id = ?',
      'DELETE FROM favorites WHERE listing_id IN (SELECT id FROM listings WHERE owner_id = ?)',
      'DELETE FROM listings WHERE owner_id = ?', 'DELETE FROM saved_filters WHERE user_id = ?', 'DELETE FROM vehicles WHERE user_id = ?',
      'DELETE FROM subscriptions WHERE user_id = ?', 'DELETE FROM groups WHERE owner_id = ?', 'DELETE FROM group_codes WHERE user_id = ?', 'DELETE FROM sessions WHERE user_id = ?', 'DELETE FROM users WHERE id = ?',
    ]) run(sql, ...Array(sql.split('?').length - 1).fill(id));
    run('UPDATE listings SET dispatcher_id = NULL WHERE dispatcher_id = ?', id);
    res.json({ ok: true });
  });


  // ---- Telegram guruhlarini ulash: yangi e'lonlar guruhga avtomatik tushadi ----
  function postToGroups(user, l) {
    const gs = all('SELECT chat_id FROM groups WHERE owner_id = ? AND autopost = 1', user.id);
    if (!gs.length) return;
    const text = groupPostText(l, user.phone);
    const markup = botUsername ? { inline_keyboard: [[{ text: 'Ilovada ochish', url: `https://t.me/${botUsername}` }]] } : undefined;
    for (const g of gs) notify(g.chat_id, text, markup);
  }
  app.get('/api/groups', (req, res) => res.json(all(`SELECT g.id, g.title, g.autopost, g.ingest, g.mode, g.created_at,
    (SELECT COUNT(*) FROM listings l WHERE l.source_chat = g.chat_id) AS imported
    FROM groups g WHERE g.owner_id = ? ORDER BY g.id DESC`, req.user.id)));
  app.post('/api/groups/code', (req, res) => {
    run('DELETE FROM group_codes WHERE user_id = ? OR expires_at < ?', req.user.id, nowIso());
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => alphabet[b % alphabet.length]).join('');
    const expires = new Date(Date.now() + 15 * 60000).toISOString();
    run('INSERT INTO group_codes (code, user_id, expires_at) VALUES (?,?,?)', code, req.user.id, expires);
    res.json({ code, expires_at: expires, bot: botUsername || null });
  });
  app.post('/api/groups/:id/autopost', (req, res) => {
    run('UPDATE groups SET autopost = ? WHERE id = ? AND owner_id = ?', req.body?.on ? 1 : 0, req.params.id, req.user.id);
    res.json({ ok: true });
  });
  app.post('/api/groups/:id/ingest', (req, res) => {
    run('UPDATE groups SET ingest = ? WHERE id = ? AND owner_id = ?', req.body?.on ? 1 : 0, req.params.id, req.user.id);
    res.json({ ok: true });
  });
  app.post('/api/groups/:id/mode', (req, res) => { // auto: hamma xabar tahlil qilinadi; hashtag: faqat #yuk/#transport belgili xabarlar
    const mode = req.body?.mode === 'hashtag' ? 'hashtag' : 'auto';
    run('UPDATE groups SET mode = ? WHERE id = ? AND owner_id = ?', mode, req.params.id, req.user.id);
    res.json({ ok: true, mode });
  });
  app.get('/api/groups/template', (req, res) => res.json({ text: TEMPLATE }));
  app.post('/api/groups/:id/template', (req, res) => { // namunani guruhga yuboradi (a'zolarga ko'rsatish uchun)
    const g = get('SELECT chat_id FROM groups WHERE id = ? AND owner_id = ?', req.params.id, req.user.id);
    if (!g) return res.status(404).json({ error: 'Guruh topilmadi' });
    notify(g.chat_id, `📌 E'lon berish tartibi\n\nXabarga #yuk (yuk bo'lsa) yoki #transport (mashina bo'lsa) deb yozing va ma'lumotlarni quyidagicha kiriting. Bot uni avtomatik e'lonlarga qo'shadi:\n\n${TEMPLATE}`);
    res.json({ ok: true });
  });
  app.delete('/api/groups/:id', (req, res) => {
    run('DELETE FROM groups WHERE id = ? AND owner_id = ?', req.params.id, req.user.id);
    res.json({ ok: true });
  });

  // ---- dispatcher ish maydoni ----
  const needDispatcher = (req, res, next) => (req.user.role === 'dispatcher' ? next() : res.status(403).json({ error: 'Faqat dispatcher uchun' }));
  app.get('/api/work', needDispatcher, (req, res) => {
    const rows = all(`${listingSql} WHERE l.dispatcher_id = ? AND l.status = 'active' ORDER BY l.id DESC LIMIT 100`, req.user.id, req.user.id);
    res.json({ total: rows.length, items: hideContact(rows) });
  });
  app.post('/api/listings/:id/take', needDispatcher, (req, res) => {
    const l = get("SELECT * FROM listings WHERE id = ? AND kind = 'cargo' AND status = 'active'", req.params.id);
    if (!l) return res.status(404).json({ error: 'Topilmadi' });
    if (l.dispatcher_id && l.dispatcher_id !== req.user.id) return res.status(409).json({ error: 'Bu yuk boshqa dispatcherda' });
    run('UPDATE listings SET dispatcher_id = ? WHERE id = ?', req.user.id, l.id);
    res.json({ ok: true });
  });
  app.post('/api/listings/:id/release', needDispatcher, (req, res) => {
    run('UPDATE listings SET dispatcher_id = NULL WHERE id = ? AND dispatcher_id = ?', req.params.id, req.user.id);
    res.json({ ok: true });
  });

  // ---- admin: rol so'rovlari ----
  app.get('/api/admin/role-requests', (req, res) => {
    if (!isAdmin(req.user)) return res.status(403).json({ error: 'Ruxsat yo‘q' });
    res.json(all('SELECT id, name, surname, phone, role, role_request FROM users WHERE role_request IS NOT NULL'));
  });
  app.post('/api/admin/role-requests/:id/approve', (req, res) => {
    if (!isAdmin(req.user)) return res.status(403).json({ error: 'Ruxsat yo‘q' });
    const u = get('SELECT * FROM users WHERE id = ? AND role_request IS NOT NULL', req.params.id);
    if (!u) return res.status(404).json({ error: 'Topilmadi' });
    run('UPDATE users SET role = role_request, role_request = NULL WHERE id = ?', u.id);
    if (u.tg_id) notify(u.tg_id, 'Rol almashtirish so‘rovingiz tasdiqlandi.');
    res.json({ ok: true });
  });

  // ---- tayyor sayt ----
  const here = (() => { try { return path.dirname(fileURLToPath(import.meta.url)); } catch { return '.'; } })();
  const dist = path.join(here, '../web/dist');
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res, next) => res.sendFile(path.join(dist, 'index.html'), (e) => e && next()));
  return app;
}
