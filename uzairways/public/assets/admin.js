/* Uzbekistan Airways — admin panel (kutubxonasiz SPA) */
(() => {
  'use strict';
  const app = document.getElementById('app');
  const mode = app.dataset.mode;

  /* ---------- yordamchilar ---------- */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  class Raw { constructor(s) { this.s = s; } }
  const raw = (s) => new Raw(s);
  const val = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(val).join('') : v === false || v == null ? '' : esc(v));
  const h = (strs, ...vals) => new Raw(strs.reduce((o, s, i) => o + s + (i < vals.length ? val(vals[i]) : ''), ''));
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const mount = (el, r) => { el.innerHTML = r instanceof Raw ? r.s : String(r); };

  async function api(path, { method = 'GET', body, form } = {}) {
    const headers = { 'x-requested-with': 'uza' };
    let payload;
    if (form) payload = form;
    else if (body !== undefined) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch('/admin/api/' + path, { method, headers, body: payload, credentials: 'same-origin' });
    let data = {};
    try { data = await res.json(); } catch {}
    if (res.status === 401 && path !== 'login') { location.href = '/login'; throw new Error('401'); }
    if (!res.ok) { const e = new Error(data.message || 'Xatolik'); e.status = res.status; throw e; }
    return data;
  }

  function toast(msg, type = 'ok') {
    let box = $('#toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast toast--' + type;
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.classList.add('out'), 3200);
    setTimeout(() => t.remove(), 3700);
  }

  function confirmBox(message, okLabel = 'O‘chirish') {
    return new Promise((resolve) => {
      const d = document.createElement('dialog');
      d.className = 'dlg';
      d.innerHTML = `<form method="dialog"><p>${esc(message)}</p><div class="dlg__act"><button class="btn" value="no">Bekor qilish</button><button class="btn btn--danger" value="yes">${esc(okLabel)}</button></div></form>`;
      document.body.appendChild(d);
      d.addEventListener('close', () => { resolve(d.returnValue === 'yes'); d.remove(); });
      d.showModal();
    });
  }

  function askText(title, placeholder) {
    return new Promise((resolve) => {
      const d = document.createElement('dialog'); d.className = 'dlg';
      d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><textarea name="t" rows="3" placeholder="${esc(placeholder)}" required></textarea><div class="dlg__act"><button class="btn" value="no" formnovalidate>Bekor qilish</button><button class="btn btn--primary" value="yes">Yaratish</button></div></form>`;
      document.body.appendChild(d);
      d.addEventListener('close', () => { resolve(d.returnValue === 'yes' ? $('textarea', d).value.trim() : null); d.remove(); });
      d.showModal();
    });
  }

  function bulkTickets() {
    const def = META.resources.tickets;
    const fields = def.fields.filter((f) => !['depart_date', 'image', 'note'].includes(f.n));
    const today = new Date().toISOString().slice(0, 10);
    return new Promise((resolve) => {
      const d = document.createElement('dialog'); d.className = 'dlg dlg--wide';
      mount(d, h`<form method="dialog" class="form" id="bulkForm"><h2>⚡ Ommaviy aviachipta qo‘shish</h2>
        <p class="muted">Sana oralig‘i va hafta kunlarini tanlang — har bir kun uchun alohida chipta yaratiladi.</p>
        <div class="grid2"><div class="fld"><label class="fld__l">Boshlanish sanasi <i class="req">*</i></label><input type="date" name="date_from" value="${today}" min="${today}"></div>
        <div class="fld"><label class="fld__l">Tugash sanasi <i class="req">*</i></label><input type="date" name="date_to" value="${today}" min="${today}"></div></div>
        ${renderField({ n: 'days', l: 'Hafta kunlari (hammasi — bo‘sh qoldiring)', t: 'days' }, null, {})}
        <div class="grid2">${fields.map((f) => renderField(f, f.n === 'currency' ? { currency: 'RUB' } : f.n === 'cabin' ? { cabin: 'economy' } : f.n === 'airline' ? { airline: 'HY' } : f.n === 'airline_name' ? { airline_name: 'Uzbekistan Airways' } : f.n === 'direct' ? { direct: '1' } : null, {}))}</div>
        <p class="err" hidden></p>
        <div class="dlg__act"><button class="btn" value="no" formnovalidate>Bekor qilish</button><button class="btn btn--primary" value="yes">Qo‘shish</button></div></form>`);
      document.body.appendChild(d);
      const form = $('form', d);
      form.addEventListener('submit', async (e) => {
        if (e.submitter?.value !== 'yes') return;
        e.preventDefault();
        try { await busy(e.submitter, () => api('tickets/bulk', { method: 'POST', body: collect(form) })); d.close('yes'); } catch (er) { const p = $('.err', d); p.textContent = er.message; p.hidden = false; }
      });
      d.addEventListener('close', () => { resolve(d.returnValue === 'yes'); d.remove(); });
      d.showModal();
    });
  }

  const L = (r, f) => r[f + '_ru'] || r[f + '_uz'] || r[f + '_en'] || '';
  const fmtDT = (s) => (s ? String(s).slice(0, 16).replace('T', ' ') : '');
  const go = (hash) => { location.hash = hash; };
  const busy = async (btn, fn) => {
    const label = btn.innerHTML; btn.disabled = true; btn.textContent = '…';
    try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = label; }
  };

  /* ---------- kirish / sozlash ---------- */
  if (mode === 'login' || mode === 'setup') return authScreen();

  function authScreen() {
    const setup = mode === 'setup';
    mount(app, h`<div class="auth"><form class="auth__card" id="authForm" novalidate>
      <div class="auth__logo">✈</div>
      <h1>${setup ? 'Birinchi administrator' : 'Kirish'}</h1>
      <p class="muted">${setup ? 'Sayt boshqaruvi uchun administrator yarating. Bu sahifa faqat bir marta ishlaydi.' : 'Uzbekistan Airways boshqaruv paneli'}</p>
      ${setup ? h`<label class="fld"><span>Ism</span><input name="name" autocomplete="name" required></label>` : ''}
      <label class="fld"><span>Email</span><input name="email" type="email" autocomplete="username" required></label>
      <label class="fld"><span>Parol${setup ? ' (kamida 8 belgi)' : ''}</span><input name="password" type="password" autocomplete="${setup ? 'new-password' : 'current-password'}" required></label>
      ${setup ? h`<label class="fld"><span>Sozlash kodi (agar berilgan bo‘lsa)</span><input name="token" autocomplete="off"></label>` : ''}
      <p class="err" id="authErr" hidden></p>
      <button class="btn btn--primary btn--block" type="submit">${setup ? 'Yaratish va kirish' : 'Kirish'}</button>
    </form></div>`);
    $('#authForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      const btn = $('button[type=submit]', f);
      const body = Object.fromEntries(new FormData(f).entries());
      try {
        await busy(btn, () => api(setup ? 'setup' : 'login', { method: 'POST', body }));
        location.href = '/admin';
      } catch (err) {
        const el = $('#authErr'); el.textContent = err.message; el.hidden = false;
      }
    });
  }

  /* ---------- asosiy holat ---------- */
  let META = null;
  let ME = null;
  let counts = {};

  const MENU = [
    ['Asosiy', [['/', 'Boshqaruv paneli'], ['/leads', 'Arizalar', 'leads'], ['/r/price_alerts', 'Narx kuzatuvlari']]],
    ['Bosh sahifa', [['/r/sliders', 'Slayder'], ['/r/features', 'Afzalliklar'], ['/r/stats', 'Raqamlar'], ['/r/partners', 'Hamkorlar'], ['/r/faqs', 'Savol-javob']]],
    ['Aviachiptalar', [['/r/tickets', 'Aviachiptalar (sotuv)'], ['/r/directions', 'Yo‘nalishlar'], ['/r/direction_categories', 'Shaharlar'], ['/r/offers', 'Maxsus takliflar'], ['/r/flights', 'Reyslar jadvali']]],
    ['Kontent', [['/r/reviews', 'Mijoz sharhlari'], ['/r/news', 'Yangiliklar'], ['/s/abouts', 'Biz haqimizda'], ['/s/rules', 'Qoidalar'], ['/pages', 'Sahifalar']]],
    ['Tizim', [['/s/settings', 'Sozlamalar'], ['/users', 'Administratorlar'], ['/backup', 'Zaxira nusxa']]],
  ];

  function shell() {
    mount(app, h`<div class="shell" id="shell">
      <aside class="side" id="side">
        <div class="side__brand"><span>✈</span> Uzbekistan Airways</div>
        <nav>${MENU.map(([group, items]) => h`<div class="side__grp">${group}</div>${items.map(([p, label, badge]) => h`<a href="#${p}" data-path="${p}">${label}${badge === 'leads' ? h`<b class="badge" id="leadBadge" hidden></b>` : ''}</a>`)}`)}</nav>
        <div class="side__foot"><a href="/" target="_blank" rel="noopener">Saytni ochish ↗</a></div>
      </aside>
      <div class="side__veil" id="veil"></div>
      <div class="main">
        <header class="top">
          <button class="top__burger" id="burger" aria-label="Menyu">☰</button>
          <div class="top__title" id="topTitle"></div>
          <div class="top__user"><a href="#/profile">${ME.name}</a><button class="btn btn--sm" id="logout">Chiqish</button></div>
        </header>
        <div class="content" id="view"></div>
      </div>
    </div>`);
    $('#burger').addEventListener('click', () => $('#shell').classList.toggle('menu'));
    $('#veil').addEventListener('click', () => $('#shell').classList.remove('menu'));
    $('#logout').addEventListener('click', async () => { await api('logout', { method: 'POST' }); location.href = '/login'; });
  }

  function setActive(path) {
    $$('#side a[data-path]').forEach((a) => {
      const p = a.dataset.path;
      a.classList.toggle('on', p === '/' ? path === '/' : path === p || path.startsWith(p + '/'));
    });
    $('#shell').classList.remove('menu');
  }

  function setTitle(t) { $('#topTitle').textContent = t; document.title = t + ' — Admin'; }

  async function refreshBadge() {
    try {
      const d = await api('leads?status=new&page=1');
      const b = $('#leadBadge');
      if (b) { b.textContent = d.total; b.hidden = !d.total; }
    } catch {}
  }

  /* ---------- router ---------- */
  async function route() {
    const hash = location.hash.replace(/^#/, '') || '/';
    const [pathOnly, query = ''] = hash.split('?');
    const seg = pathOnly.split('/').filter(Boolean);
    const view = $('#view');
    setActive(pathOnly);
    view.scrollTop = 0; window.scrollTo(0, 0);
    mount(view, h`<div class="loading">Yuklanmoqda…</div>`);
    view.onclick = null;
    try {
      if (!seg.length) return await viewDashboard(view);
      if (seg[0] === 'leads') return await viewLeads(view, new URLSearchParams(query));
      if (seg[0] === 'r' && seg[1] && !seg[2]) return await viewList(view, seg[1]);
      if (seg[0] === 'r' && seg[1] && seg[2]) return await viewForm(view, seg[1], seg[2] === 'new' ? null : seg[2]);
      if (seg[0] === 's' && seg[1]) return await viewSingle(view, seg[1]);
      if (seg[0] === 'pages' && !seg[1]) return await viewPages(view);
      if (seg[0] === 'pages' && seg[1]) return await viewPageForm(view, seg[1]);
      if (seg[0] === 'users') return await viewUsers(view);
      if (seg[0] === 'backup') return await viewBackup(view);
      if (seg[0] === 'profile') return await viewProfile(view);
      mount(view, h`<div class="card">Sahifa topilmadi.</div>`);
    } catch (err) {
      if (err.message !== '401') mount(view, h`<div class="card err">${err.message}</div>`);
    }
  }

  function chart(byDay) {
    const days = [];
    for (let i = 13; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); days.push([d, (byDay.find((x) => x.d === d) || {}).n || 0]); }
    const max = Math.max(1, ...days.map((x) => x[1]));
    return h`<div class="chart">${days.map(([d, n]) => h`<div class="chart__c" title="${d}: ${n}"><i style="height:${Math.round((n / max) * 100)}%"></i><b>${n || ''}</b><span>${d.slice(8)}</span></div>`)}</div>`;
  }

  /* ---------- dashboard ---------- */
  async function viewDashboard(view) {
    setTitle('Boshqaruv paneli');
    const d = await api('dashboard');
    const c = d.counts;
    const tile = (n, label, href, cls = '') => h`<a class="tile ${cls}" href="#${href}"><b>${n}</b><span>${label}</span></a>`;
    mount(view, h`
      <div class="tiles">
        ${tile(c.newLeads, 'Yangi arizalar', '/leads?status=new', c.newLeads ? 'tile--hot' : '')}
        ${tile(c.todayLeads, 'Bugungi arizalar', '/leads')}
        ${tile(c.ticketsUpcoming, 'Faol aviachiptalar', '/r/tickets')}
        ${tile(c.offers, 'Faol takliflar', '/r/offers')}
        ${tile(c.news, 'Yangiliklar', '/r/news')}
        ${tile(c.directions, 'Yo‘nalishlar', '/r/directions')}
        ${tile(c.flights, 'Reyslar', '/r/flights')}
      </div>
      <div class="card">
        <div class="card__h"><h2>Arizalar — so‘nggi 14 kun</h2></div>
        ${chart(d.byDay)}
        ${d.topRoutes.length ? h`<div class="top5"><b>Eng ko‘p so‘ralgan:</b> ${d.topRoutes.map((x) => h`<span class="chip">${x.s} · ${x.n}</span>`)}</div>` : ''}
      </div>
      <div class="card">
        <div class="card__h"><h2>So‘nggi arizalar</h2><a class="more" href="#/leads">Barchasi →</a></div>
        ${d.latest.length ? h`<div class="list">${d.latest.map((r) => h`<a class="item" href="#/leads?q=${encodeURIComponent(r.phone)}">
          <div class="item__main"><b>${r.name}</b><small>${r.phone}${r.subject ? ' · ' + r.subject : ''}</small></div>
          <span class="st st--${r.status}">${statusLabel(r.status)}</span><small class="muted">${fmtDT(r.created_at)}</small></a>`)}</div>` : h`<p class="muted">Hozircha arizalar yo‘q.</p>`}
      </div>
      <div class="card"><div class="card__h"><h2>Tezkor tugmalar</h2></div>
        <div class="quick">
          <a class="btn btn--primary" href="#/r/tickets/new">+ Aviachipta</a><a class="btn" href="#/r/offers/new">+ Taklif</a><a class="btn" href="#/r/news/new">+ Yangilik</a>
          <a class="btn" href="#/r/flights/new">+ Reys</a><a class="btn" href="#/r/directions/new">+ Yo‘nalish</a>
          <a class="btn" href="#/r/reviews/new">+ Sharh</a><a class="btn" href="#/backup">Zaxira</a><a class="btn" href="#/s/settings">Sozlamalar</a>
        </div></div>`);
    refreshBadge();
  }

  const STATUS_L = { new: 'Yangi', in_progress: 'Jarayonda', sold: '✅ Sotildi', done: 'Bajarildi', lost: 'Yo‘qotildi', spam: 'Spam' };
  const statusLabel = (s) => STATUS_L[s] || s;
  const SRC_L = { contact: 'Kontakt', alert: 'Narx kuzatuvi', ticket: 'Aviachipta', offer: 'Taklif', direction: 'Yo‘nalish', schedule: 'Jadval', callback: 'Qayta qo‘ng‘iroq', news: 'Yangilik', other: 'Boshqa' };

  /* ---------- umumiy ro'yxat ---------- */
  const FMT = {
    sliders: (r) => ({ title: L(r, 'title') || '(sarlavhasiz)', sub: L(r, 'subtitle'), img: r.image }),
    features: (r) => ({ title: L(r, 'title'), sub: L(r, 'text'), tag: r.icon }),
    stats: (r) => ({ title: `${r.value}${r.suffix || ''}`, sub: L(r, 'label') }),
    partners: (r) => ({ title: r.name, sub: r.url, img: r.logo }),
    faqs: (r) => ({ title: L(r, 'question'), sub: L(r, 'answer') }),
    direction_categories: (r) => ({ title: L(r, 'name') }),
    directions: (r) => ({ title: `${L(r, 'from_name')} → ${L(r, 'to_name')}`, sub: [[r.from_code, r.to_code].filter(Boolean).join(' → '), r.price_from].filter(Boolean).join(' · '), img: r.image }),
    offers: (r) => {
      const expired = r.date && r.date < new Date().toISOString().slice(0, 10);
      return { title: `${L(r, 'from')} → ${L(r, 'to')}`, sub: [r.date, r.price].filter(Boolean).join(' · '), img: r.image, warn: expired ? 'muddati o‘tgan' : '' };
    },
    flights: (r) => ({ title: `${r.airline || ''}${r.flight_number ? ' ' + r.flight_number : ''} · ${L(r, 'from_city')} → ${L(r, 'to_city')}`, sub: [r.departure_time, r.type === 'lowcost' ? 'Lowcost' : 'Muntazam', (r.days || '').split(',').filter(Boolean).map((d) => ['', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'][d]).join(' ')].filter(Boolean).join(' · ') }),
    news: (r) => ({ title: L(r, 'name'), sub: r.date, img: r.image }),
    reviews: (r) => ({ title: `${'★'.repeat(r.rating || 5)} ${r.name}`, sub: L(r, 'text'), tag: r.source }),
    price_alerts: (r) => ({ title: `${r.from_code} → ${r.to_code}${r.max_price ? ' · ' + r.max_price + ' gacha' : ''}`, sub: `${r.name} · ${r.phone}${r.last_notified ? ' · xabar: ' + r.last_notified.slice(0, 10) : ''}` }),
    tickets: (r) => {
      const today = new Date().toISOString().slice(0, 10);
      const sym = { RUB: '₽', USD: '$', EUR: '€', UZS: 'so‘m' }[r.currency] || r.currency;
      return {
        title: `${L(r, 'from_city')} → ${L(r, 'to_city')}`,
        sub: [r.depart_date + (r.depart_time ? ' ' + r.depart_time : ''), `${Number(r.price).toLocaleString('ru-RU')} ${sym}`, [r.airline, r.flight_number].filter(Boolean).join(' '), r.cabin === 'business' ? 'Biznes' : 'Ekonom', r.seats != null ? r.seats + ' o‘rin' : ''].filter(Boolean).join(' · '),
        img: r.image, warn: r.depart_date < today ? 'muddati o‘tgan' : '',
      };
    },
  };

  async function viewList(view, key) {
    const def = META.resources[key];
    if (!def) return mount(view, h`<div class="card">Topilmadi.</div>`);
    setTitle(def.title);
    const { rows } = await api('r/' + key);
    const fmt = FMT[key] || ((r) => ({ title: '#' + r.id }));
    mount(view, h`
      <div class="bar"><h1>${def.title} <small class="muted">${rows.length}</small></h1><div class="bar__r">${key === 'tickets' ? h`<button class="btn" id="bulkBtn">⚡ Ommaviy qo‘shish</button><button class="btn" id="impBtn">📋 Matndan import</button>` : ''}<a class="btn btn--primary" href="#/r/${key}/new">+ Qo‘shish</a></div></div>
      ${rows.length > 6 ? h`<input class="search" id="q" type="search" placeholder="Qidirish…" autocomplete="off">` : ''}
      ${rows.length ? h`<div class="list ${def.sortable ? 'sortable' : ''}" id="list">${rows.map((r) => {
        const f = fmt(r);
        return h`<div class="item ${def.toggle && !r.is_active ? 'off' : ''}" data-id="${r.id}" ${def.sortable ? raw('draggable="true"') : ''}>
          ${def.sortable ? h`<span class="grip" title="Sudrab joyini almashtiring">⠿</span>` : ''}
          ${f.img ? h`<img class="thumb" src="${f.img}" alt="" loading="lazy">` : ''}
          <a class="item__main" href="#/r/${key}/${r.id}"><b>${f.title || '—'}</b>${f.sub ? h`<small>${String(f.sub).slice(0, 110)}</small>` : ''}${f.warn ? h`<small class="warn">${f.warn}</small>` : ''}</a>
          ${f.tag ? h`<span class="chip">${f.tag}</span>` : ''}
          ${def.toggle ? h`<label class="sw" title="Saytda ko‘rsatish"><input type="checkbox" data-act="toggle" ${r.is_active ? raw('checked') : ''}><i></i></label>` : ''}
          ${def.sortable ? h`<span class="mv"><button class="ib" data-act="up" aria-label="Yuqoriga">↑</button><button class="ib" data-act="down" aria-label="Pastga">↓</button></span>` : ''}
 <a class="ib" href="#/r/${key}/${r.id}" aria-label="Tahrirlash">✎</a>
          ${key !== 'direction_categories' ? h`<button class="ib" data-act="dup" aria-label="Nusxa" title="Nusxa olish">⧉</button>` : ''}
          <button class="ib ib--danger" data-act="del" aria-label="O‘chirish">🗑</button>
        </div>`;
      })}</div>` : h`<div class="empty">Hozircha hech narsa yo‘q. <a href="#/r/${key}/new">Birinchisini qo‘shing</a>.</div>`}`);

    $('#impBtn')?.addEventListener('click', async () => {
      const text = await askText('Chiptalarni matndan kiritish', 'Har qatorda bitta chipta:\nMOW,TAS,2027-03-10,09:30,13:10,HY 602,21900,RUB,10\n(qayerdan, qayerga, sana, uchish, qo‘nish, reys, narx, valyuta, o‘rinlar)');
      if (!text) return;
      try { const d = await api('tickets/import', { method: 'POST', body: { text } }); toast(d.added + ' ta chipta qo‘shildi'); route(); } catch (er) { toast(er.message, 'err'); }
    });
    $('#bulkBtn')?.addEventListener('click', async () => { if (await bulkTickets()) { toast('Chiptalar qo‘shildi'); route(); } });
    $('#q')?.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      $$('#list .item').forEach((el) => { el.hidden = q && !el.textContent.toLowerCase().includes(q); });
    });
    const list = $('#list');
    if (!list) return;
    const saveOrder = async () => {
      const ids = $$('.item', list).map((el) => Number(el.dataset.id));
      try { await api(`r/${key}/reorder`, { method: 'POST', body: { ids } }); toast('Tartib saqlandi'); } catch (e) { toast(e.message, 'err'); }
    };
    list.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const item = btn.closest('.item');
      const id = item.dataset.id;
      const act = btn.dataset.act;
      if (act === 'dup') {
        try { const d = await api(`r/${key}/${id}/duplicate`, { method: 'POST' }); toast('Nusxa olindi'); go(`/r/${key}/${d.id}`); } catch (er) { toast(er.message, 'err'); }
        return;
      }
      if (act === 'del') {
        if (!(await confirmBox('Bu yozuvni o‘chirishni tasdiqlaysizmi?'))) return;
        try { await api(`r/${key}/${id}`, { method: 'DELETE' }); item.remove(); toast('O‘chirildi'); } catch (er) { toast(er.message, 'err'); }
      } else if (act === 'up' && item.previousElementSibling) { item.parentNode.insertBefore(item, item.previousElementSibling); saveOrder(); }
      else if (act === 'down' && item.nextElementSibling) { item.parentNode.insertBefore(item.nextElementSibling, item); saveOrder(); }
    });
    list.addEventListener('change', async (e) => {
      if (e.target.dataset.act !== 'toggle') return;
      const item = e.target.closest('.item');
      try {
        const d = await api(`r/${key}/${item.dataset.id}/toggle`, { method: 'POST' });
        item.classList.toggle('off', !d.row.is_active);
      } catch (er) { e.target.checked = !e.target.checked; toast(er.message, 'err'); }
    });
    if (def.sortable) enableDrag(list, saveOrder);
  }

  function enableDrag(list, onDone) {
    let dragging = null;
    list.addEventListener('dragstart', (e) => { dragging = e.target.closest('.item'); if (dragging) { dragging.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); } });
    list.addEventListener('dragover', (e) => {
      if (!dragging) return;
      e.preventDefault();
      const over = e.target.closest('.item');
      if (!over || over === dragging) return;
      const r = over.getBoundingClientRect();
      list.insertBefore(dragging, e.clientY > r.top + r.height / 2 ? over.nextSibling : over);
    });
    list.addEventListener('dragend', () => { if (dragging) { dragging.classList.remove('drag'); dragging = null; onDone(); } });
  }

  /* ---------- forma maydonlari ---------- */
  function renderField(fl, row, ctx) {
    const get = (c) => (row && row[c] != null ? row[c] : '');
    const lab = (inner, extra = '') => h`<div class="fld ${extra}"><label class="fld__l">${fl.l}${fl.req ? h` <i class="req">*</i>` : ''}</label>${inner}${fl.help ? h`<small class="muted">${fl.help}</small>` : ''}</div>`;
    const input = (name, lang) => {
      const v = get(name);
      const attr = lang ? raw(`data-l="${lang}"`) : '';
      const nameA = raw(`name="${esc(name)}"`);
      switch (fl.t) {
        case 'textarea': return h`<textarea ${nameA} ${attr} rows="${fl.rows || 3}">${v}</textarea>`;
        case 'number': return h`<input ${nameA} ${attr} type="number" min="0" step="1" inputmode="numeric" value="${v}">`;
        case 'date': return h`<input ${nameA} ${attr} type="date" value="${String(v).slice(0, 10)}">`;
        case 'color': return h`<input ${nameA} type="color" value="${/^#[0-9a-f]{6}$/i.test(v) ? v : '#1e5bba'}" class="color">`;
        case 'secret': return h`<input ${nameA} type="password" autocomplete="new-password" value="${row && row[fl.n] ? '••••••••' : ''}" placeholder="Token">`;
        case 'select': {
          const labels = fl.labels || {};
          return h`<select ${nameA}>${fl.req ? '' : h`<option value="">—</option>`}${(fl.options || []).map((o) => h`<option value="${o}" ${String(v) === o ? raw('selected') : ''}>${labels[o] || o}</option>`)}</select>`;
        }
        case 'city': return h`<select ${nameA}><option value="">—</option>${(META.cities || []).map((c) => h`<option value="${c.code}" ${String(v) === c.code ? raw('selected') : ''}>${c.uz} — ${c.ru} (${c.code})</option>`)}</select>`;
        case 'ref': {
          const opts = (META.refs[fl.ref] || []);
          return h`<select ${nameA}><option value="">—</option>${opts.map((o) => h`<option value="${o.id}" ${String(v) === String(o.id) ? raw('selected') : ''}>${o.label}</option>`)}</select>`;
        }
        default: return h`<input ${nameA} ${attr} value="${v}" ${fl.max ? raw(`maxlength="${fl.max}"`) : ''} autocomplete="off">`;
      }
    };
    if (fl.t === 'image') {
      const v = get(fl.n);
      return lab(h`<div class="img" data-img="${fl.n}">
        <div class="img__prev">${v ? h`<img src="${v}" alt="">` : h`<span class="muted">Rasm yo‘q</span>`}</div>
        <div class="img__act">
          <label class="btn btn--sm">Yuklash<input type="file" accept="image/*" hidden data-upload></label>
          ${META.ai ? h`<button type="button" class="btn btn--sm btn--ai" data-ai-img>✨ AI rasm</button>` : ''}
          <button type="button" class="btn btn--sm" data-clear-img>Olib tashlash</button>
        </div>
        <input type="hidden" name="${fl.n}" value="${v}">
      </div>`);
    }
    if (fl.t === 'days') {
      const have = String(get(fl.n)).split(',').filter(Boolean);
      const names = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
      return lab(h`<div class="days" data-days="${fl.n}">${names.map((n, i) => h`<label><input type="checkbox" value="${i + 1}" ${have.includes(String(i + 1)) ? raw('checked') : ''}><span>${n}</span></label>`)}</div>`);
    }
    if (fl.i18n) {
      return lab(h`<div class="i18n">${META.langs.map((l) => h`<div class="i18n__p" data-lp="${l}"><span class="i18n__tag">${l.toUpperCase()}</span>${input(`${fl.n}_${l}`, l)}</div>`)}</div>${META.ai ? h`<button type="button" class="aibtn" data-ai-field="${fl.n}" title="Shu maydonni boshqa tillarga tarjima qilish">✨ Boshqa tillarga tarjima</button>` : ''}`);
    }
    return lab(input(fl.n));
  }

  function langBar(fields) {
    const has = fields.some((f) => f.i18n);
    if (!has) return '';
    return h`<div class="langbar" id="langbar"><span>Til:</span>${META.langs.map((l, i) => h`<button type="button" class="${i === 0 ? 'on' : ''}" data-lang="${l}">${{ ru: 'RU Русский', uz: 'UZ O‘zbek', en: 'EN English', ar: 'AR العربية' }[l]}</button>`)}
      ${META.ai ? h`<label class="aitoggle" title="Bitta tilda yozsangiz, qolganlari avtomatik to‘ldiriladi"><input type="checkbox" name="__tr" checked><span>✨ Avto-tarjima</span></label><button type="button" class="btn btn--sm btn--ai" id="trAll">Hammasini tarjima qilish</button>` : h`<small class="muted">Bo‘sh tillar uchun ruscha ko‘rsatiladi</small>`}</div>`;
  }

  function wireForm(form) {
    const apply = (lang) => {
      $$('[data-lp]', form).forEach((p) => { p.hidden = p.dataset.lp !== lang; });
      $$('#langbar [data-lang]').forEach((b) => b.classList.toggle('on', b.dataset.lang === lang));
    };
    apply('ru');
    $('#langbar')?.addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (b) apply(b.dataset.lang); });
    const fieldInputs = (base) => Object.fromEntries(META.langs.map((l) => [l, $(`[name="${base}_${l}"]`, form)]).filter(([, el]) => el));
    const curLang = () => $('#langbar [data-lang].on')?.dataset.lang || 'ru';
    const translateFields = async (bases, btn) => {
      const from = curLang();
      const items = [];
      for (const b of bases) { const el = fieldInputs(b)[from]; if (el && el.value.trim()) items.push({ key: b, text: el.value }); }
      if (!items.length) return toast(`Avval ${from.toUpperCase()} tilida matn yozing`, 'err');
      const to = META.langs.filter((l) => l !== from);
      try {
        const d = await busy(btn, () => api('ai/translate', { method: 'POST', body: { from, to, items } }));
        for (const [b, tr] of Object.entries(d.translations)) for (const [l, v] of Object.entries(tr)) { const el = fieldInputs(b)[l]; if (el) el.value = v; }
        toast('Tarjima qilindi — tekshirib, saqlang');
      } catch (er) { toast(er.message, 'err'); }
    };
    $('#trAll')?.addEventListener('click', (e) => {
      const bases = [...new Set($$('[data-l]', form).map((el) => el.name.replace(/_(ru|uz|en|ar)$/, '')))];
      translateFields(bases, e.currentTarget);
    });
    form.addEventListener('click', async (e) => {
      const ai = e.target.closest('[data-ai-field]');
      if (ai) return translateFields([ai.dataset.aiField], ai);
      const aiImg = e.target.closest('[data-ai-img]');
      if (aiImg) {
        const box = aiImg.closest('[data-img]');
        const prompt = await askText('AI bilan realistik rasm yaratish', 'Masalan: Samarqand Registon maydoni, quyosh botishi, aviachipta banneri');
        if (!prompt) return;
        const prev = $('.img__prev', box);
        prev.innerHTML = '<span class="muted">✨ Yaratilmoqda… (10–20 soniya)</span>';
        try {
          const d = await busy(aiImg, () => api('ai/image', { method: 'POST', body: { prompt } }));
          $('input[type=hidden]', box).value = d.url;
          prev.innerHTML = `<img src="${esc(d.url)}" alt="">`;
        } catch (er) { prev.innerHTML = '<span class="muted">Rasm yo‘q</span>'; toast(er.message, 'err'); }
        return;
      }
      const clear = e.target.closest('[data-clear-img]');
      if (clear) { const box = clear.closest('[data-img]'); $('input[type=hidden]', box).value = ''; $('.img__prev', box).innerHTML = '<span class="muted">Rasm yo‘q</span>'; }
    });
    form.addEventListener('change', async (e) => {
      const fi = e.target.closest('[data-upload]');
      if (!fi || !fi.files[0]) return;
      const box = fi.closest('[data-img]');
      const prev = $('.img__prev', box);
      prev.innerHTML = '<span class="muted">Yuklanmoqda…</span>';
      try {
        const blob = await shrink(fi.files[0]);
        const fd = new FormData();
        fd.append('file', blob, fi.files[0].name);
        const d = await api('upload', { method: 'POST', form: fd });
        $('input[type=hidden]', box).value = d.url;
        prev.innerHTML = `<img src="${esc(d.url)}" alt="">`;
      } catch (er) {
        prev.innerHTML = '<span class="muted">Rasm yo‘q</span>';
        toast(er.message, 'err');
      }
      fi.value = '';
    });
  }

  // Telefondan olingan katta JPEG rasmlarni yuklashdan oldin kichraytirish (maqsad ~1.2 MB gacha)
  async function shrink(file) {
    const target = Math.min(1.2 * 1048576, (META.maxUpload || 1400 * 1024) * 0.9);
    if (file.type !== 'image/jpeg' || file.size <= target) return file;
    try {
      const bmp = await createImageBitmap(file);
      let scale = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
      let best = file;
      for (let i = 0; i < 6; i++) {
        const c = document.createElement('canvas');
        c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', Math.max(0.6, 0.86 - i * 0.05)));
        if (blob && blob.size < best.size) best = blob;
        if (best.size <= target) break;
        scale *= 0.82;
      }
      return best;
    } catch { return file; }
  }

  function collect(form) {
    const out = {};
    $$('input[name], textarea[name], select[name]', form).forEach((el) => {
      if (el.type === 'checkbox') return;
      out[el.name] = el.value;
    });
    $$('[data-days]', form).forEach((box) => { out[box.dataset.days] = $$('input:checked', box).map((i) => i.value); });
    const tr = $('[name=__tr]', form);
    if (tr) out.__tr = tr.checked;
    const act = $('[name=__active]', form);
    if (act) out.is_active = act.checked;
    return out;
  }

  /* ---------- umumiy forma ---------- */
  async function viewForm(view, key, id) {
    const def = META.resources[key];
    if (!def) return mount(view, h`<div class="card">Topilmadi.</div>`);
    const row = id ? (await api(`r/${key}/${id}`)).row : null;
    setTitle((id ? 'Tahrirlash: ' : 'Yangi: ') + def.single);
    mount(view, h`
      <div class="bar"><h1>${id ? 'Tahrirlash' : 'Yangi'} — ${def.single}</h1><a class="btn" href="#/r/${key}">← Ro‘yxat</a></div>
      <form class="card form" id="form" novalidate>
        ${langBar(def.fields)}
        ${def.fields.map((f) => renderField(f, row, {}))}
        ${def.toggle ? h`<label class="sw sw--row"><input type="checkbox" name="__active" ${!row || row.is_active ? raw('checked') : ''}><i></i><span>Saytda ko‘rsatish</span></label>` : ''}
        <div class="form__act"><button class="btn btn--primary" type="submit">Saqlash</button><a class="btn" href="#/r/${key}">Bekor qilish</a></div>
      </form>`);
    const form = $('#form');
    wireForm(form);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await busy($('button[type=submit]', form), () => api(id ? `r/${key}/${id}` : `r/${key}`, { method: id ? 'PUT' : 'POST', body: collect(form) }));
        toast('Saqlandi');
        if (key === 'direction_categories') META = await api('meta');
        go(`/r/${key}`);
      } catch (er) { toast(er.message, 'err'); }
    });
  }

  /* ---------- bitta qatorli: sozlamalar, biz haqimizda, qoidalar ---------- */
  async function viewSingle(view, name) {
    const def = META.singles[name];
    if (!def) return mount(view, h`<div class="card">Topilmadi.</div>`);
    setTitle(def.title);
    const { row } = await api('s/' + name);
    const fields = def.groups.flatMap((g) => g.fields);
    const multi = def.groups.length > 1;
    mount(view, h`
      <div class="bar"><h1>${def.title}</h1></div>
      <form class="card form" id="form" novalidate>
        ${multi ? h`<div class="tabs" id="tabs">${def.groups.map((g, i) => h`<button type="button" class="${i === 0 ? 'on' : ''}" data-tab="${g.key}">${g.label}</button>`)}</div>` : ''}
        ${langBar(fields)}
        ${def.groups.map((g, i) => h`<div class="grp" data-grp="${g.key}" ${i ? raw('hidden') : ''}>${g.fields.map((f) => renderField(f, row, {}))}
          ${g.telegramTest ? h`<div class="fld"><button type="button" class="btn" id="tgTest">Test xabar yuborish</button><small class="muted">Avval “Saqlash” ni bosing, keyin test qiling.</small></div>` : ''}</div>`)}
        <div class="form__act"><button class="btn btn--primary" type="submit">Saqlash</button></div>
      </form>`);
    const form = $('#form');
    wireForm(form);
    $('#tabs')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]');
      if (!b) return;
      $$('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
      $$('.grp', form).forEach((g) => { g.hidden = g.dataset.grp !== b.dataset.tab; });
    });
    $('#tgTest')?.addEventListener('click', async (e) => {
      try { await busy(e.target, () => api('telegram/test', { method: 'POST', body: {} })); toast('Test xabar yuborildi'); } catch (er) { toast(er.message, 'err'); }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await busy($('button[type=submit]', form), () => api('s/' + name, { method: 'PUT', body: collect(form) })); toast('Saqlandi'); } catch (er) { toast(er.message, 'err'); }
    });
  }

  /* ---------- sahifa bannerlari ---------- */
  async function viewPages(view) {
    setTitle('Sahifalar');
    const { rows } = await api('pages');
    const by = Object.fromEntries(rows.map((r) => [r.name, r]));
    mount(view, h`<div class="bar"><h1>Sahifalar</h1></div>
      <p class="muted">Ichki sahifalarning banner rasmi, sarlavhasi va SEO tavsifi.</p>
      <div class="list">${META.pageKeys.map((p) => { const r = by[p.key] || {}; return h`<a class="item" href="#/pages/${p.key}">${r.image ? h`<img class="thumb" src="${r.image}" alt="">` : ''}<div class="item__main"><b>${p.label}</b><small>${L(r, 'title')}</small></div><span class="ib">✎</span></a>`; })}</div>`);
  }

  async function viewPageForm(view, key) {
    const meta = META.pageKeys.find((p) => p.key === key);
    if (!meta) return mount(view, h`<div class="card">Topilmadi.</div>`);
    setTitle(meta.label);
    const { row } = await api('pages/' + key);
    mount(view, h`<div class="bar"><h1>${meta.label}</h1><a class="btn" href="#/pages">← Orqaga</a></div>
      <form class="card form" id="form" novalidate>${langBar(META.pageFields)}${META.pageFields.map((f) => renderField(f, row, {}))}
        <div class="form__act"><button class="btn btn--primary" type="submit">Saqlash</button></div></form>`);
    const form = $('#form');
    wireForm(form);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await busy($('button[type=submit]', form), () => api('pages/' + key, { method: 'PUT', body: collect(form) })); toast('Saqlandi'); go('/pages'); } catch (er) { toast(er.message, 'err'); }
    });
  }

  /* ---------- arizalar ---------- */
  async function viewLeads(view, params) {
    setTitle('Arizalar');
    const status = params.get('status') || '';
    const q = params.get('q') || '';
    const page = params.get('page') || '1';
    const qs = new URLSearchParams({ ...(status && { status }), ...(q && { q }), page });
    const d = await api('leads?' + qs);
    const total = Object.values(d.counts).reduce((a, b) => a + b, 0);
    const link = (extra) => '#/leads?' + new URLSearchParams({ ...(status && { status }), ...(q && { q }), ...extra }).toString();
    mount(view, h`
      <div class="bar"><h1>Arizalar <small class="muted">${d.total}</small></h1><a class="btn" href="/admin/api/leads/export?${qs}" target="_blank">CSV yuklab olish</a></div>
      <div class="chips">
        <a class="${!status ? 'on' : ''}" href="#/leads${q ? '?q=' + encodeURIComponent(q) : ''}">Hammasi <b>${total}</b></a>
        ${META.statuses.map((s) => h`<a class="${status === s ? 'on' : ''}" href="${link({ status: s })}">${statusLabel(s)} <b>${d.counts[s] || 0}</b></a>`)}
      </div>
      <form class="search" id="lq"><input type="search" name="q" placeholder="Ism, telefon yoki matn bo‘yicha qidirish…" value="${q}"><button class="btn">Qidirish</button></form>
      ${d.rows.length ? h`<div class="list leads" id="leads">${d.rows.map((r) => h`<div class="lead" data-id="${r.id}">
        <div class="lead__top">
          <div class="item__main"><b>${r.name}</b><a class="tel" href="tel:${String(r.phone).replace(/[^\d+]/g, '')}">${r.phone}</a></div>
          <select class="st st--${r.status}" data-act="status">${META.statuses.map((s) => h`<option value="${s}" ${r.status === s ? raw('selected') : ''}>${statusLabel(s)}</option>`)}</select>
        </div>
        ${r.subject ? h`<p class="lead__subj">✈ ${r.subject}</p>` : ''}
        ${r.comment ? h`<p class="lead__msg">${r.comment}</p>` : ''}
        <div class="lead__meta"><span>${fmtDT(r.created_at)} UTC</span>${r.source ? h`<span class="chip">${SRC_L[r.source] || r.source}</span>` : ''}${r.page ? h`<span class="muted">${r.page}</span>` : ''}</div>
        ${r.ticket_id ? h`<p class="muted lead__tk">🎫 Chipta #${r.ticket_id}</p>` : ''}
        <div class="lead__note"><input class="sale" type="number" min="0" placeholder="Sotuv summasi" value="${r.sale_amount ?? ''}" data-act="sale" title="Sotuv summasi"><input placeholder="Izoh yozing…" value="${r.admin_note || ''}" data-act="note"><button class="ib ib--danger" data-act="del" aria-label="O‘chirish">🗑</button></div>
      </div>`)}</div>
      ${d.pages > 1 ? h`<div class="pager">${d.page > 1 ? h`<a class="btn" href="${link({ page: d.page - 1 })}">← Oldingi</a>` : h`<span></span>`}<span>${d.page} / ${d.pages}</span>${d.page < d.pages ? h`<a class="btn" href="${link({ page: d.page + 1 })}">Keyingi →</a>` : h`<span></span>`}</div>` : ''}` : h`<div class="empty">Arizalar topilmadi.</div>`}`);
    $('#lq').addEventListener('submit', (e) => { e.preventDefault(); const v = new FormData(e.target).get('q'); go('/leads?' + new URLSearchParams({ ...(status && { status }), ...(v && { q: v }) })); });
    const box = $('#leads');
    if (!box) return;
    box.addEventListener('change', async (e) => {
      const el = e.target; const id = el.closest('.lead').dataset.id;
      if (el.dataset.act === 'status') {
        try { await api('leads/' + id, { method: 'PUT', body: { status: el.value } }); el.className = 'st st--' + el.value; toast('Holat o‘zgardi'); refreshBadge(); } catch (er) { toast(er.message, 'err'); }
      } else if (el.dataset.act === 'sale') {
        try { await api('leads/' + id, { method: 'PUT', body: { sale_amount: el.value } }); toast('Summa saqlandi'); } catch (er) { toast(er.message, 'err'); }
      } else if (el.dataset.act === 'note') {
        try { await api('leads/' + id, { method: 'PUT', body: { admin_note: el.value } }); toast('Izoh saqlandi'); } catch (er) { toast(er.message, 'err'); }
      }
    });
    box.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act=del]');
      if (!b) return;
      if (!(await confirmBox('Arizani o‘chirishni tasdiqlaysizmi?'))) return;
      const card = b.closest('.lead');
      try { await api('leads/' + card.dataset.id, { method: 'DELETE' }); card.remove(); toast('O‘chirildi'); refreshBadge(); } catch (er) { toast(er.message, 'err'); }
    });
    refreshBadge();
  }

  /* ---------- administratorlar ---------- */
  async function viewBackup(view) {
    setTitle('Zaxira nusxa');
    const { keys } = await api('backup/list');
    mount(view, h`<div class="bar"><h1>Zaxira nusxa</h1></div>
      <div class="card"><p>Barcha ma’lumotlar (chiptalar, arizalar, kontent, sozlamalar) JSON fayl sifatida yuklab olinadi. Parollar va bot tokeni nusxaga kirmaydi.</p>
        <div class="quick"><a class="btn btn--primary" href="/admin/api/backup" target="_blank">⬇ Hozir yuklab olish</a><button class="btn" id="saveNow">Serverda saqlash</button></div></div>
      <div class="card"><div class="card__h"><h2>Avtomatik zaxiralar (har kuni, oxirgi 14 kun)</h2></div>
        ${keys.length ? h`<div class="list">${keys.map((k) => h`<div class="item"><div class="item__main"><b>${k.replace('backup/', '')}</b></div></div>`)}</div>` : h`<p class="muted">Hozircha yo‘q. Birinchisi kechasi yaratiladi yoki “Serverda saqlash” ni bosing.</p>`}</div>`);
    $('#saveNow').addEventListener('click', async (e) => { try { await busy(e.target, () => api('backup/save', { method: 'POST', body: {} })); toast('Saqlandi'); route(); } catch (er) { toast(er.message, 'err'); } });
  }

  async function viewUsers(view) {
    setTitle('Administratorlar');
    const { rows, me } = await api('users');
    mount(view, h`<div class="bar"><h1>Administratorlar</h1><button class="btn btn--primary" id="addUser">+ Qo‘shish</button></div>
      <div class="list">${rows.map((u) => h`<div class="item" data-id="${u.id}"><div class="item__main"><b>${u.name}${u.id === me ? ' (siz)' : ''}</b><small>${u.email}</small></div>
        <button class="ib" data-act="edit" aria-label="Tahrirlash">✎</button>${u.id !== me ? h`<button class="ib ib--danger" data-act="del" aria-label="O‘chirish">🗑</button>` : ''}</div>`)}</div>`);
    const userDialog = (u) => new Promise((resolve) => {
      const d = document.createElement('dialog'); d.className = 'dlg';
      d.innerHTML = `<form method="dialog" class="form"><h2>${u ? 'Tahrirlash' : 'Yangi administrator'}</h2>
        <div class="fld"><label class="fld__l">Ism</label><input name="name" value="${esc(u?.name)}" required></div>
        <div class="fld"><label class="fld__l">Email</label><input name="email" type="email" value="${esc(u?.email)}" required></div>
        <div class="fld"><label class="fld__l">Parol ${u ? '(o‘zgartirmasangiz bo‘sh qoldiring)' : '(kamida 8 belgi)'}</label><input name="password" type="password" autocomplete="new-password"></div>
        <p class="err" hidden></p><div class="dlg__act"><button class="btn" value="no" formnovalidate>Bekor qilish</button><button class="btn btn--primary" value="yes">Saqlash</button></div></form>`;
      document.body.appendChild(d);
      const form = $('form', d);
      form.addEventListener('submit', async (e) => {
        if (e.submitter?.value !== 'yes') return;
        e.preventDefault();
        const body = Object.fromEntries(new FormData(form).entries());
        try { await api(u ? 'users/' + u.id : 'users', { method: u ? 'PUT' : 'POST', body }); d.close('yes'); } catch (er) { const p = $('.err', d); p.textContent = er.message; p.hidden = false; }
      });
      d.addEventListener('close', () => { resolve(d.returnValue === 'yes'); d.remove(); });
      d.showModal();
    });
    $('#addUser').addEventListener('click', async () => { if (await userDialog(null)) { toast('Qo‘shildi'); route(); } });
    view.onclick = async (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const id = Number(b.closest('.item').dataset.id); const u = rows.find((x) => x.id === id);
      if (b.dataset.act === 'edit') { if (await userDialog(u)) { toast('Saqlandi'); route(); } }
      if (b.dataset.act === 'del' && (await confirmBox(`${u.name} ni o‘chirishni tasdiqlaysizmi?`))) {
        try { await api('users/' + id, { method: 'DELETE' }); toast('O‘chirildi'); route(); } catch (er) { toast(er.message, 'err'); }
      }
    };
  }

  /* ---------- profil ---------- */
  async function viewProfile(view) {
    setTitle('Profil');
    mount(view, h`<div class="bar"><h1>Profil</h1></div>
      <form class="card form" id="form" novalidate>
        <div class="fld"><label class="fld__l">Ism</label><input name="name" value="${ME.name}" required></div>
        <div class="fld"><label class="fld__l">Email</label><input name="email" type="email" value="${ME.email}" required></div>
        <hr><p class="muted">Parolni almashtirish (ixtiyoriy). Almashtirilsa, boshqa qurilmalardagi sessiyalar yopiladi.</p>
        <div class="fld"><label class="fld__l">Joriy parol</label><input name="current_password" type="password" autocomplete="current-password"></div>
        <div class="fld"><label class="fld__l">Yangi parol (kamida 8 belgi)</label><input name="password" type="password" autocomplete="new-password"></div>
        <div class="form__act"><button class="btn btn--primary" type="submit">Saqlash</button></div>
      </form>`);
    const form = $('#form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(form).entries());
      try {
        await busy($('button[type=submit]', form), () => api('profile', { method: 'PUT', body }));
        ME = (await api('me')).user; $('.top__user a').textContent = ME.name;
        $('[name=password]', form).value = ''; $('[name=current_password]', form).value = '';
        toast('Saqlandi');
      } catch (er) { toast(er.message, 'err'); }
    });
  }

  /* ---------- ishga tushirish ---------- */
  (async () => {
    try {
      [ME, META] = await Promise.all([api('me').then((d) => d.user), api('meta')]);
    } catch { return; }
    shell();
    window.addEventListener('hashchange', route);
    route();
    refreshBadge();
  })();
})();
