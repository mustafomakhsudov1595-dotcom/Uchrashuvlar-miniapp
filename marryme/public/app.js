import { CATALOG, computePrice, PHONE, PHONE_RAW } from '/catalog.js';

const tg = window.Telegram?.WebApp;
tg?.ready(); tg?.expand();
const initData = tg?.initData || (location.hostname === 'localhost' ? 'dev' : '');
const $ = (s) => document.querySelector(s);
const money = (n) => n.toLocaleString('en-US') + '$';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STATUS = { pending: 'Kutilmoqda', confirmed: 'Tasdiqlandi', cancelled: 'Bekor qilindi', done: 'Yakunlandi' };

async function api(path, opt = {}) {
  const r = await fetch(path, { ...opt, headers: { 'content-type': 'application/json', 'x-init-data': initData } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Xatolik');
  return j;
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 3200);
}
const haptic = (k = 'light') => tg?.HapticFeedback?.impactOccurred(k);

let sel = {};
let tab = 'build';
let busy = [];

function optionBtn(key, o, on, multi) {
  const price = o.negotiable ? 'kelishiladi' : o.price === 0 ? 'Bepul' : `${o.from ? 'dan ' : ''}${money(o.price)}`;
  return `<button class="opt ${on ? 'on' : ''}" data-act="pick" data-key="${key}" data-id="${o.id}"><span class="l"><span class="chk">${on ? '✓' : ''}</span>${esc(o.label)}</span><b>${price}</b></button>`;
}
function renderBuild() {
  $('#main').innerHTML = CATALOG.map((c) => {
    let body = '';
    if (c.type === 'single') body = c.options.map((o) => optionBtn(c.key, o, sel[c.key] === o.id)).join('');
    else if (c.type === 'multi') body = c.options.map((o) => optionBtn(c.key, o, (sel[c.key] || []).includes(o.id))).join('');
    else if (c.type === 'toggle') body = `<button class="opt ${sel[c.key] ? 'on' : ''}" data-act="toggle" data-key="${c.key}"><span class="l"><span class="chk">${sel[c.key] ? '✓' : ''}</span>${esc(c.label)}</span><b>${c.from ? 'dan ' : ''}${money(c.price)}</b></button>`;
    else if (c.type === 'qty') body = `<div class="qty"><div><b>${money(c.unit)}</b> / 1 ${c.unitLabel}</div><div class="st"><button data-act="dec" data-key="${c.key}">−</button><span class="n">${sel[c.key] || 0}</span><button data-act="inc" data-key="${c.key}">+</button></div></div>`;
    return `<section class="card"><h3>${c.icon} ${esc(c.title)}</h3>${c.hint ? `<p class="hint">${esc(c.hint)}</p>` : ''}<div class="opts">${body}</div></section>`;
  }).join('') + `<p class="foot">Savol bormi? <a href="tel:${PHONE_RAW}">${PHONE}</a></p>`;
  renderBar();
}
function renderBar() {
  const bar = $('#bar');
  if (tab !== 'build') { bar.hidden = true; return; }
  const p = computePrice(sel);
  bar.hidden = false;
  bar.innerHTML = `<div class="t"><small>${p.items.length} ta xizmat${p.hasFrom ? ' · "dan" narxlar' : ''}</small><strong>${money(p.total)}${p.hasFrom ? ' dan' : ''}</strong></div><button class="btn" data-act="book" ${p.items.length ? '' : 'disabled'}>Bron qilish</button>`;
}

function openForm() {
  const p = computePrice(sel);
  const today = new Date().toISOString().slice(0, 10);
  const u = tg?.initDataUnsafe?.user;
  const saved = JSON.parse(localStorage.getItem('mm_contact') || '{}');
  const sheet = $('#sheet');
  sheet.hidden = false;
  sheet.innerHTML = `<div class="panel"><h2>Bronni rasmiylashtirish</h2>
  <div class="sum">${p.items.map((i) => `<div><span>${esc(i.label)}</span><span>${i.negotiable ? 'kelishiladi' : (i.from ? 'dan ' : '') + money(i.amount)}</span></div>`).join('')}
  <div class="tot"><span>Yakuniy narx</span><span>${money(p.total)}${p.hasFrom ? ' dan' : ''}</span></div></div>
  ${p.hasFrom || p.hasNegotiable ? '<p class="hint">“dan” va “kelishiladi” bandlari bo‘yicha aniq narxni administrator tasdiqlaganda aytadi.</p>' : ''}
  <div class="row2"><div><label>Sana *</label><input id="f-date" type="date" min="${today}" /></div><div><label>Vaqt</label><input id="f-time" type="time" /></div></div>
  <div class="row2"><div><label>Ismingiz *</label><input id="f-name" value="${esc(saved.name || u?.first_name || '')}" /></div><div><label>Mehmonlar soni</label><input id="f-guests" type="number" min="0" inputmode="numeric" /></div></div>
  <label>Telefon *</label><input id="f-phone" type="tel" placeholder="+998 90 123 45 67" value="${esc(saved.phone || '')}" />
  <label>Izoh (ixtiyoriy)</label><textarea id="f-comment" rows="2" placeholder="Istaklaringiz..."></textarea>
  <div class="row2" style="margin-top:14px"><button class="btn ghost" data-act="close">Orqaga</button><button class="btn" data-act="submit">Yuborish</button></div></div>`;
}
async function submit(btn) {
  const v = (id) => $(id).value.trim();
  const data = { selection: sel, date: v('#f-date'), time: v('#f-time'), name: v('#f-name'), phone: v('#f-phone'), guests: v('#f-guests'), comment: v('#f-comment') };
  if (!data.date) return toast('Sanani tanlang');
  if (busy.includes(data.date)) return toast('Bu sana band, boshqasini tanlang');
  if (data.name.length < 2) return toast('Ismingizni kiriting');
  if (data.phone.replace(/\D/g, '').length < 9) return toast('Telefon raqamni kiriting');
  btn.disabled = true;
  try {
    await api('/api/bookings', { method: 'POST', body: JSON.stringify(data) });
    localStorage.setItem('mm_contact', JSON.stringify({ name: data.name, phone: data.phone }));
    tg?.HapticFeedback?.notificationOccurred('success');
    $('#sheet').hidden = true; sel = {};
    toast('✅ Bron yuborildi! Tez orada bog‘lanamiz');
    setTab('my');
  } catch (e) { toast(e.message); btn.disabled = false; }
}

async function renderMy() {
  $('#main').innerHTML = '<div class="empty">Yuklanmoqda…</div>';
  try {
    const list = await api('/api/my');
    $('#main').innerHTML = list.length ? list.map((b) => `<section class="card"><div class="top"><b>Bron #${b.id}</b><span class="badge s-${b.status}">${STATUS[b.status]}</span></div>
      <p class="mini">📅 ${esc(b.date)} ${esc(b.time)} ${b.guests ? '· 👥 ' + b.guests : ''}</p>
      <div class="sum">${b.price.items.map((i) => `<div><span>${esc(i.label)}</span><span>${i.negotiable ? 'kelishiladi' : (i.from ? 'dan ' : '') + money(i.amount)}</span></div>`).join('')}<div class="tot"><span>Jami</span><span>${money(b.price.total)}${b.price.hasFrom ? ' dan' : ''}</span></div></div>
      ${b.adminNote ? `<p class="mini">📝 ${esc(b.adminNote)}</p>` : ''}
      ${b.status === 'pending' ? `<button class="btn ghost" data-act="cancel" data-id="${b.id}">Bekor qilish</button>` : ''}</section>`).join('')
      : '<div class="empty">Hozircha bronlar yo‘q.<br>“Tanlash” bo‘limidan boshlang 💍</div>';
  } catch (e) { $('#main').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}

function setTab(t) {
  tab = t;
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  window.scrollTo(0, 0);
  if (t === 'build') renderBuild(); else { renderBar(); renderMy(); }
}

document.addEventListener('click', async (e) => {
  const tabBtn = e.target.closest('[data-tab]');
  if (tabBtn) return setTab(tabBtn.dataset.tab);
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const { act, key, id } = el.dataset;
  haptic();
  if (act === 'pick') {
    const c = CATALOG.find((x) => x.key === key);
    if (c.type === 'single') sel[key] = sel[key] === id ? undefined : id;
    else { const a = new Set(sel[key] || []); a.has(id) ? a.delete(id) : a.add(id); sel[key] = [...a]; }
    renderBuild();
  } else if (act === 'toggle') { sel[key] = !sel[key]; renderBuild(); }
  else if (act === 'inc' || act === 'dec') {
    const c = CATALOG.find((x) => x.key === key);
    sel[key] = Math.min(c.max, Math.max(0, (sel[key] || 0) + (act === 'inc' ? 1 : -1))); renderBuild();
  } else if (act === 'book') { try { busy = await api('/api/busy'); } catch {} openForm(); }
  else if (act === 'close') $('#sheet').hidden = true;
  else if (act === 'submit') submit(el);
  else if (act === 'cancel') {
    if (!confirm('Bronni bekor qilasizmi?')) return;
    try { await api(`/api/my/${id}/cancel`, { method: 'POST' }); toast('Bekor qilindi'); renderMy(); } catch (er) { toast(er.message); }
  }
});

if (tg) { tg.setHeaderColor?.('secondary_bg_color'); }
setTab('build');
