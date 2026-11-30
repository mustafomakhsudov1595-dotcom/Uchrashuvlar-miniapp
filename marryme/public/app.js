import { CATALOG as DEFAULT_CAT, GROUPS as ALL_GROUPS, PACKAGES, computePrice as price0, PHONE, PHONE_RAW } from '/catalog.js';

let CATALOG = DEFAULT_CAT;
const computePrice = (s) => price0(s, CATALOG);
const visibleCats = (gid) => CATALOG.filter((c) => c.group === gid && !c.hidden);
let GROUPS = ALL_GROUPS;
const GC = { place: '#e0517b', media: '#d9a84e', music: '#8b6ce0', fx: '#e0713a' };

const tg = window.Telegram?.WebApp;
tg?.ready(); tg?.expand();
try { tg?.setHeaderColor?.('#0b070a'); tg?.setBackgroundColor?.('#0b070a'); tg?.setBottomBarColor?.('#0b070a'); tg?.disableVerticalSwipes?.(); } catch {}
const initData = tg?.initData || (location.hostname === 'localhost' ? 'dev' : '');
const $ = (s) => document.querySelector(s);
const money = (n) => n.toLocaleString('en-US') + '$';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STATUS = { pending: 'Kutilmoqda', confirmed: 'Tasdiqlandi', cancelled: 'Bekor qilindi', done: 'Yakunlandi' };
const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const MON_L = MONTHS.map((m) => m.toLowerCase());
const WD = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
const AV = ['#e0517b,#7d2342', '#e2b65a,#8a5f17', '#8b6ce0,#3f2f84', '#2fa8b0,#145c63', '#e0713a,#8a3412', '#5b8de0,#26478a'];
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtDate = (s) => { const [y, m, d] = s.split('-').map(Number); return `${d} ${MON_L[m - 1]}, ${WD[new Date(y, m - 1, d).getDay()]}`; };
const priceTxt = (i) => (i.negotiable ? 'kelishiladi' : (i.from ? 'dan ' : '') + money(i.amount));
const hap = (k = 'light') => tg?.HapticFeedback?.impactOccurred(k);
const hapN = (k = 'success') => tg?.HapticFeedback?.notificationOccurred(k);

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

let sel = {}, tab = 'build', group = GROUPS[0].id, busy = [], shownTotal = 0, activePkg = '';
let form = { step: 1, date: '', time: '', guests: 50, name: '', phone: '', comment: '' };
let calY = 0, calM = 0;

/* ---------- sheet + Telegram BackButton ---------- */
function openSheet(html) {
  const s = $('#sheet'); s.hidden = false; s.innerHTML = html;
  try { tg?.BackButton?.show(); tg?.BackButton?.onClick(closeSheet); } catch {}
}
function closeSheet() {
  $('#sheet').hidden = true;
  try { tg?.BackButton?.hide(); tg?.BackButton?.offClick(closeSheet); } catch {}
}

/* ---------- hero fx ---------- */
(function hero() {
  const fx = $('#fx');
  for (let i = 0; i < 18; i++) {
    const p = document.createElement('i'), s = 3 + Math.random() * 7;
    p.style.cssText = `left:${Math.random() * 100}%;width:${s}px;height:${s}px;--dx:${(Math.random() - .5) * 60}px;animation-duration:${7 + Math.random() * 9}s;animation-delay:${-Math.random() * 12}s`;
    fx.appendChild(p);
  }
  const items = ['📷 Foto', '🎬 Video', '🚁 Dron', '🎻 Skripka', '🎆 Salyut', '✨ Svet shou', '🎤 Estrada', '🌹 Bezak', '🔊 Ovoz'];
  $('#tk').innerHTML = [...items, ...items].map((t) => { const [e, ...r] = t.split(' '); return `<span><b>${e}</b>${r.join(' ')}</span>`; }).join('');
})();

/* ---------- builder ---------- */
const cnt = (g) => visibleCats(g.id).filter((c) => { const v = sel[c.key]; return Array.isArray(v) ? v.length : !!v; }).length;

function card(c, i) {
  const optPrice = (o) => (o.negotiable ? 'kelishiladi' : o.price === 0 ? 'Bepul' : `${o.from ? 'dan ' : ''}${money(o.price)}`);
  let body = '';
  if (c.type === 'single' && c.options.length === 3 && c.options.every((o) => o.price && !o.negotiable)) {
    body = `<div class="tiers">${c.options.map((o, k) => `<button class="tier ${k === 1 ? 'mid' : ''} ${sel[c.key] === o.id ? 'on' : ''}" data-act="pick" data-key="${c.key}" data-id="${o.id}"><span class="ck">✓</span><span class="n">${esc(o.label.split('— ')[1] || o.label)}</span><b>${money(o.price)}</b></button>`).join('')}</div>`;
  } else if (c.type === 'single') {
    body = `<div class="opts">${c.options.map((o) => { const on = sel[c.key] === o.id; return `<button class="opt ${on ? 'on' : ''}" data-act="pick" data-key="${c.key}" data-id="${o.id}"><span class="l"><span class="rd">${on ? '✓' : ''}</span>${esc(o.label)}</span><b>${optPrice(o)}</b></button>`; }).join('')}</div>`;
  } else if (c.type === 'multi') {
    body = `<div class="singers">${c.options.map((o, k) => { const on = (sel[c.key] || []).includes(o.id); const [a1, a2] = AV[k % AV.length].split(','); return `<button class="sg ${on ? 'on' : ''}" data-act="pick" data-key="${c.key}" data-id="${o.id}"><span class="tk2">✓</span><div class="av" style="--a1:${a1};--a2:${a2}">${esc(o.label[0])}</div><b>${esc(o.label)}</b><small>${o.negotiable ? 'narxi kelishiladi' : (o.from ? 'dan ' : '') + money(o.price)}</small></button>`; }).join('')}</div>`;
  } else if (c.type === 'toggle') {
    const on = !!sel[c.key];
    body = `<div class="opts"><button class="opt ${on ? 'on' : ''}" data-act="toggle" data-key="${c.key}"><span class="l"><b style="font:700 18px var(--serif)">${c.negotiable ? 'kelishiladi' : (c.from ? 'dan ' : '') + money(c.price)}</b></span><span class="sw"></span></button></div>`;
  } else if (c.type === 'qty') {
    body = `<div class="qty"><div class="pr"><b>${money(c.unit)}</b><small>1 ${esc(c.unitLabel)} uchun</small></div><div class="st2"><button data-act="dec" data-key="${c.key}" aria-label="kamaytirish">−</button><span class="n">${sel[c.key] || 0}</span><button data-act="inc" data-key="${c.key}" aria-label="ko‘paytirish">+</button></div></div>`;
  }
  return `<section class="sv ${i !== undefined ? 'rv' : ''}" style="--i:${i || 0}"><div class="sv-h"><span class="sv-i">${esc(c.icon)}</span><div><h3>${esc(c.title)}</h3>${c.hint ? `<small>${esc(c.hint)}</small>` : ''}</div></div>${body}</section>`;
}
function pkgCard(p) {
  const pr = computePrice(p.sel);
  const icons = Object.keys(p.sel).map((k) => CATALOG.find((c) => c.key === k)?.icon).filter(Boolean);
  return `<button class="pk t-${p.id} ${activePkg === p.id ? 'act' : ''}" data-act="pkg" data-id="${p.id}">${p.hot ? '<span class="flag">TOP</span>' : ''}<span class="ic">${p.icon}</span><span class="nm">${p.name}</span><span class="tg">${p.tag}</span>
    <div class="inc">${icons.map((e) => `<span>${esc(e)}</span>`).join('')}</div><div class="pr"><small>dan</small><b>${money(pr.total)}</b></div><div class="pick"><span>${activePkg === p.id ? '✓ Tanlandi' : 'Tanlash'}</span><span>→</span></div></button>`;
}
function renderBuild(animate = false) {
  const gi = GROUPS.findIndex((x) => x.id === group), g = GROUPS[gi];
  if (!g) { $('#main').innerHTML = '<div class="empty"><div class="e">🛠</div>Xizmatlar tez orada qo‘shiladi</div>'; renderDock(); return; }
  const prog = GROUPS.length > 1 ? (gi / (GROUPS.length - 1)) * 75 : 0;
  const y = window.scrollY;
  $('#main').innerHTML = `
    <div id="pkgs"><div class="st"><h2>Tayyor to‘plamlar</h2><small>bir bosishda</small></div><div class="pk-row">${PACKAGES.map(pkgCard).join('')}</div></div>
    <div class="st" style="margin-bottom:0"><h2>O‘zingiz yig‘ing</h2></div>
    <div class="stepper" id="stepper"><div class="stepper-in"><span class="fill" style="width:${prog}%"></span>${GROUPS.map((x) => `<button class="sp ${x.id === group ? 'on' : ''} ${cnt(x) ? 'has' : ''}" data-act="grp" data-id="${x.id}"><span class="c">${x.icon}${cnt(x) ? `<span class="n">${cnt(x)}</span>` : ''}</span><span class="t">${x.title}</span></button>`).join('')}</div></div>
    <div style="--gc:${GC[g.id] || '#e0517b'}"><div class="ghead ${animate ? 'rv' : ''}"><h2>${g.title}</h2><p>${g.sub}</p></div>
    ${visibleCats(g.id).map((c, i) => card(c, animate ? i + 1 : undefined)).join('')}
    <div class="nav2">${gi > 0 ? `<button class="btn-line" data-act="grp" data-id="${GROUPS[gi - 1].id}">← Orqaga</button>` : ''}${gi < GROUPS.length - 1 ? `<button class="btn-line ${gi === 0 ? 'only' : ''}" data-act="grp" data-id="${GROUPS[gi + 1].id}">Keyingi: ${GROUPS[gi + 1].title} →</button>` : ''}</div></div>
    <p class="foot">Savol bormi? <a href="tel:${PHONE_RAW}">${PHONE}</a></p>`;
  if (!animate) window.scrollTo(0, y);
  renderDock();
}

function countTo(el, to, suffix) {
  const from = shownTotal; shownTotal = to; const t0 = performance.now();
  (function step(now) {
    const k = Math.min(1, (now - t0) / 380), v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
    el.textContent = money(v) + suffix; if (k < 1) requestAnimationFrame(step);
  })(t0);
}
function renderDock() {
  const d = $('#dock');
  if (tab !== 'build') { d.hidden = true; return; }
  const p = computePrice(sel); d.hidden = false;
  d.innerHTML = `<button class="t" data-act="cart"><small>${p.items.length ? `${p.items.length} ta xizmat · ro‘yxat ▴` : 'Xizmat tanlang'}</small><strong id="tot">${money(shownTotal)}</strong></button><button class="go" data-act="book" ${p.items.length ? '' : 'disabled'}>Bron qilish</button>`;
  countTo($('#tot'), p.total, p.hasFrom ? ' dan' : '');
}
const receipt = (p) => `<div class="sum">${p.items.map((i) => `<div><span>${esc(i.label)}</span><span>${priceTxt(i)}</span></div>`).join('')}<div class="tot"><span>Yakuniy narx</span><span>${money(p.total)}${p.hasFrom ? ' dan' : ''}</span></div></div>${p.hasFrom || p.hasNegotiable ? '<p class="hint">“dan” va “kelishiladi” bandlari bo‘yicha aniq narxni administrator tasdiqlaganda aytadi.</p>' : ''}`;
function openCart() {
  const p = computePrice(sel);
  if (!p.items.length) return toast('Hali hech narsa tanlanmadi');
  openSheet(`<div class="panel"><div class="grab"></div><h2>Tanlovlaringiz</h2><p class="sub">Hammasi to‘g‘rimi?</p>${receipt(p)}<div class="foot-b"><button class="btn-line" data-act="clear">Tozalash</button><button class="btn-gold" data-act="book">Davom etish →</button></div></div>`);
}

/* ---------- booking form (2 steps) ---------- */
function fmtPhone(v) {
  let d = v.replace(/\D/g, ''); if (d.startsWith('998')) d = d.slice(3); d = d.slice(0, 9);
  const p = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return '+998' + (p.length ? ' ' + p.join(' ') : '');
}
function renderCal() {
  const first = new Date(calY, calM, 1), days = new Date(calY, calM + 1, 0).getDate(), lead = (first.getDay() + 6) % 7, today = ymd(new Date());
  let cells = '<span></span>'.repeat(lead);
  for (let d = 1; d <= days; d++) {
    const k = `${calY}-${pad(calM + 1)}-${pad(d)}`;
    const cls = k < today ? 'past' : busy.includes(k) ? 'busy' : k === form.date ? 'sel' : k === today ? 'today' : '';
    const dis = cls === 'past' || cls === 'busy';
    cells += `<button type="button" class="cd ${cls}" ${dis ? 'disabled' : `data-act="day" data-id="${k}"`}>${d}${cls === 'busy' ? '<small>band</small>' : ''}</button>`;
  }
  const n = new Date(), atMin = calY === n.getFullYear() && calM === n.getMonth();
  $('#cal').innerHTML = `<div class="cal-h"><button type="button" class="cn" data-act="cprev" ${atMin ? 'disabled' : ''}>‹</button><b>${MONTHS[calM]} ${calY}</b><button type="button" class="cn" data-act="cnext">›</button></div>
  <div class="cal-w">${['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].map((x) => `<span>${x}</span>`).join('')}</div><div class="cal-g">${cells}</div>
  <div class="cal-l"><span><i class="dot s"></i>Tanlangan</span><span><i class="dot b"></i>Band</span></div>`;
  const ch = $('#chosen'); if (ch) ch.textContent = form.date ? '📅 ' + fmtDate(form.date) : '';
}
function renderForm() {
  const p = computePrice(sel), u = tg?.initDataUnsafe?.user;
  if (!form.name) form.name = u?.first_name || '';
  const times = ['10:00', '12:00', '14:00', '16:00', '18:00', '20:00'];
  const s1 = `<h2>Qachon bo‘ladi?</h2><p class="sub">Sanani tanlang — band kunlar qizil rangda</p>
    <div id="cal" class="cal"></div><div class="chosen" id="chosen"></div>
    <label>Vaqt</label><div class="chips">${times.map((t) => `<button type="button" class="chip ${form.time === t ? 'on' : ''}" data-act="time" data-id="${t}">${t}</button>`).join('')}</div>
    <label>Mehmonlar soni</label><div class="gs"><button type="button" data-act="gminus">−</button><input id="f-guests" data-fld="guests" type="number" min="0" inputmode="numeric" value="${form.guests}" /><button type="button" data-act="gplus">+</button></div>
    <div class="foot-b"><button class="btn-line" data-act="close">Orqaga</button><button class="btn-gold" data-act="next">Davom etish →</button></div>`;
  const s2 = `<h2>Aloqa ma’lumotlari</h2><p class="sub">${form.date ? '📅 ' + fmtDate(form.date) : ''}${form.time ? ' · ⏰ ' + form.time : ''} · Jami <b style="color:var(--g1)">${money(p.total)}${p.hasFrom ? ' dan' : ''}</b></p>
    <label>Ismingiz *</label><input id="f-name" data-fld="name" autocomplete="name" value="${esc(form.name)}" placeholder="Ism familiya" />
    <label>Telefon raqam *</label><input id="f-phone" data-fld="phone" type="tel" inputmode="tel" autocomplete="tel" value="${esc(form.phone || '+998 ')}" />
    <label>Izoh (ixtiyoriy)</label><textarea id="f-comment" data-fld="comment" rows="3" placeholder="Istaklaringiz, lokatsiya, qo‘shimcha ma’lumot…">${esc(form.comment)}</textarea>
    <div class="foot-b"><button class="btn-line" data-act="back">← Orqaga</button><button class="btn-gold" data-act="submit">💍 Bronni yuborish</button></div>`;
  openSheet(`<div class="panel"><div class="grab"></div><div class="dots"><i class="on"></i><i class="${form.step === 2 ? 'on' : ''}"></i></div>${form.step === 1 ? s1 : s2}</div>`);
  if (form.step === 1) renderCal();
}
function openForm() { const n = new Date(); calY = n.getFullYear(); calM = n.getMonth(); form.step = 1; renderForm(); }
function confetti() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const em = ['💖', '✨', '🎉', '💍', '🌹', '🥂', '🤍'];
  for (let i = 0; i < 30; i++) {
    const s = document.createElement('span'); s.className = 'confetti'; s.textContent = em[i % em.length];
    s.style.left = Math.random() * 100 + 'vw'; s.style.animationDuration = 2.4 + Math.random() * 2 + 's'; s.style.animationDelay = Math.random() * .7 + 's';
    document.body.appendChild(s); setTimeout(() => s.remove(), 5600);
  }
}
async function submit(btn) {
  const name = form.name.trim(), phone = form.phone.trim();
  if (name.length < 2) return toast('Ismingizni kiriting');
  if (phone.replace(/\D/g, '').length < 12) return toast('Telefon raqamni to‘liq kiriting');
  btn.disabled = true;
  try {
    const b = await api('/api/bookings', { method: 'POST', body: JSON.stringify({ selection: sel, date: form.date, time: form.time, name, phone, guests: form.guests, comment: form.comment }) });
    try { localStorage.setItem('mm_contact', JSON.stringify({ name, phone })); } catch {}
    hapN(); sel = {}; shownTotal = 0; activePkg = '';
    $('#sheet').innerHTML = `<div class="panel"><div class="grab"></div><div class="ok-box"><svg class="ring" viewBox="0 0 100 100"><defs><linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8e3a8"/><stop offset="1" stop-color="#b4832c"/></linearGradient></defs><circle cx="50" cy="50" r="46"/><path d="M30 52l14 14 27-30"/></svg>
      <h2>Arizangiz qabul qilindi!</h2><p class="sub">Bron #${b.id} · ${fmtDate(b.date)}<br>Administrator tez orada siz bilan bog‘lanadi.</p><button class="btn-gold" style="width:100%" data-act="mybook">Bronlarimni ko‘rish</button></div></div>`;
    confetti();
  } catch (e) { toast(e.message); btn.disabled = false; }
}

/* ---------- my bookings ---------- */
async function renderMy() {
  $('#main').innerHTML = '<div class="empty"><div class="e">⏳</div>Yuklanmoqda…</div>';
  try {
    const list = await api('/api/my');
    $('#main').innerHTML = (list.length ? list.map((b) => {
      const s = b.status, st2 = s === 'cancelled' ? 'bad' : s === 'pending' ? 'cur' : 'ok', st3 = s === 'done' ? 'ok' : s === 'confirmed' ? 'cur' : '';
      return `<section class="bk"><div class="bk-t"><div><b>${fmtDate(b.date)}</b><span>Bron #${b.id}${b.time ? ' · ⏰ ' + esc(b.time) : ''}${b.guests ? ' · 👥 ' + b.guests : ''}</span></div></div>
      <div class="tl"><div class="ok"><i>✓</i>Yuborildi</div><div class="${st2}"><i>${s === 'cancelled' ? '✕' : s === 'pending' ? '' : '✓'}</i>${s === 'cancelled' ? 'Bekor qilindi' : 'Tasdiqlandi'}</div><div class="${st3}"><i>${s === 'done' ? '✓' : ''}</i>O‘tkazildi</div></div>
      ${receipt(b.price)}${b.adminNote ? `<div class="note">📝 ${esc(b.adminNote)}</div>` : ''}${s === 'pending' ? `<button class="btn-line" style="width:100%;margin-top:12px" data-act="cancel" data-id="${b.id}">Bronni bekor qilish</button>` : ''}</section>`;
    }).join('') : '<div class="empty"><div class="e">💍</div>Hozircha bronlar yo‘q.<br>“Tanlash” bo‘limidan boshlang</div>') + `<p class="foot">Aloqa: <a href="tel:${PHONE_RAW}">${PHONE}</a></p>`;
  } catch (e) { $('#main').innerHTML = `<div class="empty"><div class="e">⚠️</div>${esc(e.message)}</div>`; }
}

function setTab(t, scroll = true) {
  tab = t; $('#seg').dataset.t = t;
  document.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  if (scroll) window.scrollTo({ top: document.querySelector('.topbar').offsetTop - 4 });
  if (t === 'build') renderBuild(true); else { renderDock(); renderMy(); }
}

document.addEventListener('input', (e) => {
  const f = e.target.dataset?.fld; if (!f) return;
  if (f === 'phone') { e.target.value = form.phone = fmtPhone(e.target.value); return; }
  form[f] = f === 'guests' ? Math.max(0, Number(e.target.value) || 0) : e.target.value;
});
document.addEventListener('click', async (e) => {
  if (e.target.id === 'sheet') return closeSheet();
  const go = e.target.closest('[data-go]');
  if (go) { if (tab !== 'build') setTab('build', false); document.getElementById('pkgs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const tb = e.target.closest('[data-tab]'); if (tb) return setTab(tb.dataset.tab);
  const el = e.target.closest('[data-act]'); if (!el) return;
  const { act, key, id } = el.dataset; hap();
  const cat = () => CATALOG.find((x) => x.key === key);
  if (act === 'pick') {
    const c = cat();
    if (c.type === 'single') sel[key] = sel[key] === id ? undefined : id;
    else { const a = new Set(sel[key] || []); a.has(id) ? a.delete(id) : a.add(id); sel[key] = [...a]; }
    activePkg = ''; renderBuild();
  } else if (act === 'toggle') { sel[key] = !sel[key]; activePkg = ''; renderBuild(); }
  else if (act === 'inc' || act === 'dec') { const c = cat(); sel[key] = Math.min(c.max, Math.max(0, (sel[key] || 0) + (act === 'inc' ? 1 : -1))); activePkg = ''; renderBuild(); }
  else if (act === 'grp') { group = id; renderBuild(true); document.getElementById('stepper')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  else if (act === 'pkg') { sel = JSON.parse(JSON.stringify(PACKAGES.find((p) => p.id === id).sel)); activePkg = id; renderBuild(); toast('To‘plam tanlandi — xohlasangiz o‘zgartiring ✨'); hapN(); }
  else if (act === 'cart') openCart();
  else if (act === 'clear') { sel = {}; activePkg = ''; closeSheet(); renderBuild(); }
  else if (act === 'book') { try { busy = await api('/api/busy'); } catch {} openForm(); }
  else if (act === 'close') closeSheet();
  else if (act === 'mybook') { closeSheet(); setTab('my'); }
  else if (act === 'day') { form.date = id; renderCal(); }
  else if (act === 'time') { form.time = form.time === id ? '' : id; el.parentElement.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.dataset.id === form.time)); }
  else if (act === 'gminus' || act === 'gplus') { form.guests = Math.max(0, (Number(form.guests) || 0) + (act === 'gplus' ? 10 : -10)); $('#f-guests').value = form.guests; }
  else if (act === 'cprev' || act === 'cnext') { calM += act === 'cnext' ? 1 : -1; if (calM > 11) { calM = 0; calY++; } if (calM < 0) { calM = 11; calY--; } renderCal(); }
  else if (act === 'next') { if (!form.date) return toast('Avval sanani tanlang'); form.step = 2; renderForm(); }
  else if (act === 'back') { form.step = 1; renderForm(); }
  else if (act === 'submit') submit(el);
  else if (act === 'cancel') {
    if (!confirm('Bronni bekor qilasizmi?')) return;
    try { await api(`/api/my/${id}/cancel`, { method: 'POST' }); toast('Bekor qilindi'); renderMy(); } catch (er) { toast(er.message); }
  }
});

try { const sv = JSON.parse(localStorage.getItem('mm_contact') || '{}'); form.name = sv.name || ''; form.phone = sv.phone || ''; } catch {}
fetch('/api/catalog').then((r) => r.json()).then((c) => { if (Array.isArray(c)) CATALOG = c; }).catch(() => {}).finally(() => {
  GROUPS = ALL_GROUPS.filter((g) => visibleCats(g.id).length); group = GROUPS[0]?.id; setTab('build', false);
});
