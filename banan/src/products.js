// ====== MAHSULOTLAR ======
// Har bir mahsulotda `opts` — sotib olish variantlari: { label, price } (so'mda).
// Narxlarni shu yerda o'zgartiring. `note` — qo'shimcha izoh (kg narxi va h.k.).
export const DEFAULT_CATEGORIES = [
  { id: 'apple', name: 'Olma va nok', icon: '🍎' },
  { id: 'citrus', name: 'Sitrus', icon: '🍊' },
  { id: 'tropic', name: 'Tropik', icon: '🥑' },
];

export const DEFAULT_PRODUCTS = [
  { id: 'olma-aaa', cat: 'apple', name: 'Olma AAA', img: 'olma-aaa.jpg', badge: 'Hit',
    desc: 'Yirik, sershira qizil olma. Quti 14 kg.', note: '≈ 17 000 so\'m/kg',
    opts: [{ label: 'Quti · 14 kg', price: 220000 }] },
  { id: 'mandarin-nur', cat: 'citrus', name: 'Mandarin NUR', img: 'mandarin-nur.jpg', badge: 'Hit',
    desc: 'Shirin, yangi uzilgan mandarin.',
    opts: [{ label: 'Quti', price: 165000 }] },
  { id: 'mandarin-eysabeg', cat: 'citrus', name: 'Mandarin Eysa Beg', img: 'mandarin-eysabeg.jpg',
    desc: 'Shirin, yangi uzilgan mandarin.',
    opts: [{ label: 'Quti', price: 170000 }] },
  { id: 'apelsin', cat: 'citrus', name: 'Apelsin', img: 'apelsin.jpg', badge: 'Yangi',
    desc: 'Yangi ekran apelsin — kilolab sotiladi.',
    opts: [{ label: '1 kg', price: 20000 }] },
  { id: 'kok-nok', cat: 'apple', name: "Ko'k nok", img: 'kok-nok.jpg', badge: 'Yangi',
    desc: 'Juda yirik ko\'k nok. Quti ichida 15 kg toza mahsulot.', note: '13 300 so\'m/kg',
    opts: [{ label: 'Quti · 15 kg', price: 200000 }] },
  { id: 'mandarin-yalpiz', cat: 'citrus', name: 'Mandarin (yalpiz barglik)', img: 'mandarin-yalpiz.jpg', badge: 'Yangi',
    desc: 'Yalpiz bargli mandarin. Quti ichida 6 kg toza mahsulot.', note: '26 600 so\'m/kg',
    opts: [{ label: 'Quti · 6 kg', price: 160000 }] },
  { id: 'olma-nok', cat: 'apple', name: 'Yangi olma nok', img: 'olma-nok.jpg', badge: 'Yangi',
    desc: 'Juda sifatli sariq olma nok.', note: '14 500 so\'m/kg',
    opts: [{ label: 'Quti', price: 220000 }] },
  { id: 'dragon', cat: 'tropic', name: 'Dragon (ajdaho mevasi)', img: 'dragon.jpg',
    desc: 'Pitaya — qizil po\'st, shirin mag\'iz. Quti ≈ 24 dona.',
    opts: [{ label: 'Quti', price: 600000 }, { label: '1 dona', price: 25000 }] },
  { id: 'kivi', cat: 'tropic', name: 'Kivi', img: 'kivi.jpg',
    desc: 'Qizil korzinkali kivi — kilolab sotiladi.',
    opts: [{ label: '1 kg', price: 16000 }] },
  { id: 'avokado', cat: 'tropic', name: 'Avokado', img: 'avokado.jpg',
    desc: 'Yirik, yog\'li avokado. Quti ≈ 20 dona.',
    opts: [{ label: 'Quti', price: 400000 }, { label: '1 dona', price: 20000 }] },
  { id: 'marakuya', cat: 'tropic', name: 'Marakuya', img: 'marakuya.jpg',
    desc: 'Xushbo\'y marakuya (passion fruit), pochkalarda. Quti ≈ 10 pochka.',
    opts: [{ label: 'Quti', price: 150000 }, { label: '1 pochka', price: 15000 }] },
];

export const DEFAULT_CATALOG = { categories: DEFAULT_CATEGORIES, products: DEFAULT_PRODUCTS };
