const { chromium } = require('playwright');
const fs = require('node:fs');
const OUT = '/tmp/claude-0/-home-user-Uchrashuvlar-miniapp/265575d5-758f-5ed9-aa05-72c6887c1e8c/scratchpad/guide';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2 });
  const p = await c.newPage();
  await p.goto('http://localhost:3111/?go=admin');
  await p.addStyleTag({ content: `*::-webkit-scrollbar{display:none} .bdg{position:fixed;z-index:99999;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:#e5322d;color:#fff;font:700 14px/26px -apple-system,Segoe UI,Roboto,sans-serif;text-align:center;box-shadow:0 2px 8px #0006;border:2px solid #fff;pointer-events:none}` });

  // badge: element markazining chap-yuqori burchagiga raqam qo'yadi
  const badge = async (sel, n, { dx = 0, dy = 0, nth = 0, corner = 'tl' } = {}) => {
    await p.evaluate(({ sel, n, dx, dy, nth, corner }) => {
      const area = (e) => { const r = e.getBoundingClientRect(); return r.width * r.height; };
      const els = typeof sel === 'string' && sel.startsWith('text=') ? [...document.querySelectorAll('button,a,b,h3,h4,div,span,p')].filter((e) => e.textContent.trim().includes(sel.slice(5)) && area(e) > 0).sort((a, b) => area(a) - area(b)) : [...document.querySelectorAll(sel)];
      const el = els[nth]; if (!el) { console.log('YO\'Q: ' + sel); return; }
      const r = el.getBoundingClientRect();
      const d = document.createElement('div'); d.className = 'bdg'; d.textContent = n;
      d.style.left = (corner === 'tl' ? r.left + 6 : corner === 'tr' ? r.right - 6 : r.left + r.width / 2) + dx + 'px'; d.style.top = (corner === 'c' ? r.top + r.height / 2 : r.top + 4) + dy + 'px';
      document.body.appendChild(d);
    }, { sel, n, dx, dy, nth, corner });
  };
  const clearBadges = () => p.evaluate(() => document.querySelectorAll('.bdg').forEach((e) => e.remove()));
  const shot = async (name) => { await sleep(500); await p.screenshot({ path: `${OUT}/${name}.png` }); await clearBadges(); };
  const scrollTo = async (y) => { await p.evaluate((y) => { const els = [document.scrollingElement, ...document.querySelectorAll('.content, .shell, main')]; els.forEach((e) => e && (e.scrollTop = y)); window.scrollTo(0, y); }, y); await sleep(300); };

  // 1) kirish
  await p.waitForSelector('input');
  await p.fill('input', 'Demo2026'); await sleep(200);
  await badge('input', 1, { corner: 'tl', dx: 14, dy: -10 }); await badge('button.btn', 2, { corner: 'tr', dx: -14, dy: -10 });
  await shot('01-kirish');
  await p.click('text=Kirish'); await p.waitForSelector('text=Statistika'); await sleep(900);

  // 2) statistika (yuqori)
  await badge('.tabs2', 1, { corner: 'tl', dx: 14, dy: -6 }); await badge('.kpis', 2, { corner: 'tl', dx: 14, dy: -6 });
  await badge('.card', 3, { nth: 0, corner: 'tr', dx: -14, dy: 0 });
  await shot('02-statistika');
  // 3) statistika: e'lonlar
  await scrollTo(560);
  await badge('.kpis', 4, { nth: 1, corner: 'tl', dx: 14, dy: -6 }); await badge('.chart.sm', 5, { nth: 1, corner: 'tl', dx: 14, dy: -6 });
  await shot('03-statistika-2');
  // obuna va daromad
  await scrollTo(1250);
  await badge('text=Mashhur yo\'nalishlar', 6, { corner: 'tl', dx: 14, dy: 0 }); await badge('.kpis', 7, { nth: 2, corner: 'tl', dx: 14, dy: -6 });
  await shot('04-daromad');
  await scrollTo(2200);
  await badge('.two .btn.ghost', 8, { nth: 0, corner: 'tl', dx: 14, dy: 0 });
  await shot('04b-eksport');
  await scrollTo(0);

  // 4) to'lovlar
  await p.click('text=To\'lovlar'); await sleep(900);
  await p.locator('button', { hasText: "Chekni ko'rish" }).first().click(); await sleep(900);
  await badge('.scopes', 1, { corner: 'tl', dx: 14, dy: -6 }); await badge('.card', 2, { nth: 0, corner: 'tr', dx: -14 });
  await badge('img.receipt', 3, { corner: 'tl', dx: 14, dy: 14 });
  await shot('05-tolovlar');
  await scrollTo(300);
  await badge('button.btn:not(.ghost):not(.danger)', 4, { nth: 0, corner: 'tl', dx: 14, dy: -6 }); await badge('button.btn.ghost', 5, { nth: 0, corner: 'tr', dx: -14, dy: -6 });
  await shot('05b-tolov-tugmalar');
  await scrollTo(0);

  // 5) odamlar
  await p.click('text=Odamlar'); await sleep(900);
  await p.locator('input[placeholder^="Ism, telefon"]').fill('Anvar'); await sleep(1200);
  await p.locator('button.plain').first().click(); await sleep(600);
  await badge('.searchbox', 1, { corner: 'tl', dx: 14, dy: 0 }); await badge('select, .select', 2, { corner: 'tl', dx: 14, dy: 0 });
  await badge('button.plain', 3, { corner: 'tr', dx: -14, dy: 6 });
  await badge('.actions input', 4, { corner: 'tl', dx: 0, dy: -4 }); await badge('text=Bloklash', 5, { corner: 'tl', dx: 0, dy: -6 }); await badge('text=Admin qilish', 6, { corner: 'tl', dx: 0, dy: -6 });
  await shot('06-odamlar');

  // 6) e'lonlar
  await p.click("text=E'lonlar"); await sleep(900);
  await p.locator('input[placeholder^="Shahar, matn"]').fill('Buxoro'); await sleep(1300);
  await badge('.searchbox', 1, { corner: 'tl', dx: 14 }); await badge('select, .select', 2, { corner: 'tl', dx: 14 });
  await badge('.card.searchbox ~ .card, .card:has(.link)', 3, { nth: 0, corner: 'tr', dx: -14, dy: 6 }); await badge('text=O\'chirish', 4, { nth: 0, corner: 'tl', dx: 0, dy: -6 });
  await shot('07-elonlar');

  // 7) jurnal
  await p.click('text=Jurnal'); await sleep(1000);
  await badge('.scopes', 1, { corner: 'tl', dx: 14, dy: -6 }); await badge('.chip', 2, { nth: 0, corner: 'tl', dx: 0, dy: -4 });
  await badge('.card', 3, { nth: 0, corner: 'tr', dx: -14, dy: 6 }); await badge('text=E\'lon sifatida saqlash', 4, { corner: 'tl', dx: 0, dy: -6 });
  await shot('08-jurnal');

  // 8) karta
  await p.click('text=Karta'); await sleep(900);
  await badge('input', 1, { nth: 0, corner: 'tr', dx: -14, dy: -10 }); await badge('input', 2, { nth: 1, corner: 'tr', dx: -14, dy: -10 });
  await badge('input', 3, { nth: 2, corner: 'tr', dx: -14, dy: -10 }); await badge('input', 4, { nth: 3, corner: 'tr', dx: -14, dy: -10 });
  await badge('button.btn', 5, { nth: 0, corner: 'tr', dx: -14, dy: -10 });
  await shot('09-karta');
  await b.close();
  console.log(fs.readdirSync(OUT).filter((f) => f.endsWith('.png')));
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
