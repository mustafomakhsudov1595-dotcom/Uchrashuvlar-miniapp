// Admin panel API: statistika, foydalanuvchilar, to'lovlar (karta o'tkazmasini tasdiqlash), e'lonlar, sozlamalar.
// h: app.js dan beriladigan yordamchilar.

const csvCell = (v) => { const s = v == null ? '' : String(v); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCsv = (rows, cols) => '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n');

const SETTING_KEYS = ['card_number', 'card_holder', 'card_bank', 'pay_note'];

export function registerAdmin(app, h) {
  const { reingest, get, all, run, notify, sendDocument, isAdmin, planById, approveSub, grantSub, adminChats, nowIso } = h;
  const need = (req, res, next) => (isAdmin(req.user) ? next() : res.status(403).json({ error: 'Ruxsat yo‘q' }));
  const days = (n) => Array.from({ length: n }, (_, i) => new Date(Date.now() - (n - 1 - i) * 86400000).toISOString().slice(0, 10));
  const like = (q) => `%${String(q).replace(/[%_]/g, '')}%`;

  // ---- sozlamalar (karta) ----
  const settings = () => Object.fromEntries(all('SELECT key, value FROM settings').map((r) => [r.key, r.value]));
  h.paySettings = settings;
  app.get('/api/admin/settings', need, (req, res) => res.json(settings()));
  app.put('/api/admin/settings', need, (req, res) => {
    const b = req.body || {};
    const out = {};
    if (b.card_number !== undefined) {
      const digits = String(b.card_number).replace(/\D/g, '');
      if (digits && (digits.length < 12 || digits.length > 19)) return res.status(400).json({ error: "Karta raqami 12–19 xonali bo'lishi kerak" });
      out.card_number = digits;
    }
    for (const k of ['card_holder', 'card_bank', 'pay_note']) if (b[k] !== undefined) out[k] = String(b[k]).trim().slice(0, 200);
    for (const [k, v] of Object.entries(out)) {
      if (!SETTING_KEYS.includes(k)) continue;
      run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', k, v);
    }
    res.json(settings());
  });

  // ---- statistika ----
  let adminStats = { at: 0, data: null };
  app.get('/api/admin/stats', need, (req, res) => {
    if (adminStats.data && Date.now() - adminStats.at < 60000) return res.json(adminStats.data);
    const n = (sql, ...a) => get(sql, ...a).n;
    const now = nowIso(), d7 = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 19).replace('T', ' '), d30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 19).replace('T', ' ');
    const UZ = "O'zbekiston";
    const range = days(14);
    const data = {
      users: {
        total: n('SELECT COUNT(*) AS n FROM users'), onboarded: n('SELECT COUNT(*) AS n FROM users WHERE onboarded = 1'),
        with_phone: n('SELECT COUNT(*) AS n FROM users WHERE phone IS NOT NULL'), telegram: n('SELECT COUNT(*) AS n FROM users WHERE tg_id IS NOT NULL'),
        blocked: n('SELECT COUNT(*) AS n FROM users WHERE blocked = 1'),
        new7: n('SELECT COUNT(*) AS n FROM users WHERE created_at >= ?', d7), new30: n('SELECT COUNT(*) AS n FROM users WHERE created_at >= ?', d30),
        by_role: all("SELECT COALESCE(role, 'Ro''yxatdan o''tmagan') AS role, COUNT(*) AS n FROM users GROUP BY role"),
        daily: range.map((d) => ({ day: d, n: n('SELECT COUNT(*) AS n FROM users WHERE date(created_at) = ?', d) })),
      },
      listings: {
        total: n('SELECT COUNT(*) AS n FROM listings'), active: n("SELECT COUNT(*) AS n FROM listings WHERE status = 'active'"),
        cargo: n("SELECT COUNT(*) AS n FROM listings WHERE kind = 'cargo'"), transport: n("SELECT COUNT(*) AS n FROM listings WHERE kind = 'transport'"),
        from_groups: n("SELECT COUNT(*) AS n FROM listings WHERE source = 'group'"), from_app: n("SELECT COUNT(*) AS n FROM listings WHERE source = 'app'"),
        domestic: n("SELECT COUNT(*) AS n FROM listings WHERE from_country IN (?, '—') AND to_country IN (?, '—') AND (from_country = ? OR to_country = ?)", UZ, UZ, UZ, UZ),
        international: n("SELECT COUNT(*) AS n FROM listings WHERE from_country NOT IN (?, '—') OR to_country NOT IN (?, '—')", UZ, UZ),
        no_route: n("SELECT COUNT(*) AS n FROM listings WHERE from_city = '—' AND to_city = '—'"),
        today: n("SELECT COUNT(*) AS n FROM listings WHERE date(created_at) = date('now')"),
        daily: range.map((d) => ({ day: d, cargo: n("SELECT COUNT(*) AS n FROM listings WHERE kind = 'cargo' AND date(created_at) = ?", d), transport: n("SELECT COUNT(*) AS n FROM listings WHERE kind = 'transport' AND date(created_at) = ?", d) })),
        top_routes: all("SELECT from_city, to_city, COUNT(*) AS n FROM listings WHERE from_city != '—' AND to_city != '—' GROUP BY from_city, to_city ORDER BY n DESC LIMIT 5"),
        avg_km: n('SELECT COALESCE(ROUND(AVG(distance_km)), 0) AS n FROM listings WHERE distance_km IS NOT NULL'),
      },
      subs: {
        active_users: n("SELECT COUNT(DISTINCT user_id) AS n FROM subscriptions WHERE status = 'active' AND ends_at > ?", now),
        revenue_total: n("SELECT COALESCE(SUM(amount), 0) AS n FROM subscriptions WHERE status = 'active' AND amount > 0"),
        revenue_30: n("SELECT COALESCE(SUM(amount), 0) AS n FROM subscriptions WHERE status = 'active' AND amount > 0 AND starts_at >= ?", new Date(Date.now() - 30 * 864e5).toISOString()),
        paid_orders: n("SELECT COUNT(*) AS n FROM subscriptions WHERE status = 'active' AND amount > 0"),
        gifts: n("SELECT COUNT(*) AS n FROM subscriptions WHERE status = 'active' AND amount = 0"),
        queue: n("SELECT COUNT(*) AS n FROM subscriptions WHERE status = 'pending' AND pay_state = 'submitted'"),
      },
      groups: { connected: n('SELECT COUNT(*) AS n FROM groups'), imported: n("SELECT COUNT(*) AS n FROM listings WHERE source = 'group'") },
      chats: { messages: n('SELECT COUNT(*) AS n FROM messages') },
    };
    adminStats = { at: Date.now(), data };
    res.json(data);
  });

  // ---- foydalanuvchilar ----
  app.get('/api/admin/users', need, (req, res) => {
    const where = [], args = [];
    if (req.query.q) { where.push('(u.name LIKE ? OR u.surname LIKE ? OR u.phone LIKE ? OR u.email LIKE ? OR u.org LIKE ? OR CAST(u.id AS TEXT) = ?)'); args.push(...Array(5).fill(like(req.query.q)), String(req.query.q).trim()); }
    if (req.query.role) { where.push('u.role = ?'); args.push(req.query.role); }
    const W = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = Math.max(0, Number(req.query.offset) || 0);
    res.json({
      total: get(`SELECT COUNT(*) AS n FROM users u ${W}`, ...args).n,
      items: all(`SELECT u.id, u.name, u.surname, u.phone, u.email, u.role, u.org, u.inn, u.created_at, u.blocked, u.is_admin, u.onboarded, u.tg_id IS NOT NULL AS tg,
        (SELECT COUNT(*) FROM listings l WHERE l.owner_id = u.id) AS listings,
        (SELECT MAX(ends_at) FROM subscriptions s WHERE s.user_id = u.id AND s.status = 'active') AS sub_until
        FROM users u ${W} ORDER BY u.id DESC LIMIT 30 OFFSET ?`, ...args, offset),
    });
  });
  app.post('/api/admin/users/:id/block', need, (req, res) => {
    const u = get('SELECT * FROM users WHERE id = ?', req.params.id);
    if (!u) return res.status(404).json({ error: 'Topilmadi' });
    if (u.id === req.user.id || isAdmin(u)) return res.status(400).json({ error: 'Adminni bloklab bo‘lmaydi' });
    run('UPDATE users SET blocked = ? WHERE id = ?', req.body?.on ? 1 : 0, u.id);
    if (req.body?.on) run('DELETE FROM sessions WHERE user_id = ?', u.id);
    res.json({ ok: true });
  });
  app.post('/api/admin/users/:id/admin', need, (req, res) => {
    const u = get('SELECT * FROM users WHERE id = ?', req.params.id);
    if (!u) return res.status(404).json({ error: 'Topilmadi' });
    const on = !!req.body?.on;
    if (!on && get('SELECT COUNT(*) AS n FROM users WHERE is_admin = 1').n <= 1 && u.is_admin) return res.status(400).json({ error: 'Oxirgi adminni olib tashlab bo‘lmaydi' });
    run('UPDATE users SET is_admin = ? WHERE id = ?', on ? 1 : 0, u.id);
    res.json({ ok: true });
  });
  app.post('/api/admin/users/:id/grant', need, (req, res) => {
    const d = Math.floor(Number(req.body?.days));
    if (!(d >= 1 && d <= 365)) return res.status(400).json({ error: 'Kun soni 1–365 bo‘lsin' });
    const u = get('SELECT id FROM users WHERE id = ?', req.params.id);
    if (!u) return res.status(404).json({ error: 'Topilmadi' });
    grantSub(u.id, d, 'grant');
    res.json({ ok: true });
  });

  // ---- to'lovlar ----
  const payRows = (where, order, limit = 50) => all(`SELECT s.id, s.user_id, s.plan_id, s.amount, s.status, s.pay_state, s.created_at, s.paid_at, s.payer_card4, s.reject_reason, s.reviewed_at,
      s.starts_at, s.ends_at, u.name, u.surname, u.phone, EXISTS (SELECT 1 FROM receipts r WHERE r.sub_id = s.id) AS has_receipt
      FROM subscriptions s JOIN users u ON u.id = s.user_id WHERE ${where} ORDER BY ${order} LIMIT ${limit}`).map((r) => ({ ...r, title: planById(r.plan_id)?.title || r.plan_id }));
  app.get('/api/admin/payments', need, (req, res) => {
    const state = req.query.state;
    if (state === 'history') return res.json(payRows("(s.status = 'active' AND s.amount > 0) OR s.pay_state = 'rejected'", 's.id DESC', 100));
    if (state === 'open') return res.json(payRows("s.status = 'pending' AND s.pay_state = 'created'", 's.id DESC'));
    res.json(payRows("s.status = 'pending' AND s.pay_state = 'submitted'", 's.id ASC')); // navbat: eng eskisi birinchi
  });
  app.get('/api/admin/payments/:id/receipt', need, (req, res) => {
    const r = get('SELECT mime, b64 FROM receipts WHERE sub_id = ?', req.params.id);
    if (!r) return res.status(404).json({ error: 'Chek yuklanmagan' });
    res.json({ mime: r.mime, data: r.b64 });
  });
  app.post('/api/admin/payments/:id/approve', need, (req, res) => {
    const s = get("SELECT * FROM subscriptions WHERE id = ? AND status = 'pending'", req.params.id);
    if (!s) return res.status(404).json({ error: 'Topilmadi yoki allaqachon ko‘rib chiqilgan' });
    approveSub(s, req.user);
    res.json({ ok: true });
  });
  app.post('/api/admin/payments/:id/reject', need, (req, res) => {
    const s = get("SELECT * FROM subscriptions WHERE id = ? AND status = 'pending'", req.params.id);
    if (!s) return res.status(404).json({ error: 'Topilmadi yoki allaqachon ko‘rib chiqilgan' });
    const reason = String(req.body?.reason || '').trim().slice(0, 200) || "To'lov topilmadi";
    run("UPDATE subscriptions SET pay_state = 'rejected', reject_reason = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?", reason, req.user.id, nowIso(), s.id);
    const u = get('SELECT tg_id FROM users WHERE id = ?', s.user_id);
    if (u?.tg_id) notify(u.tg_id, `❌ To'lovingiz tasdiqlanmadi (#${s.id}): ${reason}\nIlovada Menyu → Obunalar orqali qayta yuboring yoki yordamga yozing.`);
    res.json({ ok: true });
  });
  // Eski yo'l (qo'lda faollashtirish) — endi shu oqimga ulangan
  app.post('/api/admin/subscriptions/:id/activate', need, (req, res) => {
    const s = get("SELECT * FROM subscriptions WHERE id = ? AND status = 'pending'", req.params.id);
    if (!s) return res.status(404).json({ error: 'Topilmadi' });
    approveSub(s, req.user);
    res.json({ ok: true });
  });
  app.get('/api/admin/subscriptions', need, (req, res) => res.json(payRows("s.status = 'pending'", 's.id')));

  // ---- e'lonlar (moderatsiya) ----
  app.get('/api/admin/listings', need, (req, res) => {
    const where = [], args = [];
    if (req.query.q) { where.push('(l.from_city LIKE ? OR l.to_city LIKE ? OR l.description LIKE ? OR u.name LIKE ? OR l.author LIKE ?)'); args.push(...Array(5).fill(like(req.query.q))); }
    if (req.query.source === 'group' || req.query.source === 'app') { where.push('l.source = ?'); args.push(req.query.source); }
    const W = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = Math.max(0, Number(req.query.offset) || 0);
    res.json({
      total: get(`SELECT COUNT(*) AS n FROM listings l JOIN users u ON u.id = l.owner_id ${W}`, ...args).n,
      items: all(`SELECT l.id, l.kind, l.from_city, l.from_country, l.to_city, l.to_country, l.weight, l.truck_type, l.status, l.source, l.source_title, l.author, l.contact,
        l.distance_km, l.created_at, substr(l.description, 1, 160) AS description, u.name AS owner_name
        FROM listings l JOIN users u ON u.id = l.owner_id ${W} ORDER BY l.id DESC LIMIT 30 OFFSET ?`, ...args, offset),
    });
  });
  app.delete('/api/admin/listings/:id', need, (req, res) => {
    run('DELETE FROM favorites WHERE listing_id = ?', req.params.id);
    run('DELETE FROM listings WHERE id = ?', req.params.id);
    res.json({ ok: true });
  });

  // ---- guruh jurnali: bot guruhdagi xabarlar bilan nima qilgani (e'longa o'xshagan xabarlar) ----
  app.get('/api/admin/ingest-log', need, (req, res) => {
    const f = req.query.filter;
    const W = f === 'saved' ? 'WHERE saved > 0' : f === 'skipped' ? 'WHERE saved = 0' : '';
    res.json({
      stats: all("SELECT reason, COUNT(*) AS n FROM ingest_log GROUP BY reason ORDER BY n DESC"),
      items: all(`SELECT id, at, chat_id, title, author, username, text, reason, saved FROM ingest_log ${W} ORDER BY id DESC LIMIT 60`),
    });
  });
  app.post('/api/admin/ingest-log/:id/import', need, async (req, res) => {
    const r = await reingest(Number(req.params.id));
    if (!r.ok) return res.status(404).json({ error: r.error });
    res.json(r);
  });

  // ---- CSV eksport: fayl adminning Telegramiga yuboriladi (WebView'da yuklab olishdan ishonchliroq) ----
  app.post('/api/admin/export', need, (req, res) => {
    if (!req.user.tg_id) return res.status(400).json({ error: 'Fayl Telegram orqali yuboriladi: Telegramdan kiring' });
    const kind = req.body?.kind;
    let csv, name;
    if (kind === 'users') {
      const rows = all(`SELECT u.id, u.name, u.surname, u.phone, u.email, u.role, u.org, u.inn, u.location, u.lang, u.created_at, u.onboarded, u.blocked,
        (SELECT COUNT(*) FROM listings l WHERE l.owner_id = u.id) AS listings, (SELECT MAX(ends_at) FROM subscriptions s WHERE s.user_id = u.id AND s.status = 'active') AS subscription_until FROM users u ORDER BY u.id`);
      csv = toCsv(rows, ['id', 'name', 'surname', 'phone', 'email', 'role', 'org', 'inn', 'location', 'lang', 'created_at', 'onboarded', 'blocked', 'listings', 'subscription_until']); name = 'foydalanuvchilar.csv';
    } else if (kind === 'listings') {
      const rows = all(`SELECT l.id, l.kind, l.from_city, l.from_country, l.to_city, l.to_country, l.weight, l.truck_type, l.trailer_type, l.price, l.distance_km, l.status, l.source, l.source_title, l.author, l.contact, l.created_at, u.name AS owner, l.description FROM listings l JOIN users u ON u.id = l.owner_id ORDER BY l.id`);
      csv = toCsv(rows, ['id', 'kind', 'from_city', 'from_country', 'to_city', 'to_country', 'weight', 'truck_type', 'trailer_type', 'price', 'distance_km', 'status', 'source', 'source_title', 'author', 'contact', 'created_at', 'owner', 'description']); name = 'elonlar.csv';
    } else if (kind === 'payments') {
      const rows = all(`SELECT s.id, u.name, u.phone, s.plan_id, s.amount, s.status, s.pay_state, s.created_at, s.paid_at, s.starts_at, s.ends_at, s.reject_reason FROM subscriptions s JOIN users u ON u.id = s.user_id WHERE s.amount > 0 ORDER BY s.id`);
      csv = toCsv(rows, ['id', 'name', 'phone', 'plan_id', 'amount', 'status', 'pay_state', 'created_at', 'paid_at', 'starts_at', 'ends_at', 'reject_reason']); name = 'tolovlar.csv';
    } else return res.status(400).json({ error: 'Noma’lum eksport turi' });
    sendDocument(req.user.tg_id, name, csv);
    res.json({ ok: true, file: name });
  });
}
