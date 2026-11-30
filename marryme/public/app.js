import { CATALOG as DEFAULT_CAT, GROUPS as ALL_GROUPS, PACKAGES, computePrice as price0, PHONE, PHONE_RAW } from '/catalog.js';

let CATALOG = DEFAULT_CAT; // server (admin tahrirlagan) katalogi bilan almashtiriladi
const computePrice = (s) => price0(s, CATALOG);
const visibleCats = (gid) => CATALOG.filter((c) => c.group === gid && !c.hidden);
let GROUPS = ALL_GROUPS;

const tg = window.Telegram?.WebApp;
tg?.ready(); tg?.expand();
try { tg?.setHeaderColor?.('#0f0a0d'); tg?.setBackgroundColor?.('#0f0a0d'); tg?.setBottomBarColor?.('#150e12'); } catch {}
const initData = tg?.initData || (location.hostname === 'localhost' ? 'dev' : '');
const $ = (s) => document.querySelector(s);
const money = (n) => n.toLocaleString('en-US') + '$';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STATUS = { pending: 'Kutilmoqda', confirmed: 'Tasdiqlandi', cancelled: 'Bekor qilindi', done: 'Yakunlandi' };
const AV = ['#e0517b,#8e2a4a', '#d9a84e,#8a5f17', '#7c5cd6,#41307f', '#2fa0a8,#176066', '#e0713a,#8f3a14', '#5b8de0,#2a4a8a'];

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
const priceTxt = (i) => (i.negotiable ? 'kelishiladi' : (i.from ? 'dan ' : '') + money(i.amount));

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
let chosen = '', calY = 0, calM = 0;
function renderCal() {
  const first = new Date(calY, calM, 1), days = new Date(calY, calM + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7, today = ymd(new Date());
  let cells = '';
  for (let i = 0; i < lead; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const k = `${calY}-${pad(calM + 1)}-${pad(d)}`;
    const cls = k < today ? 'past' : busy.includes(k) ? 'busy' : k === chosen ? 'sel' : '';
    const dis = cls === 'past' || cls === 'busy';
    cells += `<button type="button" class="cd ${cls}" ${dis ? 'disabled' : `data-act="day" data-id="${k}"`}>${d}${cls === 'busy' ? '<small>band</small>' : ''}</button>`;
  }
  const nowM = new Date(); const atMin = calY === nowM.getFullYear() && calM === nowM.getMonth();
  $('#cal').innerHTML = `<div class="cal-h"><button type="button" class="cn" data-act="cprev" ${atMin ? 'disabled' : ''}>‹</button><b>${MONTHS[calM]} ${calY}</b><button type="button" class="cn" data-act="cnext">›</button></div>
  <div class="cal-w">${['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].map((x) => `<span>${x}</span>`).join('')}</div><div class="cal-g">${cells}</div>
  <p class="cal-l"><span class="dot s"></span>Tanlangan <span class="dot b"></span>Band (tasdiqlangan)</p>`;
}

let sel = {}, tab = 'build', group = GROUPS[0].id, busy = [], shownTotal = 0;

const groupCount = (g) => visibleCats(g.id).map((c) => c.key).filter((k) => {
  const v = sel[k]; return Array.isArray(v) ? v.length : !!v;
}).length;

function card(c) {
  let body = '';
  const optPrice = (o) => (o.negotiable ? 'kelishiladi' : o.price === 0 ? 'Bepul' : `${o.from ? 'dan ' : ''}${money(o.price)}`);
  if (c.type === 'single' && c.options.length === 3 && c.options.every((o) => o.price)) {
    body = `<div class="tiers">${c.options.map((o) => `<button class="tier ${sel[c.key] === o.id ? 'on' : ''}" data-act="pick" data-key="${c.key}" data-id="${o.id}"><span class="n">${esc(o.label.split('— ')[1] || o.label)}</span><b>${money(o.price)}</b></button>`).join('')}</div>`;
  } else if (c.type === 'single') {
    body = `<div class="opts">${c.options.map((o) => { const on = sel[c.key] === o.id; return `<button class="opt ${on ? 'on' : ''}" data-act="pick" data-key="${c.key}" data-id="${o.id}"><span class="l"><span class="chk">${on ? '✓' : ''}</span>${esc(o.label)}</span><b>${optPrice(o)}</b></button>`; }).join('')}</div>`;
  } else if (c.type === 'multi') {
    body = `<div class="singers">${c.options.map((o, i) => { const on = (sel[c.key] || []).includes(o.id); return `<button class="sg ${on ? 'on' : ''}" data-act="pick" data-key="${c.key}" data-id="${o.id}"><span class="tick">✓</span><div class="av" style="background:linear-gradient(135deg,${AV[i % AV.length]})">${esc(o.label[0])}</div><b>${esc(o.label)}</b><small>${o.negotiable ? 'narxi kelishiladi' : (o.from ? 'dan ' : '') + money(o.price)}</small></button>`; }).join('')}</div>`;
  } else if (c.type === 'toggle') {
    const on = !!sel[c.key];
    body = `<div class="opts"><button class="opt ${on ? 'on' : ''}" data-act="toggle" data-key="${c.key}"><span class="l"><span class="chk">${on ? '✓' : ''}</span>${on ? 'Qo‘shildi' : 'Qo‘shish'}</span><b>${c.negotiable ? 'kelishiladi' : (c.from ? 'dan ' : '') + money(c.price)}</b></button></div>`;
  } else if (c.type === 'qty') {
    body = `<div class="qty"><div><b style="color:var(--acc2)">${money(c.unit)}</b> <span style="color:var(--mut)">/ 1 ${c.unitLabel}</span></div><div class="st"><button data-act="dec" data-key="${c.key}">−</button><span class="n">${sel[c.key] || 0}</span><button data-act="inc" data-key="${c.key}">+</button></div></div>`;
  }
  return `<section class="card"><h3><span class="ci">${c.icon}</span>${esc(c.title)}</h3>${c.hint ? `<p class="hint">${esc(c.hint)}</p>` : ''}${body}</section>`;
}

function renderBuild(animate = false) {
  const g = GROUPS.find((x) => x.id === group);
  const gi = GROUPS.indexOf(g);
  const pk = PACKAGES.map((p) => { const pr = computePrice(p.sel); return `<button class="pk ${p.hot ? 'hot' : ''}" data-act="pkg" data-id="${p.id}">${p.hot ? '<span class="fl">TOP</span>' : ''}<span class="ic">${p.icon}</span><b>${p.name}</b><span class="tg">${p.tag}</span><div class="pr"><small>dan </small>${money(pr.total)}</div></button>`; }).join('');
  const scrollKeep = $('.gtabs')?.scrollLeft || 0;
  $('#main').innerHTML = `
    <div class="sec-t"><h2>Tayyor to‘plamlar</h2><small>bir bosishda</small></div>
    <div class="pk-row">${pk}</div>
    <div class="sec-t" style="margin-top:20px"><h2>O‘zingiz yig‘ing</h2></div>
    <div class="gtabs" id="gtabs">${GROUPS.map((x) => `<button class="gt ${x.id === group ? 'on' : ''}" data-act="grp" data-id="${x.id}">${x.icon} ${x.title}${groupCount(x) ? `<i>${groupCount(x)}</i>` : ''}</button>`).join('')}</div>
    <div class="${animate ? 'fade' : ''}"><div class="ghead"><h2>${g.icon} ${g.title}</h2><p>${g.sub}</p></div>
    ${visibleCats(g.id).map(card).join('') || '<div class="empty">Bu bo‘limda hozircha xizmat yo‘q</div>'}
    <div class="nextrow">${gi > 0 ? `<button class="btn ghost" data-act="grp" data-id="${GROUPS[gi - 1].id}">← Orqaga</button>` : ''}${gi < GROUPS.length - 1 ? `<button class="btn ghost" data-act="grp" data-id="${GROUPS[gi + 1].id}">${GROUPS[gi + 1].icon} Keyingi →</button>` : ''}</div></div>
    <p class="foot">Savol bormi? <a href="tel:${PHONE_RAW}">${PHONE}</a></p>`;
  $('#gtabs').scrollLeft = scrollKeep;
  renderBar();
}

function countTo(el, to, suffix) {
  const from = shownTotal; shownTotal = to;
  const t0 = performance.now();
  (function step(now) {
    const k = Math.min(1, (now - t0) / 350), v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
    el.textContent = money(v) + suffix;
    if (k < 1) requestAnimationFrame(step);
  })(t0);
}
function renderBar() {
  const bar = $('#bar');
  if (tab !== 'build') { bar.hidden = true; return; }
  const p = computePrice(sel);
  bar.hidden = false;
  bar.innerHTML = `<button class="t" data-act="cart"><small>${p.items.length ? `${p.items.length} ta xizmat · batafsil ▴` : 'Xizmat tanlang'}</small><strong id="tot">${money(shownTotal)}</strong></button><button class="btn" data-act="book" ${p.items.length ? '' : 'disabled'}>Bron qilish</button>`;
  countTo($('#tot'), p.total, p.hasFrom ? ' dan' : '');
}

function receipt(p) {
  return `<div class="sum">${p.items.map((i) => `<div><span>${esc(i.label)}</span><span>${priceTxt(i)}</span></div>`).join('')}<div class="tot"><span>Yakuniy narx</span><span>${money(p.total)}${p.hasFrom ? ' dan' : ''}</span></div></div>
  ${p.hasFrom || p.hasNegotiable ? '<p class="hint">“dan” va “kelishiladi” bandlari bo‘yicha aniq narxni administrator tasdiqlaganda aytadi.</p>' : ''}`;
}
function openCart() {
  const p = computePrice(sel);
  if (!p.items.length) return toast('Hali hech narsa tanlanmadi');
  $('#sheet').hidden = false;
  $('#sheet').innerHTML = `<div class="panel"><div class="grab"></div><h2>Tanlovlaringiz</h2>${receipt(p)}<div class="row2"><button class="btn ghost" data-act="clear">Tozalash</button><button class="btn" data-act="book">Davom etish</button></div></div>`;
}
function openForm() {
  const p = computePrice(sel);
  const now = new Date(); calY = now.getFullYear(); calM = now.getMonth(); chosen = '';
  const u = tg?.initDataUnsafe?.user;
  let saved = {}; try { saved = JSON.parse(localStorage.getItem('mm_contact') || '{}'); } catch {}
  $('#sheet').hidden = false;
  $('#sheet').innerHTML = `<div class="panel"><div class="grab"></div><h2>Bronni rasmiylashtirish</h2>${receipt(p)}
  <label>Sana * <span id="chosen-t" style="color:var(--acc2)"></span></label><div id="cal" class="cal"></div>
  <div class="row2"><div><label>Vaqt</label><input id="f-time" type="time" /></div><div><label>Mehmonlar soni</label><input id="f-guests" type="number" min="0" inputmode="numeric" /></div></div>
  <div class="row2"><div><label>Ismingiz *</label><input id="f-name" value="${esc(saved.name || u?.first_name || '')}" /></div><div><label>Telefon *</label><input id="f-phone" type="tel" placeholder="+998 90 123 45 67" value="${esc(saved.phone || '')}" /></div></div>
  <label>Izoh (ixtiyoriy)</label><textarea id="f-comment" rows="2" placeholder="Istaklaringiz..."></textarea>
  <div class="row2" style="margin-top:16px"><button class="btn ghost" data-act="close">Orqaga</button><button class="btn" data-act="submit">Yuborish</button></div></div>`;
  renderCal();
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const em = ['💖', '✨', '🎉', '💍', '🌹', '🥂'];
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('span'); s.className = 'confetti'; s.textContent = em[i % em.length];
    s.style.left = Math.random() * 100 + 'vw'; s.style.animationDuration = 2.2 + Math.random() * 2 + 's'; s.style.animationDelay = Math.random() * 0.6 + 's';
    document.body.appendChild(s); setTimeout(() => s.remove(), 5200);
  }
}
async function submit(btn) {
  const v = (id) => $(id).value.trim();
  const data = { selection: sel, date: chosen, time: v('#f-time'), name: v('#f-name'), phone: v('#f-phone'), guests: v('#f-guests'), comment: v('#f-comment') };
  if (!data.date) return toast('Sanani tanlang');
  if (busy.includes(data.date)) return toast('Bu sana band, boshqasini tanlang');
  if (data.name.length < 2) return toast('Ismingizni kiriting');
  if (data.phone.replace(/\D/g, '').length < 9) return toast('Telefon raqamni kiriting');
  btn.disabled = true;
  try {
    const b = await api('/api/bookings', { method: 'POST', body: JSON.stringify(data) });
    try { localStorage.setItem('mm_contact', JSON.stringify({ name: data.name, phone: data.phone })); } catch {}
    tg?.HapticFeedback?.notificationOccurred('success');
    sel = {}; shownTotal = 0;
    $('#sheet').innerHTML = `<div class="panel"><div class="grab"></div><div class="done-box"><div class="big">💍</div><h2>Arizangiz qabul qilindi!</h2><p class="mini">Bron #${b.id} · ${esc(b.date)}<br>Administrator tez orada siz bilan bog‘lanadi.</p><button class="btn" style="margin-top:14px" data-act="mybook">Bronlarimni ko‘rish</button></div></div>`;
    confetti();
  } catch (e) { toast(e.message); btn.disabled = false; }
}

async function renderMy() {
  $('#main').innerHTML = '<div class="empty">Yuklanmoqda…</div>';
  try {
    const list = await api('/api/my');
    $('#main').innerHTML = (list.length ? list.map((b) => `<section class="card"><div class="top"><b style="font-family:var(--serif);font-size:18px">Bron #${b.id}</b><span class="badge s-${b.status}">${STATUS[b.status]}</span></div>
      <p class="mini">📅 ${esc(b.date)} ${esc(b.time)} ${b.guests ? '· 👥 ' + b.guests : ''}</p>${receipt(b.price)}
      ${b.adminNote ? `<p class="mini">📝 ${esc(b.adminNote)}</p>` : ''}
      ${b.status === 'pending' ? `<button class="btn ghost" data-act="cancel" data-id="${b.id}">Bekor qilish</button>` : ''}</section>`).join('')
      : '<div class="empty">Hozircha bronlar yo‘q.<br>“Tanlash” bo‘limidan boshlang 💍</div>') + `<p class="foot"><a href="tel:${PHONE_RAW}">${PHONE}</a></p>`;
  } catch (e) { $('#main').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}

function setTab(t) {
  tab = t;
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  window.scrollTo(0, 0);
  if (t === 'build') renderBuild(true); else { renderBar(); renderMy(); }
}

document.addEventListener('click', async (e) => {
  const tabBtn = e.target.closest('[data-tab]');
  if (tabBtn) return setTab(tabBtn.dataset.tab);
  if (e.target.classList?.contains('sheet')) { $('#sheet').hidden = true; return; }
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
  } else if (act === 'grp') {
    group = id; renderBuild(true);
    document.getElementById('gtabs')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  } else if (act === 'pkg') {
    sel = JSON.parse(JSON.stringify(PACKAGES.find((p) => p.id === id).sel)); renderBuild();
    toast('To‘plam tanlandi — xohlasangiz o‘zgartiring ✨');
    tg?.HapticFeedback?.notificationOccurred('success');
  } else if (act === 'cart') openCart();
  else if (act === 'clear') { sel = {}; $('#sheet').hidden = true; renderBuild(); }
  else if (act === 'book') { try { busy = await api('/api/busy'); } catch {} openForm(); }
  else if (act === 'day') { chosen = id; renderCal(); $('#chosen-t').textContent = '— ' + id.split('-').reverse().join('.'); }
  else if (act === 'cprev' || act === 'cnext') { calM += act === 'cnext' ? 1 : -1; if (calM > 11) { calM = 0; calY++; } if (calM < 0) { calM = 11; calY--; } renderCal(); }
  else if (act === 'close') $('#sheet').hidden = true;
  else if (act === 'mybook') { $('#sheet').hidden = true; setTab('my'); }
  else if (act === 'submit') submit(el);
  else if (act === 'cancel') {
    if (!confirm('Bronni bekor qilasizmi?')) return;
    try { await api(`/api/my/${id}/cancel`, { method: 'POST' }); toast('Bekor qilindi'); renderMy(); } catch (er) { toast(er.message); }
  }
});

fetch('/api/catalog').then((r) => r.json()).then((c) => { if (Array.isArray(c)) CATALOG = c; }).catch(() => {}).finally(() => {
  GROUPS = ALL_GROUPS.filter((g) => visibleCats(g.id).length); group = GROUPS[0]?.id; setTab('build');
});
