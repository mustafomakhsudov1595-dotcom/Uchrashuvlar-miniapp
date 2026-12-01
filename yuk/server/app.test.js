import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { openDb } from './db-node.js';
import { createApp } from './app.js';
import { validateInitData } from './telegram.js';

async function setup() {
  const app = createApp({ db: openDb(':memory:'), botToken: 't', devAuth: true, adminTgIds: [99] });
  const server = app.listen(0);
  const base = `http://localhost:${server.address().port}/api`;
  const call = async (who, method, url, body) => {
    const headers = { 'content-type': 'application/json' };
    if (typeof who === 'number') headers['x-dev-user'] = String(who);
    else if (who) headers.authorization = `Bearer ${who}`;
    const r = await fetch(base + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json() };
  };
  return { call, close: () => server.close() };
}
const onboard = (call, id, role) => call(id, 'PUT', '/me', { role, name: `U${id}` }).then(() => call(id, 'POST', '/me/complete'));

test("ro'yxatdan o'tish, kirish va parol", async () => {
  const { call, close } = await setup();
  assert.equal((await call(null, 'GET', '/me')).status, 401);
  assert.equal((await call(null, 'POST', '/auth/register', { phone: '12', password: 'secret1' })).status, 400);
  const reg = await call(null, 'POST', '/auth/register', { phone: '+998 97 777-77-77', password: 'secret1' });
  assert.equal(reg.status, 201);
  assert.equal((await call(null, 'POST', '/auth/register', { phone: '977777777', password: 'secret1' })).status, 409);
  const me = (await call(reg.body.token, 'GET', '/me')).body;
  assert.equal(me.phone, '+998977777777'); assert.equal(me.onboarded, false);
  assert.equal((await call(null, 'POST', '/auth/login', { phone: '977777777', password: 'xxxxxx' })).status, 401);
  assert.equal((await call(null, 'POST', '/auth/login', { phone: '977777777', password: 'secret1' })).status, 200);
  for (let i = 0; i < 12; i++) await call(null, 'POST', '/auth/login', { phone: '977777777', password: 'bad' + i });
  assert.equal((await call(null, 'POST', '/auth/login', { phone: '977777777', password: 'secret1' })).status, 429);
  close();
});

test("onboarding: INN, rol bir marta, rolga qarab e'lon", async () => {
  const { call, close } = await setup();
  assert.equal((await call(1, 'PUT', '/me', { role: 'shipper', inn: '12' })).status, 400);
  await onboard(call, 1, 'shipper'); await onboard(call, 2, 'carrier');
  assert.equal((await call(1, 'PUT', '/me', { role: 'carrier' })).body.role, 'shipper');
  assert.equal((await call(2, 'POST', '/listings', { kind: 'cargo', from_city: 'a', to_city: 'b' })).status, 403);
  assert.equal((await call(1, 'POST', '/listings', { kind: 'transport', from_city: 'a', to_city: 'b' })).status, 403);
  assert.equal((await call(2, 'POST', '/vehicles', { brand: 'Isuzu', year: 1800 })).status, 400);
  assert.equal((await call(2, 'POST', '/vehicles', { brand: 'Isuzu', year: 2020 })).status, 201);
  close();
});

test("e'lon, qidiruv, telefon obunaga bog'liq, xabar", async () => {
  const { call, close } = await setup();
  await onboard(call, 1, 'shipper'); await onboard(call, 2, 'carrier');
  await call(1, 'PUT', '/me', { phone: '901112233' });
  const l = (await call(1, 'POST', '/listings', { kind: 'cargo', from_city: 'Toshkent', to_city: 'Samarqand', title: 'un', weight: 20, payment: 'full' })).body;
  await call(1, 'POST', '/listings', { kind: 'cargo', from_city: 'Namangan', to_city: 'Engels' });
  const s = (await call(2, 'GET', '/listings?kind=cargo&q=Toshkentdan%20Samarqandga')).body;
  assert.equal(s.items.length, 1); assert.equal(s.total, 1);
  assert.equal((await call(2, 'GET', '/listings?kind=cargo')).body.total, 2);
  assert.equal((await call(2, 'GET', '/listings?kind=transport')).body.total, 0);
  const locked = (await call(2, 'GET', `/listings/${l.id}`)).body;
  assert.equal(locked.contact_locked, true); assert.equal(locked.owner_phone, null);
  assert.equal((await call(1, 'GET', `/listings/${l.id}`)).body.owner_phone, '+998901112233');
  assert.equal((await call(2, 'POST', `/favorites/${l.id}`)).body.favorite, true);
  assert.equal((await call(2, 'GET', '/listings?kind=cargo&favorites=1')).body.total, 1);

  // obuna: kutilmoqda → admin faollashtiradi → telefon ochiladi
  const sub = (await call(2, 'POST', '/subscriptions', { plan_id: 'd3' })).body;
  assert.equal(sub.status, 'pending');
  assert.equal((await call(2, 'POST', `/admin/subscriptions/${sub.id}/activate`)).status, 403);
  await call(99, 'POST', `/admin/subscriptions/${sub.id}/activate`);
  assert.equal((await call(2, 'GET', '/subscriptions')).body.active.length, 1);
  assert.equal((await call(2, 'GET', `/listings/${l.id}`)).body.owner_phone, '+998901112233');

  assert.equal((await call(2, 'POST', '/chats/1', { body: 'Salom' })).status, 201);
  assert.equal((await call(1, 'GET', '/chats')).body[0].unread, 1);
  assert.equal((await call(1, 'GET', '/chats/2')).body.messages.length, 1);
  const st = (await call(2, 'GET', '/stats')).body;
  assert.equal(st.cargo.total, 2); assert.equal(st.cargo.days.length, 5);
  assert.equal((await call(2, 'DELETE', `/listings/${l.id}`)).status, 200);
  assert.equal((await call(1, 'GET', '/listings?kind=cargo&mine=1')).body.total, 2);
  close();
});

test('initData imzosi tekshiriladi', () => {
  const token = '123:ABC';
  const user = JSON.stringify({ id: 5, first_name: 'A' });
  const p = new URLSearchParams({ user, auth_date: String(Math.floor(Date.now() / 1000)) });
  const check = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
  p.set('hash', crypto.createHmac('sha256', secret).update(check).digest('hex'));
  assert.equal(validateInitData(p.toString(), token).id, 5);
  assert.equal(validateInitData(p.toString(), 'boshqa:token'), null);
});

test("do'stlarni taklif qilish: 3 ta tasdiqlangan do'st = 3 kunlik obuna", async () => {
  const { call, close } = await setup();
  await onboard(call, 1, 'carrier');
  const ref = (await call(1, 'GET', '/referral')).body;
  assert.equal(ref.code.length, 6); assert.equal(ref.confirmed, 0);
  assert.equal((await call(1, 'GET', '/referral')).body.code, ref.code); // kod barqaror
  for (const id of [11, 12, 13]) {
    await call(id, 'PUT', '/me', { role: 'shipper', name: `F${id}`, ref: ref.code.toLowerCase() });
    if (id < 13) assert.equal((await call(1, 'GET', '/subscriptions')).body.active.length, 0);
    await call(id, 'POST', '/me/complete');
  }
  const r2 = (await call(1, 'GET', '/referral')).body;
  assert.equal(r2.confirmed, 3); assert.equal(r2.rewards, 1);
  assert.equal((await call(1, 'GET', '/subscriptions')).body.active.length, 1);
  // o'zini o'zi taklif qila olmaydi
  await call(1, 'PUT', '/me', { ref: ref.code });
  assert.equal((await call(1, 'GET', '/referral')).body.invited, 3);
  close();
});

test('dispatcher ish maydoni, rol so‘rovi, akkauntni o‘chirish', async () => {
  const { call, close } = await setup();
  await onboard(call, 1, 'shipper'); await onboard(call, 2, 'dispatcher'); await onboard(call, 3, 'dispatcher'); await onboard(call, 99, 'carrier');
  const l = (await call(1, 'POST', '/listings', { kind: 'cargo', from_city: 'A', to_city: 'B' })).body;
  assert.equal((await call(1, 'POST', `/listings/${l.id}/take`)).status, 403);
  assert.equal((await call(2, 'POST', `/listings/${l.id}/take`)).status, 200);
  assert.equal((await call(3, 'POST', `/listings/${l.id}/take`)).status, 409);
  assert.equal((await call(2, 'GET', '/work')).body.total, 1);
  assert.equal((await call(3, 'GET', '/work')).body.total, 0);
  await call(2, 'POST', `/listings/${l.id}/release`);
  assert.equal((await call(2, 'GET', '/work')).body.total, 0);

  assert.equal((await call(1, 'POST', '/me/role-request', { role: 'shipper' })).status, 400);
  assert.equal((await call(1, 'POST', '/me/role-request', { role: 'dispatcher' })).status, 200);
  assert.equal((await call(1, 'GET', '/me')).body.role_request, 'dispatcher');
  assert.equal((await call(2, 'POST', '/me/delete', {})).status, 400);
  assert.equal((await call(1, 'POST', '/me/delete', { confirm: 'DELETE' })).status, 200);
  assert.equal((await call(2, 'GET', '/listings?kind=cargo')).body.total, 0);
  close();
});

test("butun dunyo yo'nalishlari va tirkama (trailer)", async () => {
  const { call, close } = await setup();
  await onboard(call, 1, 'shipper'); await onboard(call, 2, 'carrier');
  const l = (await call(1, 'POST', '/listings', { kind: 'cargo', from_city: 'Toshkent', to_city: 'Hamburg', to_country: 'Germaniya',
    truck_type: 'Tent', trailer_type: 'Konteyner tashuvchi', trailer_capacity: 28 })).body;
  assert.equal(l.to_country, 'Germaniya'); assert.equal(l.trailer_type, 'Konteyner tashuvchi'); assert.equal(l.trailer_capacity, 28);
  assert.equal((await call(2, 'GET', '/listings?kind=cargo&q=Germaniya')).body.total, 1);  // davlat bo'yicha qidiruv
  assert.equal((await call(2, 'GET', '/listings?kind=cargo&to=germ')).body.total, 1);
  assert.equal((await call(2, 'GET', '/listings?kind=cargo&to=Rossiya')).body.total, 0);
  const v = (await call(2, 'POST', '/vehicles', { brand: 'Volvo FH', trailer_type: 'Ref tirkama', trailer_capacity: 22 })).body;
  assert.equal(v.trailer_type, 'Ref tirkama');
  close();
});

test("Telegram guruhini ulash va e'lonni guruhga yuborish", async () => {
  const { createBot } = await import('./telegram.js');
  const sent = [], realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {            // Telegram API'ni almashtiramiz
    const method = String(url).split('/').pop(), body = JSON.parse(init.body);
    if (method === 'sendMessage') sent.push(body);
    const status = body.user_id === 7 ? 'administrator' : 'member';
    return { json: async () => ({ ok: true, result: { status } }) };
  };
  try {
    const db = openDb(':memory:');
    let bot;
    const app = createApp({ db, botToken: 't', devAuth: true, botUsername: 'mybot', notify: (...a) => bot.notify(...a) });
    bot = createBot('t', '', db);
    const server = app.listen(0), base = `http://localhost:${server.address().port}/api`;
    const call = (who, method, url, body) => realFetch(base + url, { method, headers: { 'content-type': 'application/json', 'x-dev-user': String(who) }, body: body ? JSON.stringify(body) : undefined }).then(async (r) => ({ status: r.status, body: await r.json() }));
    await onboard(call, 1, 'shipper');
    const { code } = (await call(1, 'POST', '/groups/code')).body;
    const msg = (from, text) => ({ message: { message_id: 1, text, from: { id: from }, chat: { id: -100500, type: 'supergroup', title: 'Yuk guruhi' } } });
    await bot.handleUpdate(msg(8, `/connect ${code}`));                   // admin emas
    assert.equal((await call(1, 'GET', '/groups')).body.length, 0);
    await bot.handleUpdate(msg(7, '/connect XXXXXX'));                    // noto'g'ri kod
    assert.equal((await call(1, 'GET', '/groups')).body.length, 0);
    await bot.handleUpdate(msg(7, `/connect@mybot ${code}`));             // to'g'ri
    const gs = (await call(1, 'GET', '/groups')).body;
    assert.equal(gs.length, 1); assert.equal(gs[0].title, 'Yuk guruhi');
    sent.length = 0;
    await call(1, 'POST', '/listings', { kind: 'cargo', from_city: 'Toshkent', to_city: 'Dubay', to_country: 'BAA', trailer_type: 'Tent tirkama' });
    assert.equal(sent.length, 1); assert.equal(sent[0].chat_id, -100500);
    assert.match(sent[0].text, /Dubay \(BAA\)/); assert.match(sent[0].text, /Tent tirkama/);
    await call(1, 'POST', `/groups/${gs[0].id}/autopost`, { on: false });
    sent.length = 0;
    await call(1, 'POST', '/listings', { kind: 'cargo', from_city: 'A', to_city: 'B' });
    assert.equal(sent.length, 0);
    server.close();
  } finally { globalThis.fetch = realFetch; }
});

test("bot oqimi: til → telefon → menyu; boshqa raqam rad etiladi; veb akkaunt bilan birlashadi", async () => {
  const { createBot } = await import('./telegram.js');
  const calls = [], realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push({ method: String(url).split('/').pop(), ...JSON.parse(init.body) }); return { json: async () => ({ ok: true, result: {} }) }; };
  try {
    const db = openDb(':memory:');
    const bot = createBot('t', 'https://app.example.com/', db);
    const from = { id: 55, first_name: 'Ali' }, chat = { id: 55, type: 'private' };
    const send = (extra) => bot.handleUpdate({ message: { message_id: 1, from, chat, ...extra } });
    const last = (method) => [...calls].reverse().find((c) => c.method === method);

    await send({ text: '/start' });                                       // til so'raladi
    assert.match(last('sendMessage').text, /Tilni tanlang/);
    assert.equal(last('sendMessage').reply_markup.keyboard.flat().length, 6);

    await send({ text: "🇺🇿 O'zbekcha" });                                  // telefon so'raladi
    let m = last('sendMessage');
    assert.match(m.text, /telefon raqamingizni/);
    assert.equal(m.reply_markup.keyboard[0][0].request_contact, true);

    await send({ contact: { phone_number: '998901112233', user_id: 999 } }); // boshqaning raqami
    assert.match(last('sendMessage').text, /o'zingizning/);
    assert.equal(db.prepare('SELECT phone FROM users WHERE tg_id = 55').get().phone, null);

    calls.length = 0;
    await send({ contact: { phone_number: '998901112233', user_id: 55 } }); // o'zinikini yuboradi
    assert.equal(db.prepare('SELECT phone FROM users WHERE tg_id = 55').get().phone, '+998901112233');
    const menu = calls.find((c) => c.method === 'sendMessage');
    assert.match(menu.text, /Muvaffaqiyatli/);
    const rows = menu.reply_markup.keyboard;
    assert.equal(rows[0][0].web_app.url, 'https://app.example.com/?go=search');
    assert.equal(rows[1][1].web_app.url, 'https://app.example.com/?go=new');
    assert.equal(rows[2][1].text, '❓ Yordam');
    assert.equal(calls.find((c) => c.method === 'sendPhoto').photo, 'https://app.example.com/banner.png');

    calls.length = 0;
    await send({ text: '❓ Yordam' });
    assert.match(last('sendMessage').text, /Yordam/);

    // Veb orqali shu raqam bilan ro'yxatdan o'tgan akkaunt Telegramga ulanadi
    db.prepare("INSERT INTO users (phone, password_hash, name, lang) VALUES ('+998977000000', 'x', 'Veb', NULL)").run();
    const from2 = { id: 77, first_name: 'Vali' };
    const send2 = (extra) => bot.handleUpdate({ message: { message_id: 1, from: from2, chat: { id: 77, type: 'private' }, ...extra } });
    await send2({ text: '/start' }); await send2({ text: "🇺🇿 O'zbekcha" });
    await send2({ contact: { phone_number: '+998 97 700 00 00', user_id: 77 } });
    const merged = db.prepare("SELECT * FROM users WHERE phone = '+998977000000'").get();
    assert.equal(merged.tg_id, 77); assert.equal(merged.name, 'Veb');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users WHERE tg_id = 77').get().n, 1);
  } finally { globalThis.fetch = realFetch; }
});

test("guruhdagi yuk xabari avtomatik e'longa saqlanadi", async () => {
  const { createBot } = await import('./telegram.js');
  const sent = [], realFetch = globalThis.fetch;
  let server;
  globalThis.fetch = async (url, init) => { sent.push({ method: String(url).split('/').pop(), ...JSON.parse(init.body) }); return { json: async () => ({ ok: true, result: {} }) }; };
  try {
    const db = openDb(':memory:');
    const bot = createBot('t', '', db);
    const app = createApp({ db, botToken: 't', devAuth: true, adminTgIds: [99], notify: bot.notify });
    server = app.listen(0);
    const base = `http://localhost:${server.address().port}/api`;
    const call = (who, method, url, body) => realFetch(base + url, { method, headers: { 'content-type': 'application/json', 'x-dev-user': String(who) }, body: body ? JSON.stringify(body) : undefined }).then(async (r) => ({ status: r.status, body: await r.json() }));
    await onboard(call, 1, 'dispatcher'); await onboard(call, 2, 'carrier');
    const chat = { id: -777, type: 'supergroup', title: 'Yuk guruhi' };
    const group = (from, extra) => bot.handleUpdate({ message: { message_id: extra.message_id, from, chat, ...extra } });
    const lastSay = () => [...sent].reverse().find((c) => c.method === 'sendMessage');

    // Ro'yxatdan o'tmagan odam botni qo'shsa — ulanmaydi, yo'l-yo'riq beriladi
    await bot.handleUpdate({ my_chat_member: { chat, from: { id: 555 }, old_chat_member: { status: 'left' }, new_chat_member: { status: 'administrator' } } });
    assert.match(lastSay().text, /ro'yxatdan o'ting/);
    assert.equal((await call(1, 'GET', '/groups')).body.length, 0);

    // Ro'yxatdan o'tgan foydalanuvchi botni admin qilsa — guruh o'zi ulanadi
    await bot.handleUpdate({ my_chat_member: { chat, from: { id: 1 }, old_chat_member: { status: 'left' }, new_chat_member: { status: 'administrator' } } });
    assert.equal((await call(1, 'GET', '/groups')).body.length, 1);
    assert.match(lastSay().text, /Guruh ulandi/);

    sent.length = 0;
    const post = "🚛 Toshkent - Moskva\n20 tonna tent\n+998 90 123 45 67";
    await group({ id: 5, first_name: 'Bobur', username: 'bobur_uz' }, { message_id: 10, text: post });
    await group({ id: 5, first_name: 'Bobur' }, { message_id: 11, text: 'Salom hammaga, bugun yaxshi kun' });          // suhbat
    await group({ id: 3, is_bot: true, first_name: 'Bot' }, { message_id: 12, text: post });                           // bot xabari
    await group({ id: 5, first_name: 'Bobur', username: 'bobur_uz' }, { message_id: 10, text: post });                 // takror
    await group({ id: 4, first_name: 'Vali', username: 'vali_uz' }, { message_id: 13, caption: 'Samarqanddan Hamburgga yuk bor 22 t ref' }); // rasm tagidagi matn

    const list = (await call(2, 'GET', '/listings?kind=cargo')).body;
    assert.equal(list.total, 2);
    const l = list.items.find((x) => x.to_city === 'Moskva');
    assert.equal(l.source, 'group'); assert.equal(l.author, 'Bobur'); assert.equal(l.weight, 20); assert.equal(l.truck_type, 'Tent');
    assert.equal(l.contact, undefined); assert.equal(l.has_contact, true);                      // ro'yxatda aloqa ko'rinmaydi
    assert.equal(list.items.find((x) => x.to_city === 'Hamburg').owner_id !== undefined, true);
    assert.equal(sent.filter((c) => c.method === 'setMessageReaction').length, 2);              // faqat saqlanganlarga

    const locked = (await call(2, 'GET', `/listings/${l.id}`)).body;
    assert.equal(locked.contact_text, null); assert.equal(locked.contact_locked, true);
    const sub = (await call(2, 'POST', '/subscriptions', { plan_id: 'd3' })).body;
    await call(99, 'POST', `/admin/subscriptions/${sub.id}/activate`);
    assert.equal((await call(2, 'GET', `/listings/${l.id}`)).body.contact_text, '+998901234567'); // obunadan keyin ochiladi
    const gs = (await call(1, 'GET', '/groups')).body;
    assert.equal(gs[0].imported, 2);

    // Guruhga qaytib e'lon yuborilmaydi (sikl yo'q) va ingest o'chirilsa saqlamaydi
    await call(1, 'POST', `/groups/${gs[0].id}/ingest`, { on: false });
    await group({ id: 5, first_name: 'Bobur' }, { message_id: 20, text: 'Andijon - Bishkek 5 tonna labo' });
    assert.equal((await call(2, 'GET', '/listings?kind=cargo')).body.total, 2);

    // Bot guruhdan chiqarilsa guruh o'chadi
    await bot.handleUpdate({ my_chat_member: { chat, from: { id: 1 }, old_chat_member: { status: 'administrator' }, new_chat_member: { status: 'kicked' } } });
    assert.equal((await call(1, 'GET', '/groups')).body.length, 0);
  } finally { globalThis.fetch = realFetch; server?.close(); }
});
