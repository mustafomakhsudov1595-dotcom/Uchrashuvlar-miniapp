/* Uzbekistan Airways — ommaviy sayt skripti (kutubxonasiz) */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let cfg = { t: {}, api: '/api/v2/leads' };
  try { cfg = JSON.parse($('#cfg').textContent); } catch {}

  /* ---------- header ---------- */
  const hdr = $('#hdr');
  const bar = $('#progress');
  const onScroll = () => {
    if (hdr) hdr.classList.toggle('solid', window.scrollY > 24);
    if (bar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.setProperty('--p', max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : 0);
    }
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  const burger = $('#burger');
  if (burger) {
    burger.addEventListener('click', () => {
      const open = hdr.classList.toggle('open');
      burger.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : ''; document.documentElement.style.overflow = open ? 'hidden' : '';
    });
    $$('#nav a').forEach((a) => a.addEventListener('click', () => { hdr.classList.remove('open'); document.body.style.overflow = ''; document.documentElement.style.overflow = ''; }));
  }

  /* ---------- suzuvchi aloqa tugmasi (telefon) ---------- */
  const fab = $('.fab'), fabMain = $('#fabMain');
  if (fab && fabMain) {
    fabMain.addEventListener('click', () => { const o = fab.classList.toggle('open'); fabMain.setAttribute('aria-expanded', String(o)); });
    document.addEventListener('click', (e) => { if (!e.target.closest('.fab')) { fab.classList.remove('open'); fabMain.setAttribute('aria-expanded', 'false'); } });
  }

  /* ---------- hero slider ---------- */
  const slides = $$('.slide');
  if (slides.length > 1) {
    const dots = $$('.dots button');
    let i = 0, timer;
    const go = (n) => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle('on', k === i));
      dots.forEach((d, k) => d.classList.toggle('on', k === i));
    };
    const play = () => { clearInterval(timer); timer = setInterval(() => go(i + 1), 6500); };
    dots.forEach((d, k) => d.addEventListener('click', () => { go(k); play(); }));
    play();
  }

  /* ---------- paydo bo'lish animatsiyasi + hisoblagichlar ---------- */
  const reveal = $$('.reveal');
  const counters = $$('[data-count]');
  const countUp = (el) => {
    const end = Number(el.dataset.count) || 0;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t0 = performance.now(), dur = 1600;
    const fmt = new Intl.NumberFormat(document.documentElement.lang || 'ru');
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = fmt.format(Math.round(end * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveal.forEach((el) => io.observe(el));
    const co = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { countUp(e.target); co.unobserve(e.target); }
    }, { threshold: 0.5 });
    counters.forEach((el) => co.observe(el));
  } else {
    reveal.forEach((el) => el.classList.add('in'));
  }

  /* ---------- yo'nalishlar filtri ---------- */
  $$('.pills').forEach((bar) => {
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-filter-cat]');
      if (!b) return;
      $$('button', bar).forEach((x) => x.classList.toggle('on', x === b));
      const cat = b.dataset.filterCat;
      $$('.dir').forEach((c) => c.classList.toggle('hide', !!cat && c.dataset.cat !== cat));
      const grid = $('#dirGrid');
      if (grid) grid.classList.toggle('filtered', !!cat);
    });
  });

  /* ---------- reyslar jadvali: tablar va qidiruv ---------- */
  const list = $('#schList');
  if (list) {
    const rows = $$('.flt', list);
    const q = $('#schQ');
    const empty = $('#schEmpty');
    let type = list.dataset.active;
    const apply = () => {
      const term = (q?.value || '').trim().toLowerCase();
      let shown = 0;
      rows.forEach((r) => {
        const ok = r.dataset.type === type && (!term || r.dataset.q.includes(term));
        r.hidden = !ok;
        if (ok) shown++;
      });
      if (empty) empty.hidden = shown > 0;
    };
    $$('.tabs [data-tab]').forEach((b) => b.addEventListener('click', () => {
      type = b.dataset.tab;
      $$('.tabs [data-tab]').forEach((x) => x.classList.toggle('on', x === b));
      apply();
      // tablo effekti: qatorlar qayta "aylanib" chiqadi
      rows.filter((r) => !r.hidden).forEach((r, i) => {
        r.style.animation = 'none';
        void r.offsetWidth;
        r.style.animation = 'flip .6s var(--ease) ' + Math.min(i, 12) * 40 + 'ms backwards';
      });
    }));
    q?.addEventListener('input', apply);
    apply();
  }

  /* ---------- ariza yuborish ---------- */
  const modal = $('#leadModal');
  const modalForm = $('#leadForm');

  function setErr(form, msg) {
    const el = $('.form-err', form);
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  async function submitLead(form) {
    const fd = new FormData(form);
    const body = Object.fromEntries(fd.entries());
    body.page = body.page || location.pathname + location.search;
    const name = (body.name || '').trim();
    const phone = (body.phone || '').trim();
    $$('.fld', form).forEach((f) => f.classList.remove('bad'));
    let bad = false;
    if (!name) { $('[name=name]', form)?.closest('.fld')?.classList.add('bad'); bad = true; }
    if (!/^[0-9+()\-\s]{7,40}$/.test(phone)) { $('[name=phone]', form)?.closest('.fld')?.classList.add('bad'); bad = true; }
    if (bad) { setErr(form, cfg.t.error); return false; }
    setErr(form, '');
    const btn = $('button[type=submit]', form);
    const label = btn?.innerHTML;
    if (btn) { btn.disabled = true; btn.textContent = cfg.t.sending; }
    try {
      const res = await fetch(form.dataset.api || cfg.api, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
      if (res.status === 429) { setErr(form, cfg.t.rate); return false; }
      if (!res.ok) { setErr(form, cfg.t.error); return false; }
      if (window.ym && cfg.ym) { try { window.ym(cfg.ym, 'reachGoal', 'lead'); } catch {} }
      return true;
    } catch {
      setErr(form, cfg.t.error);
      return false;
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = label; }
    }
  }

  // modal
  function openLead({ source = 'other', subject = '', message = '', ticket = '' } = {}) {
    if (!modal || !modalForm) return;
    $('#leadOk').hidden = true;
    $('.modal__form', modalForm).hidden = false;
    modalForm.elements.source.value = source;
    modalForm.elements.subject.value = subject;
    if (modalForm.elements.ticket_id) modalForm.elements.ticket_id.value = ticket;
    modalForm.elements.page.value = location.pathname + location.search;
    if (message) modalForm.elements.message.value = message;
    const s = $('#leadSubject');
    s.textContent = subject;
    s.hidden = !subject;
    setErr(modalForm, '');
    if (typeof modal.showModal === 'function') modal.showModal(); else modal.setAttribute('open', '');
    setTimeout(() => modalForm.elements.name.focus(), 60);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lead]');
    if (b) { e.preventDefault(); openLead({ source: b.dataset.source, subject: b.dataset.subject, ticket: b.dataset.ticket }); return; }
    if (e.target.closest('[data-close]')) modal?.close();
    else if (e.target === modal) modal.close();
  });
  modalForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (await submitLead(modalForm)) {
      $('.modal__form', modalForm).hidden = true;
      $('#leadOk').hidden = false;
      modalForm.reset();
    }
  });

  // sahifa ichidagi formalar
  $$('[data-leadform]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (await submitLead(form)) {
        form.reset();
        $('.iform__ok', form).hidden = false;
        setTimeout(() => { const ok = $('.iform__ok', form); if (ok) ok.hidden = true; }, 9000);
      }
    });
  });

  /* ---------- bosh sahifadagi qidiruv ---------- */
  const sf = $('#searchForm');
  if (sf) {
    $('#swapBtn')?.addEventListener('click', () => {
      const a = sf.elements.from, b = sf.elements.to;
      [a.value, b.value] = [b.value, a.value];
    });
    sf.addEventListener('submit', (e) => {
      e.preventDefault();
      const from = sf.elements.from.value.trim();
      const to = sf.elements.to.value.trim();
      const date = sf.elements.date.value;
      $$('.sf', sf).forEach((f) => f.classList.remove('bad'));
      if (!from || !to) {
        if (!from) sf.elements.from.closest('.sf').classList.add('bad');
        if (!to) sf.elements.to.closest('.sf').classList.add('bad');
        (!from ? sf.elements.from : sf.elements.to).focus();
        return;
      }
      const subject = `${from} → ${to}` + (date ? ` (${date.split('-').reverse().join('.')})` : '');
      openLead({ source: 'callback', subject });
    });
  }
  /* ---------- onlayn bron: "Chipta qidirish" va qidiruv vidjeti (Nemo Travel) ---------- */
  const METRO = ['MOW', 'LON', 'PAR', 'NYC', 'MIL', 'ROM', 'TYO', 'SEL', 'BJS', 'SHA', 'OSA', 'WAS', 'CHI', 'STO', 'BUH', 'SAO', 'RIO', 'BUE', 'YTO', 'YMQ', 'JKT', 'BER'];
  const bookBase = String(cfg.booking || '').replace(/\/+$/, '');
  const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const buildUrl = (from, to, iso) => {
    if (!/^https?:\/\//.test(bookBase) || !/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to) || !iso) return null;
    const p = (c) => (METRO.includes(c) ? 'c' : 'a');
    return bookBase + '/results/' + p(from) + from + p(to) + to + iso.replace(/-/g, '') + 'ADT1-class=Economy';
  };
  $$('form[data-sc]').forEach((form) => {
    const input = $('input', form), btn = $('button[type=submit]', form);
    input.min = today();
    const sync = () => { btn.disabled = !(input.value && input.value >= today()); };
    input.addEventListener('input', sync);
    input.addEventListener('change', sync);
    input.addEventListener('click', () => { if (input.showPicker) { try { input.showPicker(); } catch {} } });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      sync();
      if (btn.disabled) { input.focus(); return; }
      const url = buildUrl(form.dataset.from, form.dataset.to, input.value);
      if (!url) return;
      if (window.ym && cfg.ym) { try { window.ym(cfg.ym, 'reachGoal', 'search'); } catch {} }
      const w = window.open(url, '_blank');
      if (w) { try { w.opener = null; } catch {} } else location.href = url;
    });
  });

  // bron markazi: tablar (onlayn qidiruv / ariza)
  const showTab = (name) => {
    $$('[data-btab]').forEach((b) => b.classList.toggle('on', b.dataset.btab === name));
    $$('[data-bpanel]').forEach((pn) => { pn.hidden = pn.dataset.bpanel !== name; });
    const f = $('#searchForm'); if (f) f.hidden = false;
  };
  $$('[data-btab]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.btab)));

  const nemo = $('#nemo-root');
  if (nemo) {
    const NEMO = 'https://cdn.nemo.travel/search-form/v2.5.22/';
    let settled = false;
    const fallback = () => { if (settled) return; settled = true; showTab('request'); const tb = $('[data-btab=online]'); if (tb) tb.hidden = true; };
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = NEMO + 'flights.search.widget.min.css';
    document.head.appendChild(link);
    const timer = setTimeout(fallback, 12000);
    const sc = document.createElement('script');
    sc.src = NEMO + 'flights.search.widget.min.js';
    sc.async = true;
    sc.onerror = () => { clearTimeout(timer); fallback(); };
    sc.onload = () => {
      const W = window.FlightsSearchWidget;
      if (!W || typeof W.init !== 'function') { clearTimeout(timer); return fallback(); }
      const mount = document.createElement('div');
      mount.className = 'swidget__mount';
      nemo.appendChild(mount);
      const ready = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const sk = $('[data-skel]', nemo);
        if (sk) sk.remove();
        nemo.classList.add('is-ready');
        nemo.removeAttribute('aria-busy');
      };
      // mobil oynalar (yo'lovchilar, sana...) ochilganda menyu va pastki panel ularni yopmasin
      const watchOverlay = () => {
        const vis = [...mount.querySelectorAll('.widget-ui-mobile__header')].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; });
        document.body.classList.toggle('nemo-open', vis);
      };
      let raf = 0;
      new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(watchOverlay); }).observe(mount, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] });
      try { W.init({ nemoURL: nemo.dataset.base, rootElement: mount, locale: nemo.dataset.locale }); } catch { clearTimeout(timer); return fallback(); }

      /* vidjet faqat ru/en/kk biladi: uz/ar uchun matnlarni DOM darajasida tarjima qilamiz */
      const NTR = (cfg && cfg.ntr) || null;
      if (NTR) {
        const rePax = cfg.lang === 'uz'
          ? [[/^(\d+)\s*пассажир\S*,?\s*(эконом|бизнес)\s*класс$/i, (m) => `${m[1]} yo‘lovchi, ${/эконом/i.test(m[2]) ? 'ekonom' : 'biznes'} klass`],
             [/^Искать\s*±\s*(\d+)\s*\S+$/i, (m) => `± ${m[1]} kun qidirish`]]
          : [[/^(\d+)\s*Passengers?,?\s*(economy|business)\s*class$/i, (m) => `${m[1]} ${Number(m[1]) === 1 ? 'راكب' : 'ركاب'}، ${/economy/i.test(m[2]) ? 'الدرجة السياحية' : 'درجة الأعمال'}`],
             [/^Flexible\s*(\d+)\s*\S+$/i, (m) => `مرونة ± ${m[1]} أيام`]];
        const tx = (str) => {
          const raw = String(str), core = raw.trim();
          if (!core) return raw;
          let out = NTR[core];
          if (out == null) for (const [re, fn] of rePax) { const m = core.match(re); if (m) { out = fn(m); break; } }
          if (out == null) { // "Mon, 15 ..." kabi aralash matn: so'zma-so'z
            const w = core.replace(/[A-Za-zА-Яа-яЁё]+/g, (x) => NTR[x] ?? x);
            if (w !== core) out = w;
          }
          return out == null ? raw : raw.replace(core, out);
        };
        let busy = false;
        const walk = (root) => {
          const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          let n;
          while ((n = it.nextNode())) { const v = tx(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
          root.querySelectorAll('[placeholder],[aria-label],[title],[alt]').forEach((el) => {
            for (const a of ['placeholder', 'aria-label', 'title', 'alt']) { const v = el.getAttribute(a); if (v) { const t2 = tx(v); if (t2 !== v) el.setAttribute(a, t2); } }
          });
          root.querySelectorAll('input[type=button],input[type=submit]').forEach((el) => { const t2 = tx(el.value); if (t2 !== el.value) el.value = t2; });
        };
        const run = () => { if (busy) return; busy = true; try { walk(mount); } finally { busy = false; } };
        new MutationObserver(run).observe(mount, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title', 'value'] });
        run();
        if (cfg.lang === 'ar') mount.setAttribute("dir", "ltr");
      }
      if (mount.childNodes.length) ready();
      else {
        const mo = new MutationObserver(() => { if (mount.childNodes.length) { mo.disconnect(); ready(); } });
        mo.observe(mount, { childList: true, subtree: true });
      }
    };
    document.body.appendChild(sc);
  }

  /* ---------- Yandex Metrika maqsadlari ---------- */
  const goal = (n) => { if (window.ym && cfg.ym) { try { window.ym(cfg.ym, 'reachGoal', n); } catch {} } };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    const h = a.getAttribute('href') || '';
    if (h.startsWith('tel:')) goal('call');
    else if (/t\.me|telegram/i.test(h)) goal('telegram');
    else if (/wa\.me|whatsapp/i.test(h)) goal('whatsapp');
    else if (a.classList.contains('btn--gold') && a.target === '_blank') goal('buy');
  });

  /* ---------- cookie xabari ---------- */
  const ck = $('#cookie');
  try {
    if (ck && !localStorage.getItem('ua_cookie')) {
      ck.hidden = false;
      $('#cookieOk').addEventListener('click', () => { ck.hidden = true; try { localStorage.setItem('ua_cookie', '1'); } catch {} });
    }
  } catch {}

  /* ---------- PWA: service worker ---------- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }

  /* ---------- Telegram Mini App ---------- */
  if (/tgWebApp/i.test(location.hash + location.search) || /Telegram/i.test(navigator.userAgent)) {
    const tg = document.createElement('script');
    tg.src = 'https://telegram.org/js/telegram-web-app.js';
    tg.onload = () => {
      const w = window.Telegram && window.Telegram.WebApp;
      if (!w) return;
      try { w.ready(); w.expand(); w.setHeaderColor('#0b3c8c'); document.documentElement.classList.add('in-tg'); } catch {}
    };
    document.head.appendChild(tg);
  }
})();
