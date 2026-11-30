// ====== KATEGORIYA VA MAHSULOTLAR ======
// Yangi mahsulot qo'shish: PRODUCTS ga bitta qator qo'shing (cat — kategoriya id'si).
// Mahsulotsiz kategoriya "Tez orada" bo'lib ko'rinadi. img — public/img/ ichidagi fayl, bo'lmasa emoji.
export const CATEGORIES = [
  { id: 'oil', name: "Yog'", icon: '🛢️', c: ['#f6c453', '#e08a1e'] },
  { id: 'drink', name: 'Ichimlik', icon: '🧃', c: ['#ff9a8b', '#e5484d'] },
  { id: 'sweet', name: 'Shirinlik', icon: '🍫', c: ['#b07a5b', '#6b3f2a'] },
  { id: 'bread', name: 'Non', icon: '🥐', c: ['#f3b36b', '#c9772b'] },
  { id: 'grocery', name: 'Un va yormalar', icon: '🌾', c: ['#e7d08a', '#b8923a'] },
  { id: 'dairy', name: 'Sut mahsulotlari', icon: '🥛', c: ['#bcd7f5', '#6a9bd8'] },
  { id: 'meat', name: "Go'sht", icon: '🥩', c: ['#f08a8a', '#b8323a'] },
  { id: 'fruit', name: 'Meva-sabzavot', icon: '🍎', c: ['#9be08a', '#3f9b3a'] },
  { id: 'tea', name: 'Choy va qahva', icon: '☕', c: ['#c9a27a', '#7a4f2b'] },
  { id: 'home', name: 'Maishiy kimyo', icon: '🧴', c: ['#8fd3f4', '#3a8fd1'] },
];

export const PRODUCTS = [
  { id: 1, cat: 'oil', name: "Donya paxta yog'i", desc: "Paxta moyi, dezodoratsiyalangan (hidsiz). Katta 5 litrlik qadoq — oila uchun tejamkor.", size: '5 litr', price: 105000, img: 'yog.jpg', hit: true },
  { id: 2, cat: 'drink', name: 'Bliss Classic — nozik shaftoli', desc: 'Shaftoli sharbati, yorqin ta’m. Agromir.', size: 'Karton qadoq', price: 15000, img: 'bliss.jpg' },
  { id: 3, cat: 'sweet', name: 'Alpen Gold Blueberry Yogurt', desc: 'Sutli shokolad: ko‘kbarg va yogurt to‘ldirmasi bilan.', size: 'Plitka', price: 15000, img: 'alpen.jpg', hit: true },
  { id: 4, cat: 'sweet', name: 'Vafli', desc: 'Mo‘rt va mazali vafli — choy bilan juda yoqimli.', size: 'Qadoq', price: 13000, img: 'vafli.svg', emoji: '🧇' },
  { id: 5, cat: 'sweet', name: 'Bon-bon (konfet)', desc: 'Shirin konfetlar.', size: 'Qadoq', price: 12000, img: 'bonbon.svg', emoji: '🍬' },
  { id: 6, cat: 'bread', name: 'Bulochka', desc: 'Kunjutli, shokolad naqshli yumshoq bulochkalar. Yangi pishirilgan.', size: '4 dona', price: 15000, img: 'bulochka.jpg', isNew: true },
];
