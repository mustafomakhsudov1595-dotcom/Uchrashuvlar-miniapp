import { GROUPS } from '/catalog.js';
const tg = window.Telegram?.WebApp;
tg?.ready(); tg?.expand();
const initData = tg?.initData || (location.hostname === 'localhost' ? 'dev' : '');
const $ = (s) => document.querySelector(s);
const money = (n) => n.toLocaleString('en-US') + '$';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STATUS = { pending: 'Kutilmoqda', confirmed: 'Tasdiqlangan', cancelled: 'Bekor', done: 'Yakunlangan' };
const FILTERS = [['pending', 'Yangi'], ['confirmed', 'Tasdiqlangan'], ['done', 'Yakunlangan'], ['cancelled', 'Bekor'], ['all', 'Hammasi']];
let list = [], filter = 'pending';

async function api(path, opt = {}) {
  const r = await fetch(path, { ...opt, headers: { 'content-type': 'application/json', 'x-init-data': initData } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Xatolik');
  return j;
}
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 3000); }

function render() {
  const cnt = (s) => list.filter((b) => s === 'all' || b.status === s).length;
  const revenue = list.filter((b) => b.status === 'confirmed' || b.status === 'done').reduce((s, b) => s + b.price.total, 0);
  $('#stats').innerHTML = `<div><b>${cnt('pending')}</b><small>Yangi</small></div><div><b>${cnt('confirmed')}</b><small>Tasdiqlangan</small></div><div><b>${money(revenue)}</b><small>Daromad (dan)</small></div>`;
  $('#chips').innerHTML = FILTERS.map(([k, l]) => `<button data-f="${k}" class="${filter === k ? 'on' : ''}">${l} (${cnt(k)})</button>`).join('');
  const rows = list.filter((b) => filter === 'all' || b.status === filter);
  $('#main').innerHTML = rows.length ? rows.map((b) => `<section class="card"><div class="top"><b>#${b.id} · ${esc(b.name)}</b><span class="badge s-${b.status}">${STATUS[b.status]}</span></div>
    <p class="mini">📅 <b>${esc(b.date)}</b> ${esc(b.time)} ${b.guests ? '· 👥 ' + b.guests : ''}</p>
    <p class="mini">📞 <a href="tel:${esc(b.phone)}">${esc(b.phone)}</a>${b.tgUsername ? ` · <a href="https://t.me/${esc(b.tgUsername)}">@${esc(b.tgUsername)}</a>` : ''}</p>
    <div class="sum">${b.price.items.map((i) => `<div><span>${esc(i.label)}</span><span>${i.negotiable ? 'kelishiladi' : (i.from ? 'dan ' : '') + money(i.amount)}</span></div>`).join('')}<div class="tot"><span>Jami</span><span>${money(b.price.total)}${b.price.hasFrom ? ' dan' : ''}</span></div></div>
    ${b.comment ? `<p class="mini">💬 ${esc(b.comment)}</p>` : ''}${b.adminNote ? `<p class="mini">📝 ${esc(b.adminNote)}</p>` : ''}
    <div class="acts">
      ${b.status === 'pending' || b.status === 'cancelled' ? `<button class="btn ok" data-a="confirmed" data-id="${b.id}">✅ Tasdiqlash</button>` : ''}
      ${b.status === 'confirmed' ? `<button class="btn" data-a="done" data-id="${b.id}">🎉 Yakunlandi</button>` : ''}
      ${b.status !== 'cancelled' && b.status !== 'done' ? `<button class="btn no" data-a="cancelled" data-id="${b.id}">❌ Bekor qilish</button>` : ''}
      <button class="btn sm" data-a="delete" data-id="${b.id}">🗑</button>
    </div></section>`).join('') : '<div class="empty">Bu bo‘limda bronlar yo‘q</div>';
}
async function load() {
  try {
    list = await api('/api/admin/bookings'); render();
    const n = list.filter((b) => b.status === 'pending').length;
    if (lastPending !== null && n > lastPending) { toast('🆕 Yangi bron keldi!'); tg?.HapticFeedback?.notificationOccurred('success'); }
    lastPending = n;
  }
  catch (e) { $('#main').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
document.addEventListener('click', async (e) => {
  const f = e.target.closest('[data-f]'); if (f) { filter = f.dataset.f; return render(); }
  const b = e.target.closest('[data-a]'); if (!b) return;
  const id = Number(b.dataset.id), a = b.dataset.a;
  try {
    if (a === 'delete') { if (!confirm('Bronni butunlay o‘chirasizmi?')) return; await api('/api/admin/bookings/' + id, { method: 'DELETE' }); }
    else {
      let note;
      if (a === 'cancelled') { note = prompt('Bekor qilish sababi (mijozga yuboriladi):', ''); if (note === null) return; }
      await api('/api/admin/bookings/' + id, { method: 'PATCH', body: JSON.stringify({ status: a, note }) });
    }
    toast('Bajarildi'); await load();
  } catch (er) { toast(er.message); }
});
let lastPending = null;
const _load = load;
async function boot() {
  let me;
  try { me = await api('/api/me'); } catch (e) { $('#main').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if (!me.admin) return showLogin();
  $('#atabs').hidden = false;
  showView('bookings');
  await load();
  setInterval(() => view === 'bookings' && load(), 20000);
}
function showLogin() {
  $('#stats').hidden = $('#chips').hidden = true; $('#atabs').hidden = true;
  $('#main').innerHTML = `<div class="login card"><div class="lock">🔐</div><h2>Admin kirish</h2><p class="mini">Parol faqat bir marta so‘raladi — keyin eslab qolinadi</p><input id="pw" type="password" placeholder="Parol" autocomplete="current-password" /><button class="btn" id="go" style="width:100%">Kirish</button></div>`;
  const go = async () => {
    try { await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: $('#pw').value }) }); tg?.HapticFeedback?.notificationOccurred('success'); boot(); }
    catch (e) { toast(e.message); tg?.HapticFeedback?.notificationOccurred('error'); }
  };
  $('#go').onclick = go; $('#pw').onkeydown = (e) => e.key === 'Enter' && go();
}
boot();

// ================= Narxlar va xizmatlar muharriri =================
let view = 'bookings', cat = null, dirty = false;
const TYPES = { single: 'Bir variant tanlanadi', multi: 'Bir nechta tanlanadi (masalan xonandalar)', toggle: 'Bor / yo‘q (bitta narx)', qty: 'Soni bilan (donasi)' };
const rid = () => Math.random().toString(36).slice(2, 8);

function showView(v) {
  view = v;
  document.querySelectorAll('#atabs button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  const bk = v === 'bookings';
  $('#stats').hidden = $('#chips').hidden = !bk; $('#savebar').hidden = bk;
  if (bk) { $('#main').style.paddingBottom = ''; load(); } else loadCatalog();
}
async function loadCatalog() {
  $('#main').innerHTML = '<div class="empty">Yuklanmoqda…</div>';
  try { cat = await api('/api/catalog'); dirty = false; renderEditor(); } catch (e) { toast(e.message); }
}
function saveBar() {
  $('#savebar').innerHTML = `<button class="btn sm" data-e="reset" style="flex:none;padding:13px 14px">↺ Asl holat</button><button class="btn" data-e="save">${dirty ? '💾 Saqlash (o‘zgarish bor)' : '💾 Saqlash'}</button>`;
}
function renderEditor() {
  $('#main').style.paddingBottom = '100px';
  $('#main').innerHTML = `<p class="mini" style="margin:4px 2px 12px">Narxlarni o‘zgartiring, xizmat qo‘shing yoki yashiring. “Saqlash” bosilgach mijozlar yangi narxni ko‘radi. Mavjud bronlar narxi o‘zgarmaydi.</p>` + cat.map((c, ci) => {
    let body = '';
    if (c.type === 'single' || c.type === 'multi') {
      body = c.options.map((o, oi) => `<div class="ed-row"><input data-ci="${ci}" data-oi="${oi}" data-f="label" value="${esc(o.label)}" placeholder="Nomi" /><input type="number" inputmode="numeric" min="0" data-ci="${ci}" data-oi="${oi}" data-f="price" value="${o.price}" ${o.negotiable ? 'disabled' : ''} /><div><label><input type="checkbox" data-ci="${ci}" data-oi="${oi}" data-f="from" ${o.from ? 'checked' : ''}/>dan</label><label><input type="checkbox" data-ci="${ci}" data-oi="${oi}" data-f="negotiable" ${o.negotiable ? 'checked' : ''}/>kelishiladi</label></div><button class="ib" data-e="delopt" data-ci="${ci}" data-oi="${oi}">✕</button></div>`).join('') + `<button class="btn sm" style="margin-top:10px;padding:10px 14px;font-size:13.5px" data-e="addopt" data-ci="${ci}">＋ Variant qo‘shish</button>`;
    } else if (c.type === 'toggle') {
      body = `<div class="ed-row" style="grid-template-columns:1fr auto"><div class="mini">Narx ($)</div><div style="display:flex;gap:10px;align-items:center"><input type="number" inputmode="numeric" min="0" style="width:96px" data-ci="${ci}" data-f="price" value="${c.price}" /><label class="ed-opt"><input type="checkbox" data-ci="${ci}" data-f="from" ${c.from ? 'checked' : ''}/>dan</label></div></div>`;
    } else {
      body = `<div class="ed-meta"><div><label>1 dona narxi ($)</label><input type="number" inputmode="numeric" min="0" data-ci="${ci}" data-f="unit" value="${c.unit}" /></div><div><label>Birlik nomi</label><input data-ci="${ci}" data-f="unitLabel" value="${esc(c.unitLabel)}" /></div></div><div class="ed-meta"><div><label>Eng ko‘pi</label><input type="number" min="1" data-ci="${ci}" data-f="max" value="${c.max}" /></div></div>`;
    }
    return `<section class="card ${c.hidden ? 'hid' : ''}"><div class="ed-top"><input class="ic" data-ci="${ci}" data-f="icon" value="${esc(c.icon)}" maxlength="4" /><input data-ci="${ci}" data-f="title" value="${esc(c.title)}" placeholder="Xizmat nomi" /><button class="ib" title="${c.hidden ? 'Ko‘rsatish' : 'Yashirish'}" data-e="hide" data-ci="${ci}">${c.hidden ? '🙈' : '👁'}</button><button class="ib" data-e="delcat" data-ci="${ci}">🗑</button></div>
      ${c.hidden ? '<span class="tagr">mijozlarga ko‘rinmaydi</span>' : ''}
      <div class="ed-meta"><div><label>Bo‘lim</label><select data-ci="${ci}" data-f="group">${GROUPS.map((g) => `<option value="${g.id}" ${g.id === c.group ? 'selected' : ''}>${g.icon} ${g.title}</option>`).join('')}</select></div>
      ${c._new ? `<div><label>Turi</label><select data-ci="${ci}" data-f="type">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${k === c.type ? 'selected' : ''}>${v}</option>`).join('')}</select></div>` : ''}</div>
      ${body}</section>`;
  }).join('') + '<button class="btn" style="width:100%;margin-top:4px" data-e="addcat">＋ Yangi xizmat qo‘shish</button>';
  saveBar();
}
function setType(c, t) {
  c.type = t;
  if ((t === 'single' || t === 'multi') && !c.options) c.options = [{ id: 'o' + rid(), label: 'Variant 1', price: 0 }];
  if (t === 'toggle') { c.price = c.price || 0; }
  if (t === 'qty') { c.unit = c.unit || 0; c.unitLabel = c.unitLabel || 'dona'; c.max = c.max || 10; }
}
function onEdit(el) {
  const c = cat[el.dataset.ci]; if (!c) return;
  const f = el.dataset.f, target = el.dataset.oi !== undefined ? c.options[el.dataset.oi] : c;
  const val = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Number(el.value) : el.value;
  target[f] = val;
  if (f === 'title') c.label = val;
  dirty = true; saveBar();
  if (f === 'type') { setType(c, val); renderEditor(); }
  if (f === 'negotiable') renderEditor();
}
document.addEventListener('input', (e) => { if (view === 'prices' && e.target.dataset.f && e.target.type !== 'checkbox' && e.target.tagName !== 'SELECT') onEdit(e.target); });
document.addEventListener('change', (e) => { if (view === 'prices' && e.target.dataset.f && (e.target.type === 'checkbox' || e.target.tagName === 'SELECT')) onEdit(e.target); });
document.addEventListener('click', async (e) => {
  const v = e.target.closest('[data-v]'); if (v) return showView(v.dataset.v);
  const b = e.target.closest('[data-e]'); if (!b) return;
  const a = b.dataset.e, ci = b.dataset.ci !== undefined ? Number(b.dataset.ci) : null;
  if (a === 'hide') { cat[ci].hidden = !cat[ci].hidden; dirty = true; renderEditor(); }
  else if (a === 'delcat') { if (confirm(`“${cat[ci].title}” xizmatini o‘chirasizmi?`)) { cat.splice(ci, 1); dirty = true; renderEditor(); } }
  else if (a === 'addopt') { cat[ci].options.push({ id: 'o' + rid(), label: 'Yangi variant', price: 0 }); dirty = true; renderEditor(); }
  else if (a === 'delopt') { cat[ci].options.splice(Number(b.dataset.oi), 1); dirty = true; renderEditor(); }
  else if (a === 'addcat') {
    cat.push({ key: 'c' + rid(), group: GROUPS[0].id, title: 'Yangi xizmat', label: 'Yangi xizmat', icon: '⭐', type: 'toggle', price: 0, hidden: false, _new: true });
    dirty = true; renderEditor(); window.scrollTo(0, document.body.scrollHeight);
  } else if (a === 'save') {
    try {
      cat = await api('/api/admin/catalog', { method: 'PUT', body: JSON.stringify({ catalog: cat.map(({ _new, ...x }) => x) }) });
      dirty = false; toast('✅ Saqlandi — mijozlar yangi narxni ko‘radi'); tg?.HapticFeedback?.notificationOccurred('success'); renderEditor();
    } catch (er) { toast(er.message); }
  } else if (a === 'reset') {
    if (!confirm('Barcha narxlar va xizmatlar dastlabki holatga qaytsinmi?')) return;
    try { cat = await api('/api/admin/catalog/reset', { method: 'POST' }); dirty = false; toast('Asl holatga qaytarildi'); renderEditor(); } catch (er) { toast(er.message); }
  }
});
