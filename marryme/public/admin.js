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
  $('#stats').hidden = $('#chips').hidden = false;
  await load();
  setInterval(load, 20000);
}
function showLogin() {
  $('#stats').hidden = $('#chips').hidden = true;
  $('#main').innerHTML = `<div class="login card"><div class="lock">🔐</div><h2>Admin kirish</h2><p class="mini">Parol faqat bir marta so‘raladi — keyin eslab qolinadi</p><input id="pw" type="password" placeholder="Parol" autocomplete="current-password" /><button class="btn" id="go" style="width:100%">Kirish</button></div>`;
  const go = async () => {
    try { await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: $('#pw').value }) }); tg?.HapticFeedback?.notificationOccurred('success'); boot(); }
    catch (e) { toast(e.message); tg?.HapticFeedback?.notificationOccurred('error'); }
  };
  $('#go').onclick = go; $('#pw').onkeydown = (e) => e.key === 'Enter' && go();
}
boot();
