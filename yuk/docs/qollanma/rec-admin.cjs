const { chromium } = require('playwright');
const fs = require('node:fs');
const dir = '/tmp/claude-0/-home-user-Uchrashuvlar-miniapp/265575d5-758f-5ed9-aa05-72c6887c1e8c/scratchpad/demo/rec';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ args: ['--force-device-scale-factor=2.6667', '--hide-scrollbars'] });
  const ctx = await browser.newContext({ viewport: { width: 405, height: 877 }, recordVideo: { dir, size: { width: 1080, height: 2340 } } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await page.goto('http://localhost:3111/?go=admin');
  await page.waitForSelector('input');

  await page.evaluate(() => {
    const st = document.createElement('style');
    st.textContent = `*::-webkit-scrollbar{display:none} html,body{scrollbar-width:none}
    #vcap{position:fixed;left:10px;right:10px;top:10px;z-index:99999;background:linear-gradient(135deg,#5b3df5,#8f6cff);color:#fff;border-radius:14px;padding:10px 13px;font:600 14px/1.35 -apple-system,'Segoe UI',Roboto,'Noto Sans',sans-serif;box-shadow:0 6px 20px rgba(91,61,245,.5);opacity:0;transform:translateY(-8px);transition:all .3s;pointer-events:none}
    #vcap.on{opacity:1;transform:none}
    #vtap{position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.4);border:2px solid #fff;z-index:99999;pointer-events:none;opacity:0}
    #vtap.go{animation:vtap .7s ease-out}
    @keyframes vtap{0%{opacity:0;transform:scale(1.6)}25%{opacity:1}100%{opacity:0;transform:scale(.7)}}
    #vtitle{position:fixed;inset:0;z-index:100000;background:linear-gradient(160deg,#241a63,#5b3df5 55%,#8f6cff);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:30px;gap:14px;color:#fff;font-family:-apple-system,'Segoe UI',Roboto,'Noto Sans',sans-serif;transition:opacity .6s}
    #vtitle.off{opacity:0;pointer-events:none}
    #vtitle .logo{width:96px;height:96px;border-radius:26px;background:rgba(255,255,255,.18);display:grid;place-items:center;font-size:52px}
    #vtitle h1{font-size:30px} #vtitle p{font-size:16px;opacity:.92;line-height:1.45} #vtitle small{opacity:.75;font-size:13px}`;
    document.head.appendChild(st);
    for (const [id, html] of [['vcap', ''], ['vtap', ''], ['vtitle', '<div class="logo">🛠</div><h1>Admin panel</h1><p>Video qo\'llanma<br><b>YukFarGo</b></p><small>Faqat administratorlar uchun</small>']]) { const d = document.createElement('div'); d.id = id; d.innerHTML = html; document.body.appendChild(d); }
  });
  const cap = async (text, ms = 2800) => { await page.evaluate((t) => { const c = document.getElementById('vcap'); c.textContent = t; c.classList.add('on'); }, text); await sleep(ms); };
  const hide = () => page.evaluate(() => document.getElementById('vcap').classList.remove('on'));
  const tapOn = async (loc) => {
    await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox();
    await page.evaluate(({ x, y }) => { const t = document.getElementById('vtap'); t.style.left = x + 'px'; t.style.top = y + 'px'; t.classList.remove('go'); void t.offsetWidth; t.classList.add('go'); }, { x: b.x + b.width / 2, y: b.y + b.height / 2 });
    await sleep(450); await loc.click(); await sleep(500);
  };
  const scrollBy = async (px, ms = 1400) => { const steps = 14; for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, px / steps); await sleep(ms / steps); } };
  const tab = (name) => page.locator('button', { hasText: name }).first();

  await sleep(2800);
  await page.evaluate(() => document.getElementById('vtitle').classList.add('off')); await sleep(800);

  // 1) Kirish
  await cap("1. Botda «🛠 Admin panel» tugmasini bosing va parolni yozing", 3200);
  await page.click('input'); await page.keyboard.type('Demo2026', { delay: 130 }); await sleep(500);
  await cap("Parol to'g'ri bo'lsa — panel darhol ochiladi", 1600);
  await tapOn(page.locator('button', { hasText: 'Kirish' }).first());
  await page.waitForSelector('text=Statistika'); await hide(); await sleep(900);

  // 2) Statistika
  await cap("2. 📊 Statistika: foydalanuvchilar, rollar, 14 kunlik grafik", 3600); await hide();
  await scrollBy(430, 1600); await sleep(600);
  await cap("E'lonlar: jami, bugun, guruhlardan va ilovadan, mashhur yo'nalishlar", 3600); await hide();
  await scrollBy(560, 1800); await sleep(500);
  await cap("Obuna va daromad: faol obunachilar, tasdiq kutayotgan to'lovlar", 3600); await hide();
  await scrollBy(560, 1800); await sleep(500);
  await cap("Eksport: foydalanuvchilar, e'lonlar, to'lovlar — Telegramga CSV bo'lib keladi", 3600); await hide();
  await scrollBy(-2200, 1500); await sleep(400);

  // 3) To'lovlar
  await cap("3. 💳 To'lovlar: mijozlar yuborgan cheklarni shu yerda tasdiqlaysiz", 3200);
  await tapOn(tab("To'lovlar")); await hide(); await sleep(600);
  await tapOn(page.locator('button', { hasText: "Chekni ko'rish" }).first());
  await cap("Chekni ko'ring: summa, karta va izohni tekshiring", 3400); await hide();
  await scrollBy(420, 1200); await sleep(500);
  await cap("Hammasi to'g'ri — «✅ Tasdiqlash»: obuna darhol faollashadi", 3000); await hide();
  await tapOn(page.locator('button', { hasText: 'Tasdiqlash' }).first()); await sleep(1500);
  await cap("Mos kelmasa — «❌ Rad etish» va sabab yoziladi", 3000); await hide();
  await tapOn(page.locator('button', { hasText: 'Rad etish' }).first());
  await page.locator('input[placeholder^="Masalan: summa"]').type('Summa mos kelmadi', { delay: 90 }); await sleep(600);
  await tapOn(page.locator('button.danger', { hasText: 'Rad etish' }).first()); await sleep(1200);

  // 4) Odamlar
  await cap("4. 👤 Odamlar: qidirish, obuna berish, bloklash, admin qilish", 3200);
  await tapOn(tab('Odamlar')); await hide(); await sleep(700);
  await page.locator('input[placeholder^="Ism, telefon"]').type('Anvar', { delay: 120 }); await sleep(1200);
  await tapOn(page.locator('button.plain').first()); await sleep(600);
  await cap("Foydalanuvchini bosing: «30 kun obuna», «Bloklash», «Admin qilish»", 3800); await hide();
  await scrollBy(220, 800); await sleep(1500);

  // 5) E'lonlar
  await cap("5. 📦 E'lonlar: barcha e'lonlar, manba bo'yicha, kerak bo'lsa o'chirish", 3400);
  await tapOn(tab("E'lonlar")); await hide(); await sleep(600);
  await page.locator('input[placeholder^="Shahar, matn"]').type('Buxoro', { delay: 120 }); await sleep(1500);
  await scrollBy(500, 1500); await sleep(1200);

  // 6) Jurnal
  await cap("6. 📋 Jurnal: bot guruh xabarlari bilan nima qilganini ko'rsatadi", 3400);
  await tapOn(tab('Jurnal')); await hide(); await sleep(800);
  await scrollBy(350, 1500); await sleep(1500);

  // 7) Karta
  await cap("7. ⚙ Karta: obuna to'lovi qabul qilinadigan karta ma'lumotlari", 3400);
  await tapOn(tab('Karta')); await hide(); await sleep(900);
  await cap("Raqam, egasi, bank va izohni o'zgartirib «Saqlash» ni bosing", 3400); await hide();
  await tapOn(page.locator('button', { hasText: 'Saqlash' }).first()); await sleep(2000);

  // yakun
  await page.evaluate(() => { const t = document.getElementById('vtitle'); t.innerHTML = '<div class="logo">✅</div><h1>Tayyor!</h1><p>Admin panel: parol bilan kirish,<br>to\'lovlarni tasdiqlash, odamlar va e\'lonlarni boshqarish</p><small>Savollar: @YukFarGo_Admin · +998953332380</small>'; t.classList.remove('off'); });
  await sleep(4200);
  await page.close(); await ctx.close(); await browser.close();
  console.log(fs.readdirSync(dir));
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
