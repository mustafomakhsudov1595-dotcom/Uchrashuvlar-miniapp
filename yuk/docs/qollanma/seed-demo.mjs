// Demo baza: butunlay uydirma ma'lumotlar (haqiqiy odamlar/raqamlar emas)
import fs from 'node:fs';
process.env.DB_FILE = '/tmp/claude-0/-home-user-Uchrashuvlar-miniapp/265575d5-758f-5ed9-aa05-72c6887c1e8c/scratchpad/demo/demo.db';
const { openDb } = await import('/home/user/Uchrashuvlar-miniapp/yuk/server/db-node.js');
fs.rmSync(process.env.DB_FILE, { force: true });
const db = openDb();
const day = (n, h = 10) => new Date(Date.now() - n * 86400000 - (24 - h) * 3600000 * 0).toISOString();
const NAMES = ['Anvar Karimov', 'Dilshod Aliyev', 'Bekzod Rahimov', 'Jasur Tursunov', 'Sardor Ismoilov', 'Otabek Yusupov', 'Farrux Abdullayev', 'Ulug\'bek Nazarov', 'Shahzod Qodirov', 'Rustam Saidov', 'Mansur Hakimov', 'Akmal Ergashev', 'Nodir Sobirov', 'Sherzod Mirzayev', 'Aziz Normatov', 'Davron Xolmatov', 'Islom Berdiyev', 'Bobur Sharipov', 'Eldor Umarov', 'Zafar Murodov', 'Javlon Rashidov', 'Sanjar Toshpulatov', 'Timur Ganiyev', 'Alisher Boboev', 'Laziz Orifov', 'Murod Jo\'rayev', 'Husan Kamolov', 'Ilhom Zokirov', 'Jahongir Ahmedov', 'Komil Botirov'];
const ROLES = ['carrier', 'carrier', 'carrier', 'shipper', 'shipper', 'dispatcher'];
const ORGS = ['Silk Road Logistics', 'Tez Yuk MChJ', 'Buxoro Trans', null, null, 'Orient Cargo', null];
const ins = db.prepare('INSERT INTO users (tg_id, phone, name, role, org, onboarded, created_at, lang) VALUES (?,?,?,?,?,1,?,?)');
NAMES.forEach((n, i) => ins.run(1000 + i, `+99890${String(1000000 + i * 7341).slice(0, 7)}`, n, ROLES[i % ROLES.length], ORGS[i % ORGS.length], day(Math.floor(i / 2.2)), 'uz'));
db.prepare("INSERT INTO users (tg_id, name, onboarded, created_at, lang) VALUES (2000, 'Yangi mijoz', 0, ?, 'uz')").run(day(0));

const R = [['Buxoro', "O'zbekiston", 'Saraxs', 'Eron', 629, 'Tent'], ['Toshkent', "O'zbekiston", 'Moskva', 'Rossiya', 3300, 'Tent'], ['Samarqand', "O'zbekiston", 'Buxoro', "O'zbekiston", 271, 'Gazel'],
  ['Andijon', "O'zbekiston", 'Toshkent', "O'zbekiston", 480, 'Ref'], ["Farg'ona", "O'zbekiston", 'Almati', "Qozog'iston", 1100, 'Tent'], ['Buxoro', "O'zbekiston", 'Tehron', 'Eron', 1644, 'Ref'],
  ['Toshkent', "O'zbekiston", 'Dubay', 'BAA', 4100, 'Ref'], ['Namangan', "O'zbekiston", 'Novosibirsk', 'Rossiya', 3900, 'Tent'], ['Xorazm', "O'zbekiston", 'Toshkent', "O'zbekiston", 900, 'Tent'], ['Qarshi', "O'zbekiston", 'Termiz', "O'zbekiston", 260, 'Samosval']];
const li = db.prepare(`INSERT INTO listings (kind, is_trailer, owner_id, from_city, from_country, to_city, to_country, weight, truck_type, distance_km, description, source, source_chat, source_msg, source_title, author, created_at, status)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'active')`);
for (let i = 0; i < 64; i++) {
  const r = R[i % R.length], d = Math.floor(i / 5), grp = i % 3 !== 0;
  li.run(i % 7 === 3 ? 'transport' : 'cargo', i % 14 === 3 ? 1 : 0, 1 + (i % 30), r[0], r[1], r[2], r[3], 10 + (i % 12), r[5], r[4], `${r[0]} ${r[2]} yuk bor ${r[5]} srochna`, grp ? 'group' : 'app', grp ? -1001000000000 - (i % 3) : null, grp ? 100 + i : null, grp ? ['Yuk markazi', 'Olot Bojxona Posti', 'Logistika UZ'][i % 3] : null, grp ? NAMES[i % 30].split(' ')[0] : null, day(d, 8 + (i % 12)));
}
db.prepare('INSERT INTO groups (chat_id, title, owner_id) VALUES (-1001000000000, ?, 1), (-1001000000001, ?, 2)').run('Yuk markazi', 'Olot Bojxona Posti');

// to'lovlar: 3 ta tasdiq kutayotgan (chek bilan), 2 ta tasdiqlangan
const sub = db.prepare("INSERT INTO subscriptions (user_id, plan_id, amount, status, pay_state, paid_at, payer_card4, starts_at, ends_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)");
const rec = db.prepare('INSERT INTO receipts (sub_id, mime, b64) VALUES (?,?,?)');
const png = fs.readFileSync('/tmp/claude-0/-home-user-Uchrashuvlar-miniapp/265575d5-758f-5ed9-aa05-72c6887c1e8c/scratchpad/demo/chek.png').toString('base64');
for (const [u, plan, amt, c4] of [[3, 'm1', 60000, '4417'], [5, 'm3', 150000, '9860'], [8, 'd3', 20000, '2201']]) {
  const id = sub.run(u, plan, amt, 'pending', 'submitted', new Date(Date.now() - 3600000 * (u)).toISOString(), c4, null, null, day(0)).lastInsertRowid;
  rec.run(id, 'image/png', png);
}
for (const [u, plan, amt, d] of [[2, 'm1', 60000, 6], [4, 'm1', 60000, 12], [6, 'm3', 150000, 20], [9, 'd3', 20000, 3]]) {
  sub.run(u, plan, amt, 'active', 'approved', day(d), '8600', day(d), new Date(Date.now() + 86400000 * 20).toISOString(), day(d));
}
// karta sozlamalari (uydirma)
for (const [k, v] of [['card_number', '8600 1234 5678 9012'], ['card_holder', 'ISM FAMILIYA'], ['card_bank', 'Uzcard'], ['pay_note', "Izohga telefon raqamingizni yozing"]]) db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(k, v);
// guruh jurnali
const lg = db.prepare('INSERT INTO ingest_log (at, chat_id, message_id, title, author, text, reason, saved) VALUES (?,?,?,?,?,?,?,?)');
const T = [['Buxoro Saraxs yuk bor 22 tonna tent, srochna', 'saved-rule', 1], ['Assalomu alaykum hammaga', 'not-listing', 0], ['Toshkent Moskva 20t ref kerak', 'saved-rule+ai', 1], ['Buxoro Tehron yuk bor', 'duplicate', 0], ['Samarqand Buxoro gazel kerak', 'saved-rule', 1], ['Xorazm Toshkent tent bor 18 tonna', 'saved-ai', 1], ['Reklama: arzon telefonlar', 'not-listing', 0], ["Andijon Toshkent 5 tonna ref yuk bor", 'saved-rule-x2', 2]];
T.forEach(([t, r, s], i) => lg.run(new Date(Date.now() - 600000 * (i + 1)).toISOString(), -1001000000000, 500 + i, 'Yuk markazi', NAMES[i].split(' ')[0], t, r, s));
console.log('seed ok', db.prepare('SELECT COUNT(*) AS n FROM listings').get().n);
