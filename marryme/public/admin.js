import { GROUPS } from '/catalog.js';

const tg = window.Telegram?.WebApp;
tg?.ready(); tg?.expand();
try { tg?.setHeaderColor?.('#0f0a0d'); tg?.setBackgroundColor?.('#0f0a0d'); tg?.setBottomBarColor?.('#150e12'); } catch {}
const initData = tg?.initData || (location.hostname === 'localhost' ? 'dev' : '');
const $ = (s) => document.querySelector(s);
const money = (n) => n.toLocaleString('en-US') + '$';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STATUS = { pending: 'Yangi', confirmed: 'Tasdiqlangan', cancelled: 'Bekor qilingan', done: 'Yakunlangan' };
const MON = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const WD = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const hap = (t = 'success') => tg?.HapticFeedback?.notificationOccurred(t);

async function api(path, opt = {}) {
  const r = await fetch(path, { ...opt, headers: { 'content-type': 'application/json', 'x-init-data': initData } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Xatolik');
  return j;
}
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 3000); }
const dparts = (s) => { const [y, m, d] = s.split('-').map(Number); return { d, mon: MON[m - 1], wd: WD[new Date(y, m - 1, d).getDay()], y }; };

let view = 'new', list = [], filter = 'confirmed', openB = new Set(), cat = null, dirty = false, openS = new Set(), lastPending = null;

/* ---------- Oyna (sheet) ---------- */
function ask({ title, text, ok = 'Ha', okClass = 'green', input, chips = [] }) {
  return new Promise((res) => {
    const sh = $('#sheet'); sh.hidden = false;
    sh.innerHTML = `<div class="panel sh"><div class="grab"></div><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}
      ${chips.length ? `<div class="qr">${chips.map((c) => `<button data-chip="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
      ${input ? `<textarea id="sh-in" rows="2" placeholder="${esc(input)}"></textarea>` : ''}
      <div class="acts two" style="margin-top:14px"><button class="big grey" data-r="no">Orqaga</button><button class="big ${okClass}" data-r="ok">${esc(ok)}</button></div></div>`;
    const done = (v) => { sh.hidden = true; sh.onclick = null; res(v); };
    sh.onclick = (e) => {
      if (e.target === sh) return done(null);
      const chip = e.target.closest('[data-chip]'); if (chip) { $('#sh-in').value = chip.dataset.chip; return; }
      const r = e.target.closest('[data-r]'); if (!r) return;
      done(r.dataset.r === 'ok' ? { value: $('#sh-in')?.value.trim() || '' } : null);
    };
  });
}

/* ---------- Bronlar ---------- */
function bookingCard(b) {
  const p = dparts(b.date), open = openB.has(b.id);
  const tgLink = b.tgUsername ? `https://t.me/${esc(b.tgUsername)}` : `tg://user?id=${b.userId}`;
  const acts = {
    pending: `<div class="acts two"><button class="big green" data-a="ok" data-id="${b.id}">✅ Tasdiqlash</button><button class="big red" data-a="no" data-id="${b.id}">❌ Rad etish</button></div>`,
    confirmed: `<div class="acts two"><button class="big gold" data-a="done" data-id="${b.id}">🎉 O‘tkazildi</button><button class="big red" data-a="no" data-id="${b.id}">❌ Bekor qilish</button></div>`,
    cancelled: `<div class="acts"><button class="big grey" data-a="ok" data-id="${b.id}">↩️ Qayta tasdiqlash</button></div>`,
    done: '',
  }[b.status];
  return `<section class="card bk"><div class="bk-h"><div class="dt"><b>${p.d}</b><small>${p.mon.slice(0, 3)}</small></div>
    <div class="who"><b>${esc(b.name)}</b><span>${p.wd}${b.time ? ' · ⏰ ' + esc(b.time) : ''}${b.guests ? ' · 👥 ' + b.guests : ''}</span></div><span class="badge s-${b.status}">${STATUS[b.status]}</span></div>
    <div class="bk-b"><div class="contact"><a class="cbtn" href="tel:${esc(b.phone)}">📞 ${esc(b.phone)}</a><a class="cbtn" href="${tgLink}">✈️ Telegram</a></div>
    <div class="price-row" data-a="tog" data-id="${b.id}"><div><small>${b.price.items.length} ta xizmat ${open ? '▴' : '▾'}</small><strong>${money(b.price.total)}${b.price.hasFrom ? ' dan' : ''}</strong></div><small>${open ? 'yopish' : 'ko‘rish'}</small></div>
    ${open ? `<div class="items">${b.price.items.map((i) => `<div><span>${esc(i.label)}</span><span>${i.negotiable ? 'kelishiladi' : money(i.amount) + (i.from ? ' dan' : '')}</span></div>`).join('')}</div>` : ''}
    ${b.comment ? `<p class="note">💬 ${esc(b.comment)}</p>` : ''}${b.adminNote ? `<p class="note">📝 ${esc(b.adminNote)}</p>` : ''}
    ${acts}<div style="text-align:center"><button class="lnk" data-a="del" data-id="${b.id}">O‘chirib tashlash</button></div></div></section>`;
}
function renderBookings() {
  const pend = list.filter((b) => b.status === 'pending');
  if (view === 'new') {
    const rows = [...pend].sort((a, b) => a.id - b.id);
    $('#main').innerHTML = `<div class="top-h"><h2>Yangi bronlar</h2><small>${rows.length ? 'Tasdiqlang yoki rad eting' : ''}</small></div>` +
      (rows.length ? `<div class="hint-b">👇 Har bir bron uchun <b>Tasdiqlash</b> yoki <b>Rad etish</b> tugmasini bosing. Mijozga avtomatik xabar ketadi.</div>` + rows.map(bookingCard).join('')
        : '<div class="empty"><div style="font-size:54px">🎉</div>Hamma bronlar ko‘rib chiqilgan.<br>Yangi bron kelsa, shu yerda va botda ko‘rinadi.</div>');
  } else {
    const F = [['confirmed', '✅ Tasdiqlangan'], ['done', '🎉 O‘tkazilgan'], ['cancelled', '❌ Bekor'], ['all', 'Hammasi']];
    const cnt = (k) => list.filter((b) => k === 'all' || b.status === k).length;
    const rows = list.filter((b) => (filter === 'all' ? true : b.status === filter)).sort((a, b) => (filter === 'confirmed' ? a.date.localeCompare(b.date) : b.id - a.id));
    const rev = list.filter((b) => b.status === 'confirmed' || b.status === 'done').reduce((s, b) => s + b.price.total, 0);
    $('#main').innerHTML = `<div class="top-h"><h2>Bronlar</h2><small>Tasdiqlangan jami: <b style="color:var(--acc2)">${money(rev)}</b></small></div>
      <div class="chips">${F.map(([k, l]) => `<button data-f="${k}" class="${filter === k ? 'on' : ''}">${l} (${cnt(k)})</button>`).join('')}</div>` +
      (rows.length ? rows.map(bookingCard).join('') : '<div class="empty">Bu bo‘limda bronlar yo‘q</div>');
  }
  const nb = $('#nb'); nb.hidden = !pend.length; nb.textContent = pend.length;
}
async function loadBookings(quiet) {
  try {
    list = await api('/api/admin/bookings');
    const n = list.filter((b) => b.status === 'pending').length;
    if (lastPending !== null && n > lastPending) { toast('🆕 Yangi bron keldi!'); hap(); }
    lastPending = n;
    if (view !== 'prices') renderBookings();
  } catch (e) { if (!quiet) $('#main').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
async function setStatus(id, status, note) {
  try { await api('/api/admin/bookings/' + id, { method: 'PATCH', body: JSON.stringify({ status, note }) }); hap(); await loadBookings(); return true; }
  catch (e) { toast(e.message); hap('error'); return false; }
}
async function bookingAction(a, id) {
  const b = list.find((x) => x.id === id); if (!b) return;
  if (a === 'tog') { openB.has(id) ? openB.delete(id) : openB.add(id); return renderBookings(); }
  if (a === 'ok') {
    const r = await ask({ title: 'Bronni tasdiqlaysizmi?', text: `${b.name} — ${b.date}. Sana band bo‘ladi va mijozga xabar ketadi.`, ok: '✅ Ha, tasdiqlash' });
    if (r && (await setStatus(id, 'confirmed'))) toast('✅ Tasdiqlandi, mijozga xabar yuborildi');
  } else if (a === 'no') {
    const r = await ask({ title: 'Bronni bekor qilish', text: 'Sababni yozing — mijozga yuboriladi (yozmasangiz ham bo‘ladi).', input: 'Masalan: bu sana band', chips: ['Bu sana band', 'Siz bilan bog‘lana olmadik', 'Xizmat mavjud emas'], ok: '❌ Bekor qilish', okClass: 'red' });
    if (r && (await setStatus(id, 'cancelled', r.value))) toast('Bron bekor qilindi, mijozga xabar yuborildi');
  } else if (a === 'done') {
    const r = await ask({ title: 'Tadbir o‘tkazildimi?', text: 'Bron “O‘tkazilgan” deb belgilanadi.', ok: '🎉 Ha', okClass: 'gold' });
    if (r && (await setStatus(id, 'done'))) toast('Yakunlandi 🎉');
  } else if (a === 'del') {
    const r = await ask({ title: 'Butunlay o‘chirasizmi?', text: 'Bu bronni qayta tiklab bo‘lmaydi.', ok: '🗑 O‘chirish', okClass: 'red' });
    if (r) { try { await api('/api/admin/bookings/' + id, { method: 'DELETE' }); toast('O‘chirildi'); await loadBookings(); } catch (e) { toast(e.message); } }
  }
}

/* ---------- Narxlar va xizmatlar ---------- */
const rid = () => Math.random().toString(36).slice(2, 8);
const mode = (o) => (o.negotiable ? 'neg' : o.from ? 'from' : 'exact');
const priceLabel = (o) => (o.negotiable ? 'kelishiladi' : money(o.price) + (o.from ? ' dan' : ''));
function summary(c) {
  if (c.type === 'toggle') return priceLabel(c);
  if (c.type === 'qty') return `${money(c.unit)} / ${c.unitLabel}`;
  const pr = c.options.filter((o) => !o.negotiable).map((o) => o.price);
  const neg = c.options.some((o) => o.negotiable);
  return `${c.options.length} ta variant${pr.length ? ' · ' + (Math.min(...pr) === Math.max(...pr) ? money(pr[0]) : money(Math.min(...pr)) + ' – ' + money(Math.max(...pr))) : ''}${neg && pr.length ? ' + kelishiladi' : neg ? ' · kelishiladi' : ''}`;
}
const modeSel = (ci, oi, o) => `<select data-ci="${ci}" ${oi !== undefined ? `data-oi="${oi}"` : ''} data-f="mode"><option value="exact" ${mode(o) === 'exact' ? 'selected' : ''}>Aniq narx</option><option value="from" ${mode(o) === 'from' ? 'selected' : ''}>… dan boshlanadi</option><option value="neg" ${mode(o) === 'neg' ? 'selected' : ''}>Kelishiladi</option></select>`;
function editor(c, ci) {
  let body = '';
  if (c.type === 'single' || c.type === 'multi') {
    body = `<div class="fl"><label>Variantlar (nomi va narxi)</label>${c.options.map((o, oi) => `<div class="vr"><input data-ci="${ci}" data-oi="${oi}" data-f="label" value="${esc(o.label)}" placeholder="Variant nomi" /><button class="x" data-e="delopt" data-ci="${ci}" data-oi="${oi}">✕</button>
      <div class="pp"><div class="mny"><input type="number" inputmode="numeric" min="0" data-ci="${ci}" data-oi="${oi}" data-f="price" value="${o.price}" ${o.negotiable ? 'disabled' : ''} /></div>${modeSel(ci, oi, o)}</div></div>`).join('')}
      <button class="addv" data-e="addopt" data-ci="${ci}">＋ Variant qo‘shish</button></div>`;
  } else if (c.type === 'toggle') {
    body = `<div class="fl"><label>Narxi</label><div class="vr" style="grid-template-columns:1fr"><div class="pp"><div class="mny"><input type="number" inputmode="numeric" min="0" data-ci="${ci}" data-f="price" value="${c.price}" ${c.negotiable ? 'disabled' : ''} /></div>${modeSel(ci, undefined, c)}</div></div></div>`;
  } else {
    body = `<div class="fl"><label>1 dona narxi</label><div class="mny"><input type="number" inputmode="numeric" min="0" data-ci="${ci}" data-f="unit" value="${c.unit}" /></div></div>
      <div class="fl" style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label>Birlik nomi</label><input data-ci="${ci}" data-f="unitLabel" value="${esc(c.unitLabel)}" /></div><div><label>Eng ko‘pi</label><input type="number" min="1" data-ci="${ci}" data-f="max" value="${c.max}" /></div></div>`;
  }
  return `<section class="sv ${openS.has(c.key) ? 'open' : ''} ${c.hidden ? 'hid' : ''}"><button class="sv-h" data-e="open" data-k="${c.key}"><span class="ci">${esc(c.icon)}</span><span class="tt"><b>${esc(c.title)}${c.hidden ? ' <span style="color:var(--mut);font-weight:400">(yashirin)</span>' : ''}</b><small>${esc(summary(c))}</small></span><span class="ch">⌄</span></button>
  <div class="sv-b"><div class="fl"><label>Xizmat nomi</label><div style="display:grid;grid-template-columns:64px 1fr;gap:8px"><input data-ci="${ci}" data-f="icon" value="${esc(c.icon)}" maxlength="4" style="text-align:center" /><input data-ci="${ci}" data-f="title" value="${esc(c.title)}" /></div></div>
  ${body}
  <div class="fl"><label>Qaysi bo‘limda ko‘rinadi</label><select data-ci="${ci}" data-f="group">${GROUPS.map((g) => `<option value="${g.id}" ${g.id === c.group ? 'selected' : ''}>${g.icon} ${g.title}</option>`).join('')}</select></div>
  <div class="sw"><span>Mijozlarga ko‘rsatish</span><button class="${c.hidden ? '' : 'on'}" data-e="vis" data-ci="${ci}" aria-label="ko‘rsatish"></button></div>
  <button class="dang" data-e="delcat" data-ci="${ci}">🗑 Bu xizmatni o‘chirish</button></div></section>`;
}
function renderPrices() {
  const body = GROUPS.map((g) => {
    const items = cat.map((c, ci) => [c, ci]).filter(([c]) => c.group === g.id);
    return items.length ? `<div class="gh">${g.icon} ${g.title}</div>${items.map(([c, ci]) => editor(c, ci)).join('')}` : '';
  }).join('');
  $('#main').innerHTML = `<div class="top-h"><h2>Narxlar</h2><small>Xizmatni bosing — narxini o‘zgartiring</small></div>
    <div class="hint-b">💡 Pastdagi <b>Saqlash</b> tugmasini bosgach mijozlar yangi narxni ko‘radi. Eski bronlar narxi o‘zgarmaydi.</div>${body}
    <button class="btn" style="width:100%;margin-top:8px" data-e="addcat">＋ Yangi xizmat qo‘shish</button>
    <button class="lnk" style="width:100%" data-e="reset">Hammasini dastlabki holatga qaytarish</button>`;
  renderSave();
}
function renderSave() {
  const sb = $('#savebar'); sb.hidden = !(view === 'prices' && dirty);
  sb.innerHTML = `<span>Saqlanmagan o‘zgarishlar bor</span><button class="btn" data-e="save">💾 Saqlash</button>`;
}
async function loadCatalog() {
  $('#main').innerHTML = '<div class="empty">Yuklanmoqda…</div>';
  try { cat = await api('/api/catalog'); dirty = false; renderPrices(); } catch (e) { toast(e.message); }
}
function onEdit(el) {
  const c = cat[el.dataset.ci]; if (!c) return;
  const f = el.dataset.f, t = el.dataset.oi !== undefined ? c.options[el.dataset.oi] : c;
  const v = el.type === 'number' ? Number(el.value) : el.value;
  if (f === 'mode') { t.from = v === 'from'; t.negotiable = v === 'neg'; if (v === 'neg') t.price = 0; dirty = true; renderPrices(); return; }
  t[f] = v;
  if (f === 'title') c.label = v;
  if (f === 'group') { dirty = true; renderPrices(); return; }
  dirty = true; renderSave();
  if (f === 'title' || f === 'icon') { const h = el.closest('.sv').querySelector('.sv-h'); h.querySelector('b').firstChild.textContent = c.title; h.querySelector('.ci').textContent = c.icon; }
}
function newService(type) {
  const base = { key: 'c' + rid(), group: GROUPS[0].id, title: 'Yangi xizmat', label: 'Yangi xizmat', icon: '⭐', type, hidden: false };
  if (type === 'toggle') Object.assign(base, { price: 0 });
  if (type === 'qty') Object.assign(base, { unit: 0, unitLabel: 'dona', max: 10 });
  if (type === 'single' || type === 'multi') base.options = [{ id: 'o' + rid(), label: 'Variant 1', price: 0 }];
  cat.push(base); openS.add(base.key); dirty = true; renderPrices();
  document.querySelector('.sv:last-of-type')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function pickType() {
  const sh = $('#sheet'); sh.hidden = false;
  sh.innerHTML = `<div class="panel sh"><div class="grab"></div><h2>Qanday xizmat?</h2><p>Eng mosini tanlang</p><div class="tpl">
   <button data-t="toggle"><span>🎯</span><div><b>Bitta narxli xizmat</b><small>Masalan: Dron — 500$</small></div></button>
   <button data-t="single"><span>📦</span><div><b>Paketlar (bittasi tanlanadi)</b><small>Masalan: Fotograf — Standart / Pro / Premium</small></div></button>
   <button data-t="qty"><span>🔢</span><div><b>Soni bilan xizmat</b><small>Masalan: Skripka — 50$ × necha dona</small></div></button>
   <button data-t="multi"><span>🎤</span><div><b>Ro‘yxatdan bir nechtasi</b><small>Masalan: xonandalar ro‘yxati</small></div></button></div></div>`;
  sh.onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { sh.hidden = true; sh.onclick = null; newService(b.dataset.t); } else if (e.target === sh) { sh.hidden = true; sh.onclick = null; } };
}

document.addEventListener('input', (e) => { const el = e.target; if (view === 'prices' && el.dataset.f && el.tagName !== 'SELECT') onEdit(el); });
document.addEventListener('change', (e) => { const el = e.target; if (view === 'prices' && el.dataset.f && el.tagName === 'SELECT') onEdit(el); });
document.addEventListener('click', async (e) => {
  const nav = e.target.closest('[data-v]'); if (nav) return show(nav.dataset.v);
  const f = e.target.closest('[data-f]'); if (f && view === 'all') { filter = f.dataset.f; return renderBookings(); }
  const a = e.target.closest('[data-a]'); if (a) return bookingAction(a.dataset.a, Number(a.dataset.id));
  const b = e.target.closest('[data-e]'); if (!b) return;
  const k = b.dataset.e, ci = b.dataset.ci !== undefined ? Number(b.dataset.ci) : null;
  if (k === 'open') { openS.has(b.dataset.k) ? openS.delete(b.dataset.k) : openS.add(b.dataset.k); b.closest('.sv').classList.toggle('open'); }
  else if (k === 'vis') { cat[ci].hidden = !cat[ci].hidden; dirty = true; renderPrices(); }
  else if (k === 'delcat') { if (await ask({ title: 'Xizmatni o‘chirasizmi?', text: `“${cat[ci].title}” mijozlar ro‘yxatidan butunlay olib tashlanadi.`, ok: '🗑 O‘chirish', okClass: 'red' })) { cat.splice(ci, 1); dirty = true; renderPrices(); } }
  else if (k === 'addopt') { cat[ci].options.push({ id: 'o' + rid(), label: 'Yangi variant', price: 0 }); dirty = true; renderPrices(); }
  else if (k === 'delopt') { cat[ci].options.splice(Number(b.dataset.oi), 1); dirty = true; renderPrices(); }
  else if (k === 'addcat') pickType();
  else if (k === 'save') {
    try { cat = await api('/api/admin/catalog', { method: 'PUT', body: JSON.stringify({ catalog: cat }) }); dirty = false; hap(); toast('✅ Saqlandi — mijozlar yangi narxni ko‘radi'); renderPrices(); } catch (er) { toast(er.message); hap('error'); }
  } else if (k === 'reset') {
    if (!(await ask({ title: 'Dastlabki holatga qaytarasizmi?', text: 'Barcha o‘zgartirgan narxlaringiz va qo‘shgan xizmatlaringiz yo‘qoladi.', ok: 'Ha, qaytarish', okClass: 'red' }))) return;
    try { cat = await api('/api/admin/catalog/reset', { method: 'POST' }); dirty = false; toast('Dastlabki holatga qaytdi'); renderPrices(); } catch (er) { toast(er.message); }
  }
});

function show(v) {
  if (view === 'prices' && dirty && v !== 'prices' && !confirm('Saqlanmagan o‘zgarishlar bor. Baribir chiqasizmi?')) return;
  view = v; window.scrollTo(0, 0);
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  if (v === 'prices') { dirty = false; $('#savebar').hidden = true; loadCatalog(); } else { $('#savebar').hidden = true; renderBookings(); }
}

/* ---------- Kirish ---------- */
function showLogin() {
  $('#nav').hidden = true;
  $('#main').innerHTML = `<div class="login card"><div class="lock">🔐</div><h2>Admin kirish</h2><p class="mini">Parol faqat bir marta so‘raladi — keyin eslab qolinadi</p><input id="pw" type="password" placeholder="Parol" autocomplete="current-password" /><button class="btn" id="go" style="width:100%">Kirish</button></div>`;
  const go = async () => {
    try { await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: $('#pw').value }) }); hap(); boot(); }
    catch (e) { toast(e.message); hap('error'); }
  };
  $('#go').onclick = go; $('#pw').onkeydown = (e) => e.key === 'Enter' && go();
}
async function boot() {
  let me;
  try { me = await api('/api/me'); } catch (e) { $('#main').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if (!me.admin) return showLogin();
  $('#nav').hidden = false;
  await loadBookings();
  show('new');
  setInterval(() => loadBookings(true), 20000);
}
boot();
