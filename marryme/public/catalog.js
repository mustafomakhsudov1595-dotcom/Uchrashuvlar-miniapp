// Marry Me xizmatlari va narxlari (USD). Server ham, mini ilova ham SHU faylni ishlatadi,
// shuning uchun narx har doim serverda qayta hisoblanadi (mijoz narxni soxtalashtira olmaydi).

export const PHONE = '+998991906699';
export const PHONE_RAW = '998991906699';

export const CATALOG = [
  {
    key: 'location', group: 'place', title: 'Marry Me joyi (lokatsiya)', icon: '📍', type: 'single',
    hint: 'Toshkentda 300$ dan, shahar tashqarisida 400$ dan boshlanadi. Aniq narxni administrator tasdiqlaydi',
    options: [
      { id: 'tashkent', label: 'Toshkent shahrida', price: 300, from: true },
      { id: 'outside', label: 'Shahar tashqarisida', price: 400, from: true },
      { id: 'own', label: 'O‘z joyim bor', price: 0 },
    ],
  },
  {
    key: 'decor', group: 'place', title: 'Oformleniya (bezak)', icon: '🌹', type: 'single',
    options: [
      { id: 'd1', label: 'Oformleniya — 1-paket', price: 400 },
      { id: 'd2', label: 'Oformleniya — 2-paket', price: 500 },
      { id: 'd3', label: 'Oformleniya — 3-paket', price: 700 },
      { id: 'd4', label: 'Oformleniya — 4-paket', price: 1000 },
      { id: 'd5', label: 'Oformleniya — 5-paket (premium)', price: 1500 },
    ],
  },
  {
    key: 'photo', group: 'media', title: 'Fotograf', icon: '📷', type: 'single',
    options: [
      { id: 'p1', label: 'Fotograf — Standart', price: 100 },
      { id: 'p2', label: 'Fotograf — Pro', price: 150 },
      { id: 'p3', label: 'Fotograf — Premium', price: 200 },
    ],
  },
  {
    key: 'video', group: 'media', title: 'Videograf', icon: '🎬', type: 'single',
    options: [
      { id: 'v1', label: 'Videograf — Standart', price: 200 },
      { id: 'v2', label: 'Videograf — Pro', price: 250 },
      { id: 'v3', label: 'Videograf — Premium', price: 300 },
    ],
  },
  {
    key: 'drone', group: 'media', title: 'Dron (havodan suratga olish)', icon: '🚁', type: 'toggle',
    price: 500, label: 'Dron',
  },
  {
    key: 'violin', group: 'music', title: 'Skripka (jonli musiqa)', icon: '🎻', type: 'qty',
    unit: 50, unitLabel: 'donasi', max: 10, label: 'Skripka',
    hint: '1 donasi — 50$',
  },
  {
    key: 'fireworks', group: 'fx', title: 'Salyut', icon: '🎆', type: 'single',
    options: [
      { id: 's1', label: 'Salyut — kichik', price: 60 },
      { id: 's2', label: 'Salyut — o‘rta', price: 100 },
      { id: 's3', label: 'Salyut — katta', price: 200 },
    ],
  },
  {
    key: 'lights', group: 'fx', title: 'Svet effektlar', icon: '✨', type: 'single',
    options: [
      { id: 'l1', label: 'Svet — 1-paket', price: 400 },
      { id: 'l2', label: 'Svet — 2-paket', price: 500 },
      { id: 'l3', label: 'Svet — 3-paket', price: 700 },
      { id: 'l4', label: 'Svet — 4-paket', price: 1000 },
    ],
  },
  {
    key: 'sound', group: 'music', title: 'Ovoz kuchaytirgich (kalonka, apparatura)', icon: '🔊', type: 'toggle',
    price: 400, from: true, label: 'Ovoz apparaturasi',
    hint: '400$ dan boshlanadi',
  },
  {
    key: 'singers', group: 'music', title: 'Estrada xonandalari', icon: '🎤', type: 'multi',
    hint: 'Xonanda narxi kelishiladi — administrator siz bilan bog‘lanadi',
    options: [
      { id: 'izzat', label: 'Izzat Shukurov', price: 0, negotiable: true },
      { id: 'shahriyor', label: 'Shahriyor', price: 0, negotiable: true },
      { id: 'shohruxhon', label: 'Shohruxhon', price: 0, negotiable: true },
      { id: 'milena', label: 'Milena Madmusayeva', price: 0, negotiable: true },
      { id: 'lola', label: 'Lola', price: 0, negotiable: true },
      { id: 'rayhon', label: 'Rayhon', price: 0, negotiable: true },
    ],
  },
];

// Kategoriyalar (mini ilovadagi tablar)
export const GROUPS = [
  { id: 'place', title: 'Joy va bezak', icon: '💐', sub: 'Lokatsiya va oformleniya' },
  { id: 'media', title: 'Foto va video', icon: '📸', sub: 'Eng go‘zal lahzalar' },
  { id: 'music', title: 'Musiqa', icon: '🎻', sub: 'Skripka, xonanda, ovoz' },
  { id: 'fx', title: 'Effektlar', icon: '🎆', sub: 'Salyut va svet shou' },
];

// Tayyor to'plamlar (bir bosishda tanlanadi, keyin o'zgartirish mumkin)
export const PACKAGES = [
  { id: 'classic', name: 'Klassik', tag: 'Boshlash uchun', icon: '🤍', sel: { location: 'tashkent', decor: 'd1', photo: 'p1', violin: 1 } },
  { id: 'romantic', name: 'Romantik', tag: 'Eng ommabop', icon: '💖', hot: true, sel: { location: 'tashkent', decor: 'd3', photo: 'p2', video: 'v2', violin: 2, fireworks: 's2', lights: 'l1' } },
  { id: 'lux', name: 'Lux', tag: 'To‘liq premium', icon: '👑', sel: { location: 'tashkent', decor: 'd5', photo: 'p3', video: 'v3', drone: true, violin: 4, fireworks: 's3', lights: 'l4', sound: true } },
];

/** selection -> { items:[{key,label,amount,from?,negotiable?}], total, hasFrom, hasNegotiable } */
export function computePrice(sel, catalog = CATALOG) {
  const items = [];
  sel = sel && typeof sel === 'object' ? sel : {};
  for (const c of catalog) {
    if (c.hidden) continue;
    const v = sel[c.key];
    if (c.type === 'single') {
      const o = c.options.find((x) => x.id === v);
      if (o) items.push({ key: c.key, label: o.label, amount: o.price, from: !!o.from, negotiable: !!o.negotiable });
    } else if (c.type === 'toggle') {
      if (v === true) items.push({ key: c.key, label: c.label, amount: c.negotiable ? 0 : c.price, from: !!c.from, negotiable: !!c.negotiable });
    } else if (c.type === 'qty') {
      const n = Math.min(c.max, Math.max(0, Math.floor(Number(v) || 0)));
      if (n > 0) items.push({ key: c.key, label: `${c.label} × ${n} ${c.unitLabel}`, amount: n * c.unit });
    } else if (c.type === 'multi') {
      const ids = Array.isArray(v) ? [...new Set(v)] : [];
      for (const o of c.options) {
        if (ids.includes(o.id)) items.push({ key: c.key, label: o.label, amount: o.negotiable ? 0 : o.price, from: !!o.from, negotiable: !!o.negotiable });
      }
    }
  }
  return {
    items,
    total: items.reduce((s, i) => s + i.amount, 0),
    hasFrom: items.some((i) => i.from),
    hasNegotiable: items.some((i) => i.negotiable),
  };
}

/** Admin yuborgan katalogni tekshiradi va tozalaydi (null = noto'g'ri). */
export function sanitizeCatalog(input) {
  if (!Array.isArray(input) || input.length > 40) return null;
  const txt = (v, n) => String(v ?? '').trim().slice(0, n);
  const num = (v, max = 1e6) => Math.min(max, Math.max(0, Math.round(Number(v) || 0)));
  const gids = GROUPS.map((g) => g.id);
  const seen = new Set();
  const out = [];
  for (const c of input) {
    if (!c || typeof c !== 'object') return null;
    const key = txt(c.key, 24);
    if (!/^[a-z0-9_]{1,24}$/.test(key) || seen.has(key)) return null;
    seen.add(key);
    if (!['single', 'toggle', 'qty', 'multi'].includes(c.type)) return null;
    const title = txt(c.title, 80);
    if (!title) return null;
    const r = { key, group: gids.includes(c.group) ? c.group : gids[0], title, icon: txt(c.icon, 4) || '⭐', type: c.type, hidden: !!c.hidden };
    if (txt(c.hint, 200)) r.hint = txt(c.hint, 200);
    if (c.type === 'single' || c.type === 'multi') {
      if (!Array.isArray(c.options) || c.options.length > 30) return null;
      const ids = new Set();
      r.options = c.options.map((o) => {
        const id = /^[a-z0-9_]{1,24}$/.test(String(o?.id)) && !ids.has(o.id) ? o.id : 'o' + Math.random().toString(36).slice(2, 9);
        ids.add(id);
        const neg = !!o?.negotiable;
        return { id, label: txt(o?.label, 80) || 'Variant', price: neg ? 0 : num(o?.price), ...(o?.from ? { from: true } : {}), ...(neg ? { negotiable: true } : {}) };
      });
    } else if (c.type === 'toggle') {
      r.label = txt(c.label, 80) || title; r.price = c.negotiable ? 0 : num(c.price); if (c.from) r.from = true; if (c.negotiable) r.negotiable = true;
    } else {
      r.label = txt(c.label, 80) || title; r.unit = num(c.unit); r.unitLabel = txt(c.unitLabel, 20) || 'dona'; r.max = Math.max(1, num(c.max, 100) || 10);
    }
    out.push(r);
  }
  return out;
}
