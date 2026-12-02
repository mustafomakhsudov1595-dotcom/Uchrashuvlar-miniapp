const { chromium } = require('playwright');
const fs = require('node:fs');
const G = '/tmp/claude-0/-home-user-Uchrashuvlar-miniapp/265575d5-758f-5ed9-aa05-72c6887c1e8c/scratchpad/guide';
const img = (n) => 'data:image/png;base64,' + fs.readFileSync(`${G}/${n}.png`).toString('base64');
// [rasm, sarlavha, tavsif, [[raqam, qalin, matn]...], eslatma]
const PAGES = [
  ['01-kirish', 'Kirish', "Admin panelga faqat parol bilan kirasiz: ro'yxatdan o'tish yoki telefon kerak emas.", [
    [1, 'Parol maydoni.', "Admin parolini yozing (yulduzcha bo'lib ko'rinadi)."],
    [2, '«Kirish» tugmasi.', "To'g'ri parol bo'lsa panel darhol ochiladi."]],
    "Botda: pastdagi menyudan «🛠 Admin panel» ni bosing → parolni yozing → chiqqan «Admin panelni ochish» tugmasini bosing. Chiqish: /adminchiqish"],
  ['02-statistika', '📊 Statistika (1/4): odamlar', "Panel ochilganda birinchi shu bo'lim chiqadi.", [
    [1, "Bo'limlar.", "6 ta yorliq: Statistika, To'lovlar, Odamlar, E'lonlar, Jurnal, Karta. Hammasi ko'rinib turadi."],
    [2, 'Foydalanuvchilar.', "Jami, ro'yxatdan o'tgan, Telegramdan kelgan va bloklanganlar soni; ostida 7 va 30 kunlik o'sish."],
    [3, 'Rollar.', "Yuk tashovchi, Dispetcher, Yuk egasi va ro'yxatdan o'tmaganlar nechtaligi."]]],
  ['03-statistika-2', "📊 Statistika (2/4): e'lonlar", null, [
    [4, "E'lonlar ko'rsatkichlari.", "Jami va faol e'lonlar, bugun nechta qo'shilgani; yuk/transport, guruhdan/ilovadan, xalqaro/ichki, yo'nalishsiz, o'rtacha masofa."],
    [5, '14 kunlik grafik.', "Har kuni nechta e'lon tushgani. Ustunlar ustidagi raqam — shu kunning soni."]]],
  ['04-daromad', "📊 Statistika (3/4): yo'nalishlar va daromad", null, [
    [6, "Mashhur yo'nalishlar.", "Eng ko'p uchraydigan 5 ta yo'nalish."],
    [7, 'Obuna va daromad.', "Faol obunachilar, jami va oxirgi 30 kunlik daromad, tasdiq kutayotgan to'lovlar soni."]]],
  ['04b-eksport', '📊 Statistika (4/4): eksport', null, [
    [8, 'Eksport tugmalari.', "Foydalanuvchilar, e'lonlar yoki to'lovlar ro'yxati CSV fayl bo'lib sizning Telegramingizga keladi (Excel'da ochiladi)."]]],
  ['05-tolovlar', "💳 To'lovlar (1/2)", "Mijozlar karta orqali to'lab, chek yuborganda shu yerda tasdiqlaysiz.", [
    [1, 'Filtr.', "«Tasdiq kutmoqda» — yangi to'lovlar; «Ochiq» — hali chek yuklanmagan; «Tarix» — tasdiqlangan yoki rad etilgan."],
    [2, "To'lov kartochkasi.", "Buyurtma raqami, tarif, summa, mijoz ismi va telefoni, karta oxirgi 4 raqami. «🧾 Chekni ko'rish» chekni ochadi."],
    [3, 'Chek rasmi.', "Summa, karta va izohni tekshiring: pul haqiqatan sizning kartangizga tushganini solishtiring."]]],
  ['05b-tolov-tugmalar', "💳 To'lovlar (2/2)", null, [
    [4, '✅ Tasdiqlash.', "Pul tushgan bo'lsa bosing: obuna darhol faollashadi."],
    [5, '❌ Rad etish.', "Mos kelmasa bosing, sababini yozing (masalan «summa mos kelmadi»). Mijozga sabab bilan Telegramda xabar yuboriladi."]]],
  ['06-odamlar', '👤 Odamlar', "Barcha foydalanuvchilar ro'yxati.", [
    [1, 'Qidiruv.', "Ism, telefon, email, tashkilot yoki ID bo'yicha."],
    [2, 'Rol filtri.', "Faqat yuk tashovchilar, dispetcherlar yoki yuk egalarini ko'rish."],
    [3, 'Foydalanuvchi kartochkasi.', "Bosilsa ochiladi: e'lonlar soni, obuna holati, ro'yxatdan o'tgan vaqti ko'rinadi."],
    [4, 'Obuna berish.', "Kun sonini yozib «kun obuna berish» ni bosing: to'lovsiz sovg'a obuna."],
    [5, '🚫 Bloklash.', "Foydalanuvchi botdan va ilovadan foydalana olmaydi. Qayta bosilsa blokdan chiqadi."],
    [6, '🛠 Admin qilish.', "Odamga admin huquqini beradi yoki olib tashlaydi."]]],
  ['07-elonlar', "📦 E'lonlar", "Bazadagi barcha e'lonlar.", [
    [1, 'Qidiruv.', "Shahar, matn yoki muallif bo'yicha."],
    [2, 'Manba filtri.', "«Guruhlardan» (bot o'zi yig'gan) yoki «Ilovadan» (odamlar o'zi joylagan)."],
    [3, "E'lon kartochkasi.", "Yo'nalish, vazn, mashina, masofa, qaysi guruh va kim yozgani, qachon."],
    [4, "🗑 O'chirish.", "Noto'g'ri yoki spam e'lonni butunlay o'chiradi."]]],
  ['08-jurnal', '📋 Jurnal', "Bot guruh xabarlari bilan nima qilganini ko'rasiz. Oddiy suhbatlar yozilmaydi, oxirgi 300 ta saqlanadi.", [
    [1, 'Filtr.', "«O'tkazilgan» — bot e'lon qilmagan xabarlar; «Saqlangan» — e'longa aylanganlar; «Hammasi»."],
    [2, 'Hisoblagichlar.', "Sabablar bo'yicha soni: saqlandi, takror (allaqachon bor), yuk e'loni emas."],
    [3, 'Xabar kartochkasi.', "Qaysi guruh, kim yozgani, qancha vaqt oldin va nega saqlanmagani (belgi o'ng tomonda)."],
    [4, "➕ E'lon sifatida saqlash.", "Bot o'tkazib yuborgan xabar aslida yuk bo'lsa, shu tugma bilan qo'lda e'longa aylantirasiz."]]],
  ['09-karta', '⚙ Karta', "Obuna to'lovi qabul qilinadigan karta ma'lumotlari.", [
    [1, 'Karta raqami.', "Mijozlar pulni shu kartaga o'tkazadi."],
    [2, 'Karta egasi.', "Ism-familiya (mijozga ko'rsatiladi)."],
    [3, 'Bank.', 'Uzcard / Humo / bank nomi.'],
    [4, 'Izoh.', "To'lovchiga ko'rsatiladigan eslatma (masalan: «izohga telefon raqamingizni yozing»)."],
    [5, 'Saqlash.', "O'zgarishlar shu zahoti kuchga kiradi. Karta ma'lumoti faqat shu yerda saqlanadi, kodda emas."]]],
];
const css = `*{box-sizing:border-box;margin:0}body{font-family:-apple-system,'Segoe UI',Roboto,'Noto Sans','Noto Color Emoji',sans-serif;color:#1c2330}
.page{width:600px;height:1180px;padding:34px 40px;page-break-after:always;background:#f6f4ff;position:relative;overflow:hidden}
h1{font-size:30px;color:#3a22c9}h2{font-size:25px;color:#3a22c9;margin-bottom:6px}.sub{font-size:16px;color:#555;margin-bottom:14px;line-height:1.4;min-height:22px}
.shot{display:block;margin:6px auto 14px;width:300px;border-radius:18px;box-shadow:0 10px 30px #3a22c933;border:1px solid #ddd}
ol{list-style:none;padding:0}li{display:flex;gap:10px;font-size:15.5px;line-height:1.38;margin:7px 0}li i{flex:none;width:26px;height:26px;border-radius:50%;background:#e5322d;color:#fff;font-style:normal;font-weight:700;text-align:center;line-height:26px;font-size:14px}
.note{margin-top:10px;background:#fff;border-left:5px solid #5b3df5;padding:10px 14px;border-radius:8px;font-size:15px;line-height:1.4}
.foot{position:absolute;left:40px;right:40px;bottom:18px;font-size:12px;color:#888;display:flex;justify-content:space-between}
.cover{background:linear-gradient(160deg,#241a63,#5b3df5 55%,#8f6cff);color:#fff;display:flex;flex-direction:column;justify-content:center;text-align:center;gap:18px}.cover h1{color:#fff;font-size:42px}.cover p{font-size:20px;line-height:1.5;opacity:.95}.cover .logo{font-size:84px}`;
let html = `<html><head><meta charset="utf-8"><style>${css}</style></head><body>`;
html += `<div class="page cover"><div class="logo">🛠</div><h1>Admin panel<br>qo'llanmasi</h1><p>YukFarGo boti — rasmlar bilan<br>Har bir tugma nima qilishini ko'rsatadi</p><p style="font-size:15px;opacity:.8;margin-top:30px">Rasmlardagi odamlar, raqamlar va to'lovlar — namuna (demo) ma'lumotlar</p></div>`;
PAGES.forEach(([n, title, sub, items, note], i) => {
  html += `<div class="page"><h2>${title}</h2><div class="sub">${sub || ''}</div><img class="shot" src="${img(n)}"><ol>${items.map(([k, b, t]) => `<li><i>${k}</i><span><b>${b}</b> ${t}</span></li>`).join('')}</ol>${note ? `<div class="note">${note}</div>` : ''}<div class="foot"><span>YukFarGo · Admin panel qo'llanmasi</span><span>${i + 1}/${PAGES.length}</span></div></div>`;
});
html += `<div class="page cover"><div class="logo">💬</div><h1>Savollar bo'lsa</h1><p>Telegram: @YukFarGo_Admin<br>Telefon: +998 95 333 23 80</p></div></body></html>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(html, { waitUntil: 'load' });
  await p.pdf({ path: '/home/user/Uchrashuvlar-miniapp/yuk/docs/admin-qollanma-rasmli.pdf', width: '600px', height: '1180px', printBackground: true });
  await p.setViewportSize({ width: 600, height: 1180 });
  const pages = await p.$$('.page');
  fs.mkdirSync(`${G}/pages`, { recursive: true });
  for (const [i, el] of pages.entries()) await el.screenshot({ path: `${G}/pages/${String(i).padStart(2, '0')}.png` });
  await b.close(); console.log('ok', pages.length);
})();
