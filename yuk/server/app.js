import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateInitData } from './telegram.js';

const ROLES = ['dispatcher', 'driver', 'broker'];
const OWNER_ROLES = ['dispatcher', 'broker'];
const NEXT = { assigned: ['in_transit'], in_transit: ['delivered'] };
const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));
const str = (v, max = 200) => (v == null ? null : String(v).trim().slice(0, max) || null);

export function createApp({ db, botToken, devAuth = false, notify = async () => {} }) {
  const app = express();
  app.use(express.json({ limit: '50kb' }));

  // ---- autentifikatsiya ----
  app.use('/api', (req, res, next) => {
    let tg = null;
    if (devAuth && req.get('x-dev-user')) {
      const id = Number(req.get('x-dev-user'));
      if (Number.isInteger(id)) tg = { id, first_name: `Dev ${id}` };
    }
    if (!tg) tg = validateInitData(req.get('x-init-data'), botToken);
    if (!tg) return res.status(401).json({ error: 'Telegram orqali kiring' });
    let user = db.prepare('SELECT * FROM users WHERE tg_id = ?').get(tg.id);
    if (!user) {
      db.prepare('INSERT INTO users (tg_id, name) VALUES (?, ?)')
        .run(tg.id, [tg.first_name, tg.last_name].filter(Boolean).join(' '));
      user = db.prepare('SELECT * FROM users WHERE tg_id = ?').get(tg.id);
    }
    req.user = user;
    next();
  });
  const need = (...roles) => (req, res, next) =>
    roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Ruxsat yo‘q' });

  const get = (sql, ...a) => db.prepare(sql).get(...a);
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);

  app.get('/api/me', (req, res) => res.json(req.user));

  app.post('/api/profile', (req, res) => {
    const b = req.body || {};
    const role = req.user.role || b.role; // rolni faqat bir marta tanlash mumkin
    if (!ROLES.includes(role)) return res.status(400).json({ error: 'Rolni tanlang' });
    const inn = str(b.inn, 9);
    if (inn && !/^\d{9}$/.test(inn)) return res.status(400).json({ error: 'INN 9 xonali bo‘lishi kerak' });
    run('UPDATE users SET role=?, name=COALESCE(?, name), phone=?, inn=?, org=? WHERE id=?',
      role, str(b.name), str(b.phone, 30), inn, str(b.org), req.user.id);
    res.json(get('SELECT * FROM users WHERE id = ?', req.user.id));
  });

  // ---- mashinalar (haydovchi) ----
  app.get('/api/vehicles', need('driver'), (req, res) =>
    res.json(all('SELECT * FROM vehicles WHERE user_id = ?', req.user.id)));
  app.post('/api/vehicles', need('driver'), (req, res) => {
    const b = req.body || {};
    if (!str(b.type) || !str(b.plate)) return res.status(400).json({ error: 'Turi va davlat raqami kerak' });
    const r = run('INSERT INTO vehicles (user_id,type,plate,capacity,tech_passport,insurance_until) VALUES (?,?,?,?,?,?)',
      req.user.id, str(b.type), str(b.plate, 20), num(b.capacity), str(b.tech_passport), str(b.insurance_until, 10));
    res.status(201).json(get('SELECT * FROM vehicles WHERE id = ?', r.lastInsertRowid));
  });
  app.delete('/api/vehicles/:id', need('driver'), (req, res) => {
    run('DELETE FROM vehicles WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
    res.json({ ok: true });
  });

  // ---- yuklar ----
  const loadSql = `SELECT l.*, o.name AS owner_name, o.org AS owner_org, o.phone AS owner_phone,
      d.name AS driver_name, d.phone AS driver_phone,
      (SELECT COUNT(*) FROM offers WHERE load_id = l.id) AS offers_count
    FROM loads l JOIN users o ON o.id = l.owner_id LEFT JOIN users d ON d.id = l.driver_id`;

  app.get('/api/loads', (req, res) => {
    const { from, to, mine } = req.query;
    const where = [], args = [];
    if (OWNER_ROLES.includes(req.user.role)) { where.push('l.owner_id = ?'); args.push(req.user.id); }
    else if (mine) { where.push('l.driver_id = ?'); args.push(req.user.id); }
    else where.push("l.status = 'open'");
    if (from) { where.push('l.from_city LIKE ?'); args.push(`%${from}%`); }
    if (to) { where.push('l.to_city LIKE ?'); args.push(`%${to}%`); }
    res.json(all(`${loadSql} WHERE ${where.join(' AND ')} ORDER BY l.id DESC LIMIT 200`, ...args));
  });

  app.post('/api/loads', need(...OWNER_ROLES), (req, res) => {
    const b = req.body || {};
    if (!str(b.from_city) || !str(b.to_city)) return res.status(400).json({ error: 'Qayerdan va qayerga kiriting' });
    const r = run(`INSERT INTO loads (owner_id,from_city,to_city,weight,truck_type,price,commission,description)
      VALUES (?,?,?,?,?,?,?,?)`, req.user.id, str(b.from_city), str(b.to_city), num(b.weight),
      str(b.truck_type), num(b.price), req.user.role === 'broker' ? num(b.commission) : null, str(b.description, 1000));
    res.status(201).json(get(`${loadSql} WHERE l.id = ?`, r.lastInsertRowid));
  });

  app.get('/api/loads/:id', (req, res) => {
    const load = get(`${loadSql} WHERE l.id = ?`, req.params.id);
    if (!load) return res.status(404).json({ error: 'Topilmadi' });
    const isOwner = load.owner_id === req.user.id;
    // Egasi barcha takliflarni, haydovchi faqat o'zinikini ko'radi
    load.offers = isOwner
      ? all(`SELECT f.*, u.name AS driver_name, u.phone AS driver_phone FROM offers f
             JOIN users u ON u.id = f.driver_id WHERE f.load_id = ? ORDER BY f.price`, load.id)
      : all('SELECT * FROM offers WHERE load_id = ? AND driver_id = ?', load.id, req.user.id);
    if (!isOwner && load.driver_id !== req.user.id) { delete load.owner_phone; delete load.driver_phone; }
    res.json(load);
  });

  // ---- takliflar ----
  app.post('/api/loads/:id/offers', need('driver'), (req, res) => {
    const load = get('SELECT * FROM loads WHERE id = ?', req.params.id);
    if (!load || load.status !== 'open') return res.status(400).json({ error: 'Yuk ochiq emas' });
    const price = num(req.body?.price);
    if (!price || price <= 0) return res.status(400).json({ error: 'Narxni kiriting' });
    run(`INSERT INTO offers (load_id,driver_id,price,comment) VALUES (?,?,?,?)
         ON CONFLICT(load_id,driver_id) DO UPDATE SET price=excluded.price, comment=excluded.comment, status='pending'`,
      load.id, req.user.id, price, str(req.body?.comment, 500));
    const owner = get('SELECT tg_id FROM users WHERE id = ?', load.owner_id);
    notify(owner.tg_id, `Yangi taklif: ${load.from_city} → ${load.to_city}, ${price} so‘m (${req.user.name || 'haydovchi'})`);
    res.status(201).json({ ok: true });
  });

  app.post('/api/offers/:id/accept', need(...OWNER_ROLES), (req, res) => {
    const offer = get(`SELECT f.*, l.owner_id, l.status AS load_status, l.from_city, l.to_city
      FROM offers f JOIN loads l ON l.id = f.load_id WHERE f.id = ?`, req.params.id);
    if (!offer || offer.owner_id !== req.user.id) return res.status(404).json({ error: 'Topilmadi' });
    if (offer.load_status !== 'open') return res.status(400).json({ error: 'Yuk allaqachon band' });
    run("UPDATE offers SET status='accepted' WHERE id = ?", offer.id);
    run("UPDATE offers SET status='rejected' WHERE load_id = ? AND id != ?", offer.load_id, offer.id);
    run("UPDATE loads SET status='assigned', driver_id=?, price=? WHERE id = ?", offer.driver_id, offer.price, offer.load_id);
    const drv = get('SELECT tg_id FROM users WHERE id = ?', offer.driver_id);
    notify(drv.tg_id, `Taklifingiz qabul qilindi: ${offer.from_city} → ${offer.to_city}`);
    res.json({ ok: true });
  });

  // ---- reys holati ----
  app.post('/api/loads/:id/status', (req, res) => {
    const load = get('SELECT * FROM loads WHERE id = ?', req.params.id);
    const status = req.body?.status;
    if (!load) return res.status(404).json({ error: 'Topilmadi' });
    const isOwner = load.owner_id === req.user.id, isDriver = load.driver_id === req.user.id;
    let ok = false;
    if (isDriver && NEXT[load.status]?.includes(status)) ok = true;
    if (isOwner && status === 'cancelled' && ['open', 'assigned'].includes(load.status)) ok = true;
    if (!ok) return res.status(400).json({ error: 'Bu holatga o‘tib bo‘lmaydi' });
    run('UPDATE loads SET status = ? WHERE id = ?', status, load.id);
    const other = get('SELECT tg_id FROM users WHERE id = ?', isDriver ? load.owner_id : load.driver_id);
    if (other) notify(other.tg_id, `Reys holati: ${load.from_city} → ${load.to_city} — ${status}`);
    res.json({ ok: true });
  });

  // ---- tayyor sayt ----
  const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../web/dist');
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res, next) => res.sendFile(path.join(dist, 'index.html'), (e) => e && next()));
  return app;
}
