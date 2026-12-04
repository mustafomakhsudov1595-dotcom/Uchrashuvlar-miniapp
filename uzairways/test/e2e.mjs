// Mahalliy `wrangler dev --port 8788` ishlab turganda: node test/e2e.mjs
const B = process.env.BASE || 'http://127.0.0.1:8788';
let cookie = '';
let fails = 0;
const ok = (c, m) => { console.log((c ? '  ok  ' : ' FAIL ') + m); if (!c) fails++; };
const req = async (path, { method = 'GET', body, headers = {}, raw } = {}) => {
  const h = { ...headers };
  if (cookie) h.cookie = cookie;
  if (method !== 'GET' && path.startsWith('/admin/api')) h['x-requested-with'] = 'uza';
  if (body && !raw) h['content-type'] = 'application/json';
  const r = await fetch(B + path, { method, headers: h, body: raw ? body : body ? JSON.stringify(body) : undefined, redirect: 'manual' });
  const sc = r.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  let data = null;
  const ct = r.headers.get('content-type') || '';
  if (ct.includes('json')) data = await r.json();
  return { status: r.status, data, headers: r.headers, text: ct.includes('json') ? '' : await r.text() };
};

console.log('# Ommaviy API');
let r = await req('/api/v2/home');
ok(r.status === 200 && r.data.data.directions.length > 0, 'home: yo‘nalishlar bor');
ok(r.data.data.offers.length >= 3 && r.data.data.offers.some((o) => o.price === '26700 ₽' && o.to_code === 'TAS'), 'home: jonli takliflar narxlari bilan');
ok(r.data.data.directions.length >= 7, 'home: yo‘nalishlar');
r = await req('/api/v2/home?lang=uz');
ok(r.data.data.directions.some((d) => d.from === 'Moskva' && d.to === 'Toshkent'), 'uz tarjimasi ishlaydi');
r = await req('/api/v2/home?lang=ar');
ok(r.data.data.directions.some((d) => d.from === 'موسكو' && d.to === 'طشقند') && r.data.data.faqs[0].question.includes('تذكرة'), 'arab tarjimasi ishlaydi');
r = await req('/api/v2/schedule?lang=ar'); ok(r.data.data[0].from.city === 'موسكو', 'arab: reyslar jadvali');
r = await req('/api/v2/schedule?type=regular');
ok(r.data.data.length > 0 && r.data.data.every((f) => f.type === 'regular'), 'jadval filtri');
r = await req('/api/v2/news/yo-q-slug');
ok(r.status === 404, 'mavjud bo‘lmagan yangilik 404');

console.log('# Yo‘nalish sahifalari va onlayn bron');
r = await req('/route/MOW-TAS'); ok(r.status === 200 && r.text.includes('Авиабилеты') && r.text.includes('data-sc'), '/route/MOW-TAS ochiladi, "Chipta qidirish" shakli bor');
ok(r.text.includes('https://avia.parvoz-airways.ru/results/cMOWaTAS'), 'taklif uchun bron havolasi (cMOWaTAS<sana>)');
r = await req('/ar/route/MOW-TAS'); ok(r.status === 200 && r.text.includes('تذاكر طيران موسكو — طشقند'), 'arabcha yo‘nalish sahifasi');
r = await req('/route/MOW-XXX'); ok(r.status === 404, 'mavjud bo‘lmagan yo‘nalish 404');
r = await req('/'); ok(r.text.includes('id="nemo-root"') && r.text.includes('data-base="https://avia.parvoz-airways.ru"'), 'bosh sahifada onlayn qidiruv vidjeti');
r = await req('/sitemap.xml'); ok(r.text.includes('/route/MOW-TAS'), 'sitemap yo‘nalish sahifalarini o‘z ichiga oladi');

console.log('# Arizalar');
r = await req('/api/v2/leads', { method: 'POST', body: { name: 'Ali', phone: '+998 90 123 45 67', message: 'Test', source: 'contact' } });
ok(r.status === 201, 'ariza qabul qilindi');
r = await req('/api/v2/leads', { method: 'POST', body: { name: '', phone: 'abc' } });
ok(r.status === 422 && r.data.errors.name && r.data.errors.phone, 'noto‘g‘ri ariza rad etildi');
r = await req('/api/v2/leads', { method: 'POST', body: { name: 'Bot', phone: '+998901234567', website: 'spam.com' } });
ok(r.status === 201, 'honeypot: jim qabul (saqlanmaydi)');
let last;
for (let i = 0; i < 12; i++) last = await req('/api/v2/leads', { method: 'POST', body: { name: 'X', phone: '1234567' + i } });
ok(last.status === 429, 'tezlik cheklovi (429)');

console.log('# Sahifalar');
for (const p of ['/', '/uz', '/en/schedule', '/ar', '/ar/schedule', '/ar/offers', '/ar/contacts', '/offers', '/news', '/about', '/rules', '/contacts']) {
  r = await req(p);
  ok(r.status === 200 && r.text.includes('<title>'), `GET ${p}`);
}
r = await req('/ar'); ok(r.text.includes('<html lang="ar" dir="rtl">') && r.text.includes('hreflang="ar"'), 'arab sahifasi RTL va hreflang bilan');
r = await req('/'); ok(r.text.includes('dir="ltr"') && !r.text.includes('Cairo'), 'ruscha sahifa LTR, arab shrifti yuklanmaydi');
r = await req('/ru/news'); ok(r.status === 301, '/ru/ → prefikssiz yo‘naltirish');
r = await req('/contacts/index.html'); ok(r.status === 301, 'eski manzil yo‘naltiriladi');
r = await req('/nope'); ok(r.status === 404 && r.text.includes('404'), '404 sahifa');
r = await req('/news/<script>alert(1)</script>'); ok(!r.text.includes('<script>alert(1)'), 'slug XSS yo‘q');

console.log('# Admin: kirish himoyasi');
r = await req('/admin'); ok(r.status === 302, 'kirmagan foydalanuvchi /login ga yo‘naltiriladi');
r = await req('/admin/api/dashboard'); ok(r.status === 401, 'API 401');
r = await req('/admin/api/login', { method: 'POST', body: { email: 'x@y.z', password: 'bad' } }); ok(r.status === 401 || r.status === 403, 'noto‘g‘ri login rad etildi');
r = await fetch(B + '/admin/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); ok(r.status === 403, 'CSRF: sarlavhasiz POST rad etildi');

console.log('# Admin: birinchi administrator');
r = await req('/setup'); ok(r.status === 200, '/setup ochiq (foydalanuvchi yo‘q)');
r = await req('/admin/api/setup', { method: 'POST', body: { name: 'Admin', email: 'admin@example.com', password: 'short' } }); ok(r.status === 400, 'qisqa parol rad etildi');
r = await req('/admin/api/setup', { method: 'POST', body: { name: 'Admin', email: 'admin@example.com', password: 'Parol-12345' } }); ok(r.status === 200 && cookie.startsWith('uza_session='), 'administrator yaratildi, sessiya berildi');
r = await req('/setup'); ok(r.status === 302, '/setup endi yopiq');
r = await req('/admin/api/setup', { method: 'POST', body: { name: 'Hacker', email: 'h@example.com', password: 'Parol-12345' } }); ok(r.status === 403, 'ikkinchi setup rad etildi');

console.log('# Admin: ma‘lumotlar');
r = await req('/admin/api/dashboard'); ok(r.status === 200 && r.data.counts.totalLeads >= 1, 'dashboard');
r = await req('/admin/api/meta'); ok(r.data.resources.offers && r.data.singles.settings, 'meta');
r = await req('/admin/api/leads'); ok(r.data.rows.length >= 1 && r.data.rows[0].ip !== undefined, 'arizalar ro‘yxati');
const leadId = r.data.rows[0].id;
r = await req(`/admin/api/leads/${leadId}`, { method: 'PUT', body: { status: 'done', admin_note: 'qo‘ng‘iroq qilindi' } }); ok(r.status === 200, 'ariza holati o‘zgardi');
r = await req(`/admin/api/leads/${leadId}`, { method: 'PUT', body: { status: 'hack' } }); ok(r.status === 400, 'noto‘g‘ri status rad etildi');
r = await req('/admin/api/leads/export'); ok(r.status === 200 && r.text.includes('Ali'), 'CSV eksport');

r = await req('/admin/api/r/news', { method: 'POST', body: { name_ru: 'Тест новость', name_uz: 'Test yangilik', name_ar: 'خبر تجريبي', date: '2026-12-01', description_ru: 'Первый абзац.\n\nВторой <b>абзац</b>', image: 'javascript:alert(1)' } });
ok(r.status === 201, 'yangilik yaratildi');
const nid = r.data.id;
r = await req(`/admin/api/r/news/${nid}`); ok(r.data.row.slug === 'test-novost' && r.data.row.image === null, 'slug avtomatik, xavfli rasm havolasi tozalandi');
r = await req('/news/test-novost'); ok(r.status === 200 && r.text.includes('&lt;b&gt;') && !r.text.includes('<b>абзац'), 'matn HTML-escape qilinadi');
r = await req('/uz/news/test-novost'); ok(r.text.includes('Test yangilik'), 'uz sarlavha');
r = await req('/ar/news/test-novost'); ok(r.text.includes('خبر تجريبي'), 'ar sarlavha (admin orqali kiritilgan)');
r = await req('/admin/api/r/news', { method: 'POST', body: { date: '2026-12-01' } }); ok(r.status === 422, 'majburiy maydon tekshiruvi');
r = await req(`/admin/api/r/news/${nid}/toggle`, { method: 'POST' }); ok(r.data.row.is_active === 0, 'yashirish');
r = await req('/news/test-novost'); ok(r.status === 404, 'yashirilgan yangilik 404');
r = await req(`/admin/api/r/news/${nid}`, { method: 'DELETE' }); ok(r.status === 200, 'o‘chirildi');

r = await req('/admin/api/r/offers'); const ids = r.data.rows.map((x) => x.id).reverse();
r = await req('/admin/api/r/offers/reorder', { method: 'POST', body: { ids } }); ok(r.status === 200, 'tartib o‘zgartirildi');
r = await req('/admin/api/r/offers', { method: 'POST', body: { from_ru: 'Тест', to_ru: 'Тест2', price: '1 руб', date: '2020-01-01' } });
r = await req('/api/v2/offers'); ok(!r.data.data.some((o) => o.from === 'Тест'), 'muddati o‘tgan taklif saytda ko‘rinmaydi');

r = await req('/admin/api/s/settings'); ok(r.data.row.site_name === 'Uzbekistan Airways', 'sozlamalar');
r = await req('/admin/api/s/settings', { method: 'PUT', body: { telegram_bot_token: '123:SECRET', telegram_chat_id: '42', primary_color: 'red;}</style>' } }); ok(r.status === 200, 'sozlamalar saqlandi');
r = await req('/admin/api/s/settings'); ok(r.data.row.telegram_bot_token === '••••••••' && !JSON.stringify(r.data).includes('SECRET'), 'bot token brauzerga qaytmaydi');
r = await req('/'); ok(!r.text.includes('red;}') && r.text.includes('--primary:#1E5BBA'), 'noto‘g‘ri rang kiritilmadi, eski qiymat qoldi');
r = await req('/admin/api/s/settings', { method: 'PUT', body: { telegram_bot_token: '••••••••' } });
r = await req('/api/v2/site'); ok(!JSON.stringify(r.data).includes('SECRET') && !JSON.stringify(r.data).includes('telegram_bot_token'), 'ommaviy API token oshkor qilmaydi');

console.log('# Admin: aviachiptalar');
r = await req('/admin/api/r/tickets', { method: 'POST', body: { from_code: 'mow', to_code: 'TAS', depart_date: '2027-03-10', depart_time: '09:30', price: 21900, currency: 'RUB', cabin: 'economy', direct: '1', refundable: '0', airline: 'HY', flight_number: 'HY 602' } });
ok(r.status === 201, 'chipta yaratildi'); const tid = r.data.id;
r = await req(`/admin/api/r/tickets/${tid}`); ok(r.data.row.from_city_uz === 'Moskva' && r.data.row.to_city_ar === 'طشقند' && r.data.row.from_code === 'MOW', 'shahar nomlari 4 tilda avtomatik');
r = await req('/admin/api/r/tickets', { method: 'POST', body: { from_code: 'XXX', to_code: 'TAS', depart_date: '2027-03-10', price: 1, currency: 'RUB', cabin: 'economy' } }); ok(r.status === 422, 'noma‘lum shahar rad etildi');
r = await req(`/admin/api/r/tickets/${tid}/duplicate`, { method: 'POST' }); ok(r.status === 201, 'chipta nusxasi');
r = await req('/admin/api/tickets/bulk', { method: 'POST', body: { from_code: 'TAS', to_code: 'MOW', date_from: '2027-03-01', date_to: '2027-03-14', days: [1, 4], price: 19900, currency: 'RUB', cabin: 'economy', direct: '1', refundable: '0' } });
ok(r.status === 201 && r.data.added === 4, 'ommaviy qo‘shish (dushanba/payshanba)');
r = await req('/uz/tickets?from=TAS&to=MOW'); ok(r.status === 200 && (r.text.match(/class="tk /g) || []).length === 4, 'chiptalar sahifasi filtri');
r = await req('/api/v2/tickets?from=MOW&to=TAS&lang=uz'); ok(r.data.data.some((x) => x.price_num === 21900 && x.from === 'Moskva'), 'tickets API');
r = await req('/admin/api/ai/translate', { method: 'POST', body: { text: 'Salom', from: 'uz', to: ['ru'] } }); ok([200, 503].includes(r.status), 'ai/translate javob beradi');
r = await req(`/admin/api/r/tickets/${tid}`, { method: 'DELETE' }); ok(r.status === 200, 'chipta o‘chirildi');

console.log('# Professional funksiyalar');
r = await req('/privacy'); ok(r.status === 200 && r.text.includes('Политика конфиденциальности'), 'maxfiylik sahifasi');
r = await req('/ar/terms'); ok(r.status === 200 && r.text.includes('شروط الاستخدام'), 'shartlar (arabcha)');
r = await req('/manifest.webmanifest'); ok(r.status === 200 && r.data.display === 'standalone', 'PWA manifest');
r = await req('/sw.js'); ok(r.status === 200 && r.text.includes('fetch'), 'service worker');
r = await req('/api/v2/alerts', { method: 'POST', body: { name: 'Vali', phone: '+998901234567', from: 'MOW', to: 'TAS', max_price: 20000, lang: 'uz' } }); ok(r.status === 201, 'narx kuzatuvi yaratildi');
r = await req('/api/v2/alerts', { method: 'POST', body: { name: 'Vali', phone: 'xx', from: 'MOW', to: 'TAS' } }); ok(r.status === 422, 'noto‘g‘ri kuzatuv rad etildi');
r = await req('/admin/api/r/price_alerts'); ok(r.data.rows.length >= 1, 'adminda kuzatuvlar ko‘rinadi');
r = await req('/admin/api/r/reviews', { method: 'POST', body: { name: 'Anvar', rating: '5', source: 'yandex', text_ru: 'Отличный сервис, быстро оформили билет!' } }); ok(r.status === 201, 'sharh qo‘shildi');
r = await req('/api/v2/reviews'); ok(r.data.data.some((x) => x.name === 'Anvar'), 'sharhlar API');
r = await req('/'); ok(r.text.includes('id="reviews"') && r.text.includes('id="cookie"'), 'bosh sahifada sharhlar va cookie');
r = await req('/admin/api/tickets/import', { method: 'POST', body: { text: 'MOW,SKD,2027-05-01,08:00,12:30,HY 600,22500,RUB,3' } }); ok(r.status === 201 && r.data.added === 1, 'matndan chipta import');
r = await req('/admin/api/tickets/import', { method: 'POST', body: { text: 'XXX,SKD,2027-05-01' } }); ok(r.status === 422, 'noto‘g‘ri import rad etildi');
r = await req('/route/MOW-SKD'); ok(r.status === 200 && r.text.includes('FAQPage') && r.text.includes('class="cal"') && r.text.includes('alertf'), 'yo‘nalish: kalendar, FAQ, kuzatuv');
r = await req('/admin/api/backup'); ok(r.status === 200 && r.data.tables.tickets.length > 0 && !JSON.stringify(r.data).includes('password_hash'), 'zaxira nusxa (parolsiz)');
{
  const tl = (await req('/api/v2/tickets?from=MOW&to=SKD')).data.data.find((x) => x.seats === 3);
  await req('/api/v2/leads', { method: 'POST', headers: { 'cf-connecting-ip': '9.9.9.9' }, body: { name: 'Sotuv', phone: '+998909999999', source: 'ticket', ticket_id: tl.id } });
  const lid = (await req('/admin/api/leads?q=Sotuv')).data.rows[0].id;
  await req(`/admin/api/leads/${lid}`, { method: 'PUT', body: { status: 'sold', sale_amount: 22500 } });
  await req(`/admin/api/leads/${lid}`, { method: 'PUT', body: { status: 'sold' } });
  const after = (await req('/api/v2/tickets?from=MOW&to=SKD')).data.data.find((x) => x.id === tl.id);
  ok(after.seats === 2, 'sotilganda o‘rin 1 taga kamaydi (faqat bir marta)');
  r = await req('/admin/api/analytics');
  ok(r.status === 200 && r.data.periods.week.count >= 1 && r.data.periods.year.revenue >= 22500, 'tahlil: hafta/yil sotuvlar hisoblandi');
  ok(r.data.periods.month.cities[0].code === 'SKD', 'tahlil: shahar chipta orqali aniqlandi (SKD)');
  ok(r.data.daily.length === 30 && r.data.monthly.length === 12, 'tahlil: kunlik/oylik qatorlar');
  await req(`/admin/api/leads/${lid}`, { method: 'PUT', body: { sold_to: 'TAS' } });
  r = await req('/admin/api/analytics');
  ok(r.data.periods.week.cities[0].code === 'TAS', 'tahlil: qo‘lda tanlangan shahar ustun');
  await req(`/admin/api/leads/${lid}`, { method: 'PUT', body: { status: 'done' } });
  r = await req('/admin/api/analytics');
  ok(r.data.periods.week.count === 0, 'tahlil: sotuv bekor bo‘lsa hisobdan chiqadi');
  await req(`/admin/api/leads/${lid}`, { method: 'PUT', body: { status: 'sold' } });
}

console.log('# Xizmat sahifalari');
{
  const slugs = ['refund', 'premium-baggage', 'seat-selection', 'excess-baggage', 'loyalty-terms', 'loyalty-join', 'baggage-rules', 'pets', 'children', 'special-meal', 'online-checkin', 'baggage-status', 'flight-certificate'];
  let good = true;
  for (const l of ['', '/uz', '/en', '/ar']) for (const k of slugs) { const x = await req(`${l}/services/${k}`); if (x.status !== 200 || !String(x.text).includes('data-source="service"')) { good = false; console.log('  yo‘q:', l, k, x.status); } }
  ok(good, 'barcha xizmat sahifalari 4 tilda ochiladi (ariza tugmasi bilan)');
  r = await req('/uz'); ok(String(r.text).includes('/uz/services/refund') && String(r.text).includes('/uz/services/online-checkin'), 'pastki menyuda xizmatlar havolalari');
  r = await req('/services/nope'); ok(r.status === 404, 'noma’lum xizmat 404');
  r = await req('/api/v2/leads', { method: 'POST', headers: { 'cf-connecting-ip': '9.9.9.8' }, body: { name: 'Xizmat', phone: '+998901112233', source: 'service', subject: 'Возврат билета' } }); ok(r.status === 201, 'xizmat arizasi qabul qilindi');
  r = await req('/sitemap.xml'); ok(String(r.text).includes('/services/refund'), 'sitemap xizmatlarni o‘z ichiga oladi');
}

console.log('# Admin: rasm yuklash');
const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
let fd = new FormData(); fd.append('file', new Blob([png], { type: 'image/png' }), 'a.png');
r = await req('/admin/api/upload', { method: 'POST', body: fd, raw: true });
ok(r.status === 201 && r.data.url.startsWith('/media/uploads/'), 'PNG yuklandi');
const media = await req(r.data.url); ok(media.status === 200, 'yuklangan rasm /media orqali beriladi');
const big = new Uint8Array(7 * 1024 * 1024); big.set(png);
fd = new FormData(); fd.append('file', new Blob([big], { type: 'image/png' }), 'big.png');
r = await req('/admin/api/upload', { method: 'POST', body: fd, raw: true }); ok(r.status === 413, 'katta fayl rad etildi (limit oshdi)');
fd = new FormData(); fd.append('file', new Blob(['<?php echo 1;'], { type: 'image/png' }), 'x.png');
r = await req('/admin/api/upload', { method: 'POST', body: fd, raw: true }); ok(r.status === 415, 'rasm bo‘lmagan fayl rad etildi');

console.log('# Admin: foydalanuvchilar / parol');
r = await req('/admin/api/users'); const me = r.data.me;
r = await req(`/admin/api/users/${me}`, { method: 'DELETE' }); ok(r.status === 400, 'o‘zini o‘chira olmaydi');
r = await req('/admin/api/profile', { method: 'PUT', body: { name: 'Admin', email: 'admin@example.com', password: 'Yangi-parol-99', current_password: 'xato' } }); ok(r.status === 400, 'joriy parol noto‘g‘ri bo‘lsa almashmaydi');
r = await req('/admin/api/profile', { method: 'PUT', body: { name: 'Admin', email: 'admin@example.com', password: 'Yangi-parol-99', current_password: 'Parol-12345' } }); ok(r.status === 200, 'parol almashtirildi');
r = await req('/admin/api/logout', { method: 'POST' }); cookie = '';
r = await req('/admin/api/login', { method: 'POST', body: { email: 'admin@example.com', password: 'Yangi-parol-99' } }); ok(r.status === 200, 'yangi parol bilan kirish');

console.log(fails ? `\n${fails} ta XATO` : '\nHAMMASI MUVAFFAQIYATLI');
process.exit(fails ? 1 : 0);
