// Marry Me xizmatlari va narxlari (USD). Server ham, mini ilova ham SHU faylni ishlatadi,
// shuning uchun narx har doim serverda qayta hisoblanadi (mijoz narxni soxtalashtira olmaydi).

export const PHONE = '+998991906699';
export const PHONE_RAW = '998991906699';

export const CATALOG = [
  {
    key: 'location', title: 'Marry Me joyi (lokatsiya)', icon: '📍', type: 'single',
    hint: 'Narx joy turiga qarab "dan" boshlanadi — aniq narxni administrator tasdiqlaydi',
    options: [
      { id: 'tashkent', label: 'Toshkent shahrida', price: 300, from: true },
      { id: 'outside', label: 'Shahar tashqarisida', price: 400, from: true },
      { id: 'own', label: 'O‘z joyim bor', price: 0 },
    ],
  },
  {
    key: 'decor', title: 'Oformleniya (bezak)', icon: '🌹', type: 'single',
    options: [
      { id: 'd1', label: 'Oformleniya — 1-paket', price: 400 },
      { id: 'd2', label: 'Oformleniya — 2-paket', price: 500 },
      { id: 'd3', label: 'Oformleniya — 3-paket', price: 700 },
      { id: 'd4', label: 'Oformleniya — 4-paket', price: 1000 },
      { id: 'd5', label: 'Oformleniya — 5-paket (premium)', price: 1500 },
    ],
  },
  {
    key: 'photo', title: 'Fotograf', icon: '📷', type: 'single',
    options: [
      { id: 'p1', label: 'Fotograf — Standart', price: 100 },
      { id: 'p2', label: 'Fotograf — Pro', price: 150 },
      { id: 'p3', label: 'Fotograf — Premium', price: 200 },
    ],
  },
  {
    key: 'video', title: 'Videograf', icon: '🎬', type: 'single',
    options: [
      { id: 'v1', label: 'Videograf — Standart', price: 200 },
      { id: 'v2', label: 'Videograf — Pro', price: 250 },
      { id: 'v3', label: 'Videograf — Premium', price: 300 },
    ],
  },
  {
    key: 'drone', title: 'Dron (havodan suratga olish)', icon: '🚁', type: 'toggle',
    price: 500, label: 'Dron',
  },
  {
    key: 'violin', title: 'Skripka (jonli musiqa)', icon: '🎻', type: 'qty',
    unit: 50, unitLabel: 'donasi', max: 10, label: 'Skripka',
    hint: '1 donasi — 50$',
  },
  {
    key: 'fireworks', title: 'Salyut', icon: '🎆', type: 'single',
    options: [
      { id: 's1', label: 'Salyut — kichik', price: 60 },
      { id: 's2', label: 'Salyut — o‘rta', price: 100 },
      { id: 's3', label: 'Salyut — katta', price: 200 },
    ],
  },
  {
    key: 'lights', title: 'Svet effektlar', icon: '✨', type: 'single',
    options: [
      { id: 'l1', label: 'Svet — 1-paket', price: 400 },
      { id: 'l2', label: 'Svet — 2-paket', price: 500 },
      { id: 'l3', label: 'Svet — 3-paket', price: 700 },
      { id: 'l4', label: 'Svet — 4-paket', price: 1000 },
    ],
  },
  {
    key: 'sound', title: 'Ovoz kuchaytirgich (kalonka, apparatura)', icon: '🔊', type: 'toggle',
    price: 400, from: true, label: 'Ovoz apparaturasi',
    hint: '400$ dan boshlanadi',
  },
  {
    key: 'singers', title: 'Estrada xonandalari', icon: '🎤', type: 'multi',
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
  { id: 'place', title: 'Joy va bezak', icon: '💐', sub: 'Lokatsiya va oformleniya', keys: ['location', 'decor'] },
  { id: 'media', title: 'Foto va video', icon: '📸', sub: 'Eng go‘zal lahzalar', keys: ['photo', 'video', 'drone'] },
  { id: 'music', title: 'Musiqa', icon: '🎻', sub: 'Skripka, xonanda, ovoz', keys: ['violin', 'singers', 'sound'] },
  { id: 'fx', title: 'Effektlar', icon: '🎆', sub: 'Salyut va svet shou', keys: ['fireworks', 'lights'] },
];

// Tayyor to'plamlar (bir bosishda tanlanadi, keyin o'zgartirish mumkin)
export const PACKAGES = [
  { id: 'classic', name: 'Klassik', tag: 'Boshlash uchun', icon: '🤍', sel: { location: 'tashkent', decor: 'd1', photo: 'p1', violin: 1 } },
  { id: 'romantic', name: 'Romantik', tag: 'Eng ommabop', icon: '💖', hot: true, sel: { location: 'tashkent', decor: 'd3', photo: 'p2', video: 'v2', violin: 2, fireworks: 's2', lights: 'l1' } },
  { id: 'lux', name: 'Lux', tag: 'To‘liq premium', icon: '👑', sel: { location: 'tashkent', decor: 'd5', photo: 'p3', video: 'v3', drone: true, violin: 4, fireworks: 's3', lights: 'l4', sound: true } },
];

/** selection -> { items:[{key,label,amount,from?,negotiable?}], total, hasFrom, hasNegotiable } */
export function computePrice(sel) {
  const items = [];
  sel = sel && typeof sel === 'object' ? sel : {};
  for (const c of CATALOG) {
    const v = sel[c.key];
    if (c.type === 'single') {
      const o = c.options.find((x) => x.id === v);
      if (o) items.push({ key: c.key, label: o.label, amount: o.price, from: !!o.from });
    } else if (c.type === 'toggle') {
      if (v === true) items.push({ key: c.key, label: c.label, amount: c.price, from: !!c.from });
    } else if (c.type === 'qty') {
      const n = Math.min(c.max, Math.max(0, Math.floor(Number(v) || 0)));
      if (n > 0) items.push({ key: c.key, label: `${c.label} × ${n} ${c.unitLabel}`, amount: n * c.unit });
    } else if (c.type === 'multi') {
      const ids = Array.isArray(v) ? [...new Set(v)] : [];
      for (const o of c.options) {
        if (ids.includes(o.id)) items.push({ key: c.key, label: o.label, amount: 0, negotiable: true });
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
