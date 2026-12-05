/* Million Parfums — mavzu tizimi. Mini ilova va admin paneli shu faylni ishlatadi.
   Mavzular: noir (qora), sut (krem), forest (o'rmon), auto (Telegram/tizim rejimiga ko'ra), custom (admin ranglari). */
(function () {
  var KEY = 'mp_theme', CFG = 'mp_themecfg', root = document.documentElement;
  var PRESETS = ['bordo', 'mis', 'noir', 'sut', 'forest'];
  var NAMES = { auto: 'Avto', bordo: 'Bordo', mis: 'Krem', noir: 'Qora', sut: 'Sut', forest: "O'rmon", custom: 'Maxsus' };
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
  function cfg() { try { return JSON.parse(ls(CFG) || '{}') || {}; } catch (e) { return {}; } }
  function system() {
    var tg = window.Telegram && window.Telegram.WebApp;
    if (tg && tg.colorScheme) return tg.colorScheme === 'dark' ? 'noir' : 'bordo';
    return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'noir' : 'bordo';
  }
  /* ---- rang yordamchilari ---- */
  function hex2rgb(h) { h = String(h || '').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16); return isNaN(n) || h.length !== 6 ? null : [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgb2hex(r) { return '#' + r.map(function (v) { return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); }).join(''); }
  function mix(a, b, t) { var x = hex2rgb(a), y = hex2rgb(b); if (!x || !y) return a; return rgb2hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]); }
  function lum(h) { var c = hex2rgb(h); if (!c) return 0; var f = function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); }
  function readable(bg) { return lum(bg) > .45 ? '#14100b' : '#f6f1e4'; }
  function trip(h) { var c = hex2rgb(h); return c ? c.join(',') : '0,0,0'; }
  /* ---- maxsus palitradan barcha tokenlar ---- */
  function build(bg, ink, acc) {
    var dark = lum(bg) < .3, fill = dark ? acc : ink, onFill = readable(fill), card = dark ? mix(bg, '#ffffff', .06) : mix(bg, '#ffffff', .55);
    var heroBase = dark ? mix(bg, acc, .12) : mix('#14100b', acc, .12);
    return {
      '--bg': bg, '--bgrgb': trip(bg), '--card': card, '--cardrgb': trip(card), '--plate': dark ? mix(ink, bg, .08) : card, '--plate2': dark ? mix(ink, bg, .2) : mix(bg, ink, .06),
      '--ink': ink, '--ink2': mix(ink, bg, .22), '--mut': mix(ink, bg, .5), '--hair': mix(bg, ink, dark ? .16 : .2),
      '--g': fill, '--g2': mix(fill, bg, .25), '--gl': mix(bg, ink, .08), '--gl2': mix(bg, ink, .16), '--onG': onFill, '--onD': '#f4efe2',
      '--sand': acc, '--sandrgb': trip(acc), '--onSand': readable(acc), '--acc': dark ? acc : mix(acc, '#000000', .12), '--head': ink,
      '--logo': ink, '--logoOn': '#f4efe2', '--ctaBg': acc, '--ctaTx': readable(acc),
      '--hero1': heroBase, '--hero2': mix(heroBase, '#000000', .35), '--hero3': mix(heroBase, '#000000', .6), '--heroArt1': mix(heroBase, '#000000', .2), '--heroArt2': mix(heroBase, acc, .12), '--dim': '#c7c0ab',
      '--navbg': 'rgba(' + trip(mix(heroBase, '#000000', .4)) + ',.97)', '--navc': mix(heroBase, '#000000', .5), '--navdim': 'rgba(244,239,226,.58)', '--navOn': '#f4efe2', '--navPill': 'rgba(255,255,255,.1)', '--navBd': 'transparent', '--foot1': heroBase, '--foot2': mix(heroBase, '#000000', .45),
      '--splash': mix(heroBase, '#000000', .55), '--glowrgb': trip(acc), '--sweep': 'rgba(255,230,200,.95)', '--shrgb': dark ? '0,0,0' : trip(ink)
    };
  }
  var CUSTOM_KEYS = [];
  function clearInline() { CUSTOM_KEYS.forEach(function (k) { root.style.removeProperty(k); }); CUSTOM_KEYS = []; }
  function setVars(o) { Object.keys(o).forEach(function (k) { root.style.setProperty(k, o[k]); CUSTOM_KEYS.push(k); }); }
  function applyAccent(name, accent) {
    var a = hex2rgb(accent) ? accent : null; if (!a) return;
    var v = { '--acc': name === 'sut' ? mix(a, '#000000', .1) : a, '--sand': a, '--sandrgb': trip(a), '--onSand': readable(a), '--ctaBg': a, '--ctaTx': readable(a), '--glowrgb': trip(a) };
    if (name === 'noir') { v['--g'] = a; v['--g2'] = mix(a, '#ffffff', .15); v['--onG'] = readable(a); }
    if (name === 'forest') { v['--acc'] = a; }
    setVars(v);
  }
  function chosen() {
    var c = cfg(), user = c.allow === false ? '' : (ls(KEY) || '');
    return user || c.def || 'auto';
  }
  function resolve(choice) {
    var c = cfg();
    if (choice === 'custom') return c.custom && hex2rgb(c.custom.bg) && hex2rgb(c.custom.ink) && hex2rgb(c.custom.acc) ? 'custom' : system();
    if (choice === 'auto') return system();
    return PRESETS.indexOf(choice) >= 0 ? choice : system();
  }
  var current = '';
  function apply(choice, soft) {
    var c = cfg(), name = resolve(choice || chosen());
    if (soft) { root.classList.add('theme-fade'); setTimeout(function () { root.classList.remove('theme-fade'); }, 450); }
    clearInline();
    if (name === 'custom') { root.dataset.theme = lum(c.custom.bg) < .3 ? 'noir' : 'sut'; setVars(build(c.custom.bg, c.custom.ink, c.custom.acc)); }
    else { root.dataset.theme = name; if (c.accent) applyAccent(name, c.accent); }
    current = name;
    var bg = getComputedStyle(root).getPropertyValue('--bg').trim() || '#0d0c0a';
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', bg);
    var tg = window.Telegram && window.Telegram.WebApp;
    try { if (tg) { tg.setHeaderColor && tg.setHeaderColor(bg); tg.setBackgroundColor && tg.setBackgroundColor(bg); tg.setBottomBarColor && tg.setBottomBarColor(bg); } } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('themechange', { detail: { name: name, choice: choice || chosen() } })); } catch (e) {}
    return name;
  }
  window.Theme = {
    names: NAMES, presets: PRESETS,
    apply: apply, current: function () { return current; }, choice: chosen,
    set: function (choice) { ls(KEY, choice); return apply(choice, true); },
    reset: function () { ls(KEY, null); return apply(undefined, true); },
    toggle: function () { var n = current === 'noir' ? 'bordo' : 'noir'; return window.Theme.set(n); },
    config: function () { return cfg(); },
    setConfig: function (conf) { ls(CFG, JSON.stringify(conf || {})); return apply(undefined, true); },
    preview: function (conf, choice) { var old = cfg(); ls(CFG, JSON.stringify(conf || {})); var n = apply(choice || (conf && conf.def) || 'auto', true); ls(CFG, JSON.stringify(old)); return n; },
    mix: mix, lum: lum
  };
  apply();
  // Telegram yoki tizim rejimi o'zgarsa (faqat "avto" tanlangan bo'lsa)
  try { if (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.onEvent) window.Telegram.WebApp.onEvent('themeChanged', function () { if (chosen() === 'auto') apply(); }); } catch (e) {}
  try { var mq = window.matchMedia('(prefers-color-scheme: dark)'); (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(function () { if (chosen() === 'auto') apply(); }); } catch (e) {}
})();
