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


  const uzDate = () => { const d = new Date(); return ['Yakshanba','Dushanba','Seshanba','Chorshanba','Payshanba','Juma','Shanba'][d.getDay()] + ', ' + d.getDate() + ' ' + ['yanvar','fevral','mart','aprel','may','iyun','iyul','avgust','sentabr','oktabr','noyabr','dekabr'][d.getMonth()]; };
const IC = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>',
    ticket: '<path d="M3 9a2 2 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2 2 0 0 1 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z"/><path d="M13 5v14" stroke-dasharray="2 3"/>',
    plane: '<path d="M17.8 19.2 16 11l3.5-3.5a2.1 2.1 0 0 0-3-3L13 8 4.8 6.2 3 8l6.5 3.5-3 3-3-.5L2 15.5l4 1 1 4 1.5-1.5-.5-3 3-3L14.5 19z"/>',
    map: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    news: '<path d="M4 5h13a2 2 0 0 1 2 2v12H6a2 2 0 0 1-2-2z"/><path d="M19 9h2v8a2 2 0 0 1-2 2"/><path d="M8 9h7M8 13h7M8 16h4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    sparkle: '<path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15v4M17 17h4"/>',
    hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2.2.6 3.5 2.5 3.5 5.5"/>',
    db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    money: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v.1M18 14.5v.1"/>',
    trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    check: '<path d="m5 12 5 5L20 7"/>',
  };
  const ico = (n, cls = '') => raw(`<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || IC.hash}</svg>`);

  /* ---------- mavzu ---------- */
  const THEME_KEY = 'ua_admin_theme';
  const applyTheme = (t) => { document.documentElement.dataset.theme = t; try { localStorage.setItem(THEME_KEY, t); } catch {} const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#080d1c' : '#0a1530'; };
  (() => { let t = null; try { t = localStorage.getItem(THEME_KEY); } catch {} applyTheme(t || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')); })();

  /* ---------- asosiy holat ---------- */
  let META = null;
  let ME = null;
  let counts = {};

  const MENU = [
    ['Asosiy', [['/', 'Boshqaruv paneli', null, 'home'], ['/analytics', 'Tahlil va sotuv', null, 'trend'], ['/leads', 'Arizalar', 'leads', 'inbox'], ['/r/price_alerts', 'Narx kuzatuvlari', null, 'bell']]],
    ['Aviachiptalar', [['/r/tickets', 'Aviachiptalar (sotuv)', null, 'ticket'], ['/r/directions', 'Yo‘nalishlar', null, 'plane'], ['/r/direction_categories', 'Shaharlar', null, 'map'], ['/r/offers', 'Maxsus takliflar', null, 'tag'], ['/r/flights', 'Reyslar jadvali', null, 'clock']]],
    ['Bosh sahifa', [['/r/sliders', 'Slayder', null, 'layout'], ['/r/features', 'Afzalliklar', null, 'shield'], ['/r/stats', 'Raqamlar', null, 'hash'], ['/r/partners', 'Hamkorlar', null, 'users'], ['/r/faqs', 'Savol-javob', null, 'info']]],
    ['Kontent', [['/r/reviews', 'Mijoz sharhlari', null, 'star'], ['/r/news', 'Yangiliklar', null, 'news'], ['/s/abouts', 'Biz haqimizda', null, 'info'], ['/s/rules', 'Qoidalar', null, 'shield'], ['/pages', 'Sahifalar', null, 'layout']]],
    ['Tizim', [['/s/settings', 'Sozlamalar', null, 'cog'], ['/users', 'Administratorlar', null, 'users'], ['/backup', 'Zaxira nusxa', null, 'db']]],
  ];
  const PAL_ACTIONS = [
    ['/r/tickets/new', '+ Yangi aviachipta', 'ticket'], ['/r/offers/new', '+ Yangi taklif', 'tag'], ['/r/news/new', '+ Yangi yangilik', 'news'],
    ['/r/reviews/new', '+ Yangi sharh', 'star'], ['/r/flights/new', '+ Yangi reys', 'clock'], ['/r/directions/new', '+ Yangi yo‘nalish', 'plane'], ['/r/faqs/new', '+ Yangi savol', 'info'],
  ];

  function shell() {
    const initials = String(ME.name || 'A').trim().slice(0, 1);
    mount(app, h`<div class="shell" id="shell">
      <aside class="side" id="side">
        <div class="side__brand"><span class="mark">✈</span><div><b>Uzbekistan Airways</b><small>Boshqaruv</small></div></div>
        <button class="side__search" id="palOpen" type="button">${ico('search')} Qidirish va o‘tish <kbd>Ctrl K</kbd></button>
        <nav>${MENU.map(([group, items]) => h`<div class="side__grp">${group}</div>${items.map(([p, label, badge, ic]) => h`<a href="#${p}" data-path="${p}">${ico(ic)}<span>${label}</span>${badge === 'leads' ? h`<b class="badge" id="leadBadge" hidden></b>` : ''}</a>`)}`)}</nav>
        <div class="side__foot">
          <a class="me" href="#/profile"><span class="avatar">${initials}</span><span><b>${ME.name}</b><small>Administrator</small></span></a>
          <a class="side__site" href="/" target="_blank" rel="noopener">${ico('ext')} Saytni ochish</a>
        </div>
      </aside>
      <div class="side__veil" id="veil"></div>
      <div class="main">
        <header class="top">
          <button class="top__burger" id="burger" aria-label="Menyu">${ico('menu')}</button>
          <div class="top__title" id="topTitle"></div>
          <div class="top__act">
            <button class="top__search" id="palOpen2" type="button" aria-label="Qidirish">${ico('search')}<span>Qidirish…</span><kbd>Ctrl K</kbd></button>
            <button class="ib" id="themeBtn" type="button" aria-label="Mavzu" title="Yorug‘ / qorong‘i"></button>
            <a class="ib" href="#/leads?status=new" aria-label="Yangi arizalar" title="Yangi arizalar">${ico('bell')}<b class="dot" id="bellDot" hidden></b></a>
            <button class="ib" id="logout" type="button" aria-label="Chiqish" title="Chiqish">${ico('out')}</button>
          </div>
        </header>
        <div class="content" id="view"></div>
      </div>
      <nav class="bnav" aria-label="Tezkor menyu">
        <a href="#/" data-path="/">${ico('home')}Bosh</a>
        <a href="#/leads" data-path="/leads">${ico('inbox')}Arizalar<b class="dot" id="bnavDot" hidden></b></a>
        <a class="plus" href="#/r/tickets/new" aria-label="Yangi chipta">${ico('plus')}</a>
        <a href="#/r/tickets" data-path="/r/tickets">${ico('ticket')}Chiptalar</a>
        <button type="button" id="bnavMenu">${ico('menu')}Menyu</button>
      </nav>
    </div>`);
    const setThemeIcon = () => { $('#themeBtn').innerHTML = ''; $('#themeBtn').appendChild(Object.assign(document.createElement('span'), { innerHTML: ico(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon').s })); };
    setThemeIcon();
    $('#themeBtn').addEventListener('click', () => { applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); setThemeIcon(); });
    $('#burger').addEventListener('click', () => $('#shell').classList.toggle('menu'));
    $('#bnavMenu').addEventListener('click', () => $('#shell').classList.toggle('menu'));
    $('#veil').addEventListener('click', () => $('#shell').classList.remove('menu'));
    $('#logout').addEventListener('click', async () => { await api('logout', { method: 'POST' }); location.href = '/login'; });
    $('#palOpen').addEventListener('click', () => { $('#shell').classList.remove('menu'); openPalette(); });
    $('#palOpen2').addEventListener('click', openPalette);
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
      else if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') && !$('.pal')) { e.preventDefault(); openPalette(); }
    });
  }

  /* ---------- buyruqlar palitrasi ---------- */
  function openPalette() {
    if ($('.pal')) return;
    const items = [
      ...PAL_ACTIONS.map(([p, label, ic]) => ({ p, label, ic, g: 'Tezkor qo‘shish' })),
      ...MENU.flatMap(([g, list]) => list.map(([p, label, , ic]) => ({ p, label, ic, g }))),
    ];
    const el = document.createElement('div');
    el.className = 'pal';
    el.innerHTML = `<div class="pal__box" role="dialog" aria-label="Qidirish"><div class="pal__in">${ico('search').s}<input id="palQ" placeholder="Bo‘lim yoki amalni yozing…" autocomplete="off"></div><div class="pal__list" id="palList"></div><div class="pal__foot"><span><kbd>↑↓</kbd>tanlash</span><span><kbd>Enter</kbd>ochish</span><span><kbd>Esc</kbd>yopish</span></div></div>`;
    document.body.appendChild(el);
    let idx = 0, shown = [];
    const render = () => {
      const q = $('#palQ').value.trim().toLowerCase();
      shown = items.filter((i) => !q || i.label.toLowerCase().includes(q) || i.g.toLowerCase().includes(q));
      idx = Math.min(idx, Math.max(0, shown.length - 1));
      let g = '';
      $('#palList').innerHTML = shown.length ? shown.map((i, n) => `${i.g !== g ? `<div class="pal__g">${esc((g = i.g))}</div>` : ''}<button class="pal__i ${n === idx ? 'on' : ''}" data-n="${n}">${ico(i.ic).s}<span>${esc(i.label)}</span></button>`).join('') : '<div class="pal__empty">Hech narsa topilmadi</div>';
      $('.pal__i.on')?.scrollIntoView({ block: 'nearest' });
    };
    const close = () => el.remove();
    const go2 = (n) => { const i = shown[n]; if (!i) return; close(); go(i.p); };
    el.addEventListener('click', (e) => { if (e.target === el) close(); const b = e.target.closest('.pal__i'); if (b) go2(+b.dataset.n); });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowDown') { e.preventDefault(); idx = Math.min(shown.length - 1, idx + 1); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(0, idx - 1); render(); }
      else if (e.key === 'Enter') { e.preventDefault(); go2(idx); }
    });
    $('#palQ').addEventListener('input', () => { idx = 0; render(); });
    render(); $('#palQ').focus();
  }

  function setActive(path) {
    $$('#side a[data-path], .bnav a[data-path]').forEach((a) => {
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
      for (const id of ['bellDot', 'bnavDot']) { const x = $('#' + id); if (x) { x.textContent = d.total > 99 ? '99+' : d.total; x.hidden = !d.total; } }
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
      if (seg[0] === 'analytics') return await viewAnalytics(view);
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
    const hr = new Date().getHours();
    const hello = hr < 5 ? 'Xayrli tun' : hr < 12 ? 'Xayrli tong' : hr < 18 ? 'Xayrli kun' : 'Xayrli kech';
    const money = (n) => Number(n || 0).toLocaleString('ru-RU');
    const tile = (n, label, href, ic, cls = '') => h`<a class="tile ${cls}" href="#${href}"><span class="ti">${ico(ic)}</span><b>${n}</b><span>${label}</span></a>`;
    const sc = d.statusCounts || {};
    const total = Object.values(sc).reduce((a, b) => a + b, 0) || 1;
    const row = (key, label, cls = '') => h`<div class="funnel__r ${cls}"><div><span>${label}</span><em>${sc[key] || 0} · ${Math.round(((sc[key] || 0) / total) * 100)}%</em></div><div class="funnel__bar"><i style="width:${Math.round(((sc[key] || 0) / total) * 100)}%"></i></div></div>`;
    mount(view, h`
      <section class="hero">
        <small>${uzDate()}</small>
        <h1>${hello}, ${ME.name}! 👋</h1>
        <p>${c.newLeads ? h`Sizni <b>${c.newLeads} ta yangi ariza</b> kutmoqda — tezroq javob bering, sotuv shunda oshadi.` : 'Hozircha yangi ariza yo‘q. Chiptalar va narxlarni yangilab turing.'}</p>
        <div class="hero__act">
          <a class="btn btn--gold" href="#/r/tickets/new">${ico('plus')} Aviachipta qo‘shish</a>
          <a class="btn" href="#/leads?status=new">${ico('inbox')} Arizalar${c.newLeads ? ' (' + c.newLeads + ')' : ''}</a>
          <button class="btn" type="button" id="heroSearch">${ico('search')} Tez qidiruv</button>
        </div>
      </section>
      <div class="tiles">
        ${tile(c.newLeads, 'Yangi arizalar', '/leads?status=new', 'inbox', c.newLeads ? 'tile--hot' : '')}
        ${tile(c.todayLeads, 'Bugungi arizalar', '/leads', 'trend', 'tile--violet')}
        ${tile(c.ticketsUpcoming, 'Faol aviachiptalar', '/r/tickets', 'ticket', 'tile--ok')}
        ${tile(c.offers, 'Faol takliflar', '/r/offers', 'tag', 'tile--gold')}
        ${tile(c.directions, 'Yo‘nalishlar', '/r/directions', 'plane')}
        ${tile(c.flights, 'Reyslar jadvalda', '/r/flights', 'clock')}
      </div>
      <div class="dgrid">
        <div class="card">
          <div class="card__h"><h2>Arizalar — so‘nggi 14 kun</h2><a class="more" href="#/leads">Barchasi →</a></div>
          ${chart(d.byDay)}
          ${d.topRoutes.length ? h`<div class="top5"><b>Eng ko‘p so‘ralgan:</b> ${d.topRoutes.map((x) => h`<span class="chip">${x.s} · ${x.n}</span>`)}</div>` : ''}
        </div>
        <div class="card">
          <div class="card__h"><h2>Sotuv voronkasi</h2></div>
          <div class="rev"><b>${money(d.revenue)}</b><span>jami sotuv summasi</span></div>
          <div class="funnel">${row('new', 'Yangi')}${row('in_progress', 'Jarayonda')}${row('sold', '✅ Sotildi', 'funnel__r--ok')}${row('lost', 'Yo‘qotildi', 'funnel__r--lost')}</div>
        </div>
      </div>
      <div class="dgrid">
        <div class="card">
          <div class="card__h"><h2>So‘nggi arizalar</h2><a class="more" href="#/leads">Barchasi →</a></div>
          ${d.latest.length ? h`<div class="list">${d.latest.map((r) => h`<a class="item" href="#/leads?q=${encodeURIComponent(r.phone)}"><span class="avatar">${String(r.name).slice(0, 1)}</span>
            <div class="item__main"><b>${r.name}</b><small>${r.phone}${r.subject ? ' · ' + r.subject : ''}</small></div>
            <span class="st st--${r.status}">${statusLabel(r.status)}</span></a>`)}</div>` : h`<p class="muted">Hozircha arizalar yo‘q.</p>`}
        </div>
        <div class="card">
          <div class="card__h"><h2>Yaqin reyslar</h2><a class="more" href="#/r/tickets">Chiptalar →</a></div>
          ${d.upcoming.length ? h`<div class="list">${d.upcoming.map((r) => h`<a class="item" href="#/r/tickets/${r.id}"><span class="avatar" style="background:linear-gradient(135deg,#34d399,#16a34a)">${ico('plane')}</span>
            <div class="item__main"><b>${r.from_code} → ${r.to_code}</b><small>${r.depart_date}${r.depart_time ? ' ' + r.depart_time : ''} · ${money(r.price)} ${r.currency}</small></div>
            ${r.seats != null ? h`<span class="chip">${r.seats} o‘rin</span>` : ''}</a>`)}</div>` : h`<p class="muted">Faol chipta yo‘q. <a class="more" href="#/r/tickets/new">Qo‘shing →</a></p>`}
        </div>
      </div>`);
    $('#heroSearch')?.addEventListener('click', openPalette);
    refreshBadge();
  }

  const STATUS_L = { new: 'Yangi', in_progress: 'Jarayonda', sold: '✅ Sotildi', done: 'Bajarildi', lost: 'Yo‘qotildi', spam: 'Spam' };
  const statusLabel = (s) => STATUS_L[s] || s;
  const SRC_L = { contact: 'Kontakt', alert: 'Narx kuzatuvi', ticket: 'Aviachipta', offer: 'Taklif', direction: 'Yo‘nalish', schedule: 'Jadval', callback: 'Qayta qo‘ng‘iroq', news: 'Yangilik', service: 'Xizmat', other: 'Boshqa' };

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
    return h`<div class="langbar" id="langbar"><span>Til:</span>${META.langs.map((l) => h`<button type="button" class="${l === 'uz' ? 'on' : ''}" data-lang="${l}">${{ ru: 'RU Русский', uz: 'UZ O‘zbek', en: 'EN English', ar: 'AR العربية' }[l]}</button>`)}
      ${META.ai ? h`<label class="aitoggle" title="Bitta tilda yozsangiz, qolganlari avtomatik to‘ldiriladi"><input type="checkbox" name="__tr" checked><span>✨ Avto-tarjima</span></label><button type="button" class="btn btn--sm btn--ai" id="trAll">Hammasini tarjima qilish</button>` : h`<small class="muted">Bo‘sh tillar uchun ruscha ko‘rsatiladi</small>`}</div>`;
  }

  function wireForm(form) {
    const apply = (lang) => {
      $$('[data-lp]', form).forEach((p) => { p.hidden = p.dataset.lp !== lang; });
      $$('#langbar [data-lang]').forEach((b) => b.classList.toggle('on', b.dataset.lang === lang));
    };
    apply('uz');
    $('#langbar')?.addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (b) apply(b.dataset.lang); });
    const fieldInputs = (base) => Object.fromEntries(META.langs.map((l) => [l, $(`[name="${base}_${l}"]`, form)]).filter(([, el]) => el));
    const curLang = () => $('#langbar [data-lang].on')?.dataset.lang || 'uz';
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
    // matn yozib maydondan chiqilganda: boshqa tillardagi bo'sh maydonlar avtomatik to'ldiriladi
    form.addEventListener('focusout', async (e) => {
      const el = e.target;
      if (!el.matches?.('[data-l]') || !el.value.trim() || !$('[name=__tr]', form)?.checked) return;
      const m = el.name.match(/^(.+)_(ru|uz|en|ar)$/);
      if (!m) return;
      const [, base, from] = m;
      const to = META.langs.filter((l) => l !== from && fieldInputs(base)[l] && !fieldInputs(base)[l].value.trim());
      if (!to.length) return;
      try {
        const d = await api('ai/translate', { method: 'POST', body: { from, to, items: [{ key: base, text: el.value }] } });
        for (const [l, v] of Object.entries(d.translations?.[base] || {})) { const t = fieldInputs(base)[l]; if (t && !t.value.trim()) t.value = v; }
      } catch { /* saqlashda server o'zi tarjima qiladi */ }
    });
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
        <div class="lead__note"><select class="dest" data-act="dest" title="Qayerga sotildi"><option value="">Qayerga?</option>${(META.cities || []).map((c) => h`<option value="${c.code}" ${r.sold_to === c.code ? raw('selected') : ''}>${c.uz}</option>`)}</select><input class="sale" type="number" min="0" placeholder="Sotuv summasi" value="${r.sale_amount ?? ''}" data-act="sale" title="Sotuv summasi"><input placeholder="Izoh yozing…" value="${r.admin_note || ''}" data-act="note"><button class="ib ib--danger" data-act="del" aria-label="O‘chirish">🗑</button></div>
      </div>`)}</div>
      ${d.pages > 1 ? h`<div class="pager">${d.page > 1 ? h`<a class="btn" href="${link({ page: d.page - 1 })}">← Oldingi</a>` : h`<span></span>`}<span>${d.page} / ${d.pages}</span>${d.page < d.pages ? h`<a class="btn" href="${link({ page: d.page + 1 })}">Keyingi →</a>` : h`<span></span>`}</div>` : ''}` : h`<div class="empty">Arizalar topilmadi.</div>`}`);
    $('#lq').addEventListener('submit', (e) => { e.preventDefault(); const v = new FormData(e.target).get('q'); go('/leads?' + new URLSearchParams({ ...(status && { status }), ...(v && { q: v }) })); });
    const box = $('#leads');
    if (!box) return;
    box.addEventListener('change', async (e) => {
      const el = e.target; const id = el.closest('.lead').dataset.id;
      if (el.dataset.act === 'status') {
        try { await api('leads/' + id, { method: 'PUT', body: { status: el.value } }); el.className = 'st st--' + el.value; toast('Holat o‘zgardi'); refreshBadge(); } catch (er) { toast(er.message, 'err'); }
      } else if (el.dataset.act === 'dest') {
        try { await api('leads/' + id, { method: 'PUT', body: { sold_to: el.value } }); toast('Shahar saqlandi'); } catch (er) { toast(er.message, 'err'); }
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
  async function viewAnalytics(view) {
    setTitle('Tahlil va sotuv');
    const d = await api('analytics');
    const money = (n) => Number(n || 0).toLocaleString('ru-RU');
    const cityName = (code) => code === '?' ? 'Aniqlanmagan' : ((META.cities || []).find((c) => c.code === code) || {}).uz || code;
    const delta = (a, b) => b ? (a >= b ? '▲ +' : '▼ ') + Math.round(((a - b) / b) * 100) + '%' : (a ? '▲ yangi' : '—');
    const P = d.periods;
    const card = (k, label, cls) => h`<div class="tile ${cls}"><span class="ti">${ico('trend')}</span><b>${P[k].count} ta</b><span>${label}<small class="sub"><strong>${money(P[k].revenue)} ₽</strong> · ${delta(P[k].count, P[k].prevCount)}</small></span></div>`;
    const bars = (rows, lab, valFmt) => {
      const max = Math.max(1, ...rows.map((r) => r.n));
      return h`<div class="hbars">${rows.map((r) => h`<div class="hbar"><span>${lab(r)}</span><div><i style="width:${Math.max(3, Math.round((r.n / max) * 100))}%"></i></div><em>${valFmt(r)}</em></div>`)}</div>`;
    };
    const cols = (rows, lab) => {
      const max = Math.max(1, ...rows.map((r) => r.n));
      return h`<div class="chart chart--sm">${rows.map((r) => h`<div class="chart__c" title="${lab(r)}: ${r.n} ta, ${money(r.rev)} ₽"><i style="height:${Math.round((r.n / max) * 100)}%"></i><b>${r.n || ''}</b><span>${lab(r)}</span></div>`)}</div>`;
    };
    const MN = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
    let per = 'month';
    const cityCard = () => {
      const rows = P[per].cities;
      return rows.length ? bars(rows, (r) => cityName(r.code), (r) => r.n + ' ta · ' + money(r.rev) + ' ₽') : h`<p class="muted">Bu davrda sotuv yo‘q. Arizalarda holatni “Sotildi” qilib, summa va shaharni kiriting — tahlil shu yerda paydo bo‘ladi.</p>`;
    };
    mount(view, h`<div class="bar"><h1>Tahlil va sotuv</h1></div>
      <div class="tiles">${card('week', 'So‘nggi 7 kun', 'tile--ok')}${card('month', 'So‘nggi 30 kun', 'tile--violet')}${card('year', 'So‘nggi 1 yil', 'tile--gold')}
        <div class="tile"><span class="ti">${ico('inbox')}</span><b>${d.leads30 ? Math.round((P.month.count / d.leads30) * 100) : 0}%</b><span>Konversiya (30 kun)<small class="sub">${d.leads30} ariza → ${P.month.count} sotuv</small></span></div></div>
      <div class="dgrid">
        <div class="card"><div class="card__h"><h2>Qaysi shaharga ko‘proq chipta sotilmoqda</h2></div>
          <div class="tabs" id="perTabs"><button data-p="week">Hafta</button><button data-p="month">Oy</button><button data-p="year">Yil</button></div>
          <div id="cityBox"></div></div>
        <div class="card"><div class="card__h"><h2>Kunlar bo‘yicha (30 kun)</h2></div>${cols(d.daily, (r) => r.d.slice(8))}</div>
      </div>
      <div class="card"><div class="card__h"><h2>Oylar bo‘yicha (12 oy)</h2></div>${cols(d.monthly, (r) => MN[+r.m.slice(5) - 1])}
        ${d.noCity ? h`<p class="muted">⚠ ${d.noCity} ta sotuvda shahar aniqlanmadi. Arizalar sahifasida “Qayerga?” ni tanlang.</p>` : ''}</div>`);
    const draw = () => { $('#cityBox').innerHTML = cityCard().s; $$('#perTabs button').forEach((b) => b.classList.toggle('on', b.dataset.p === per)); };
    draw();
    $('#perTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { per = b.dataset.p; draw(); } });
  }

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
