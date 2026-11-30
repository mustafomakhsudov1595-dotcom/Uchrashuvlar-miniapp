// ====== MAHSULOTLAR ======
// price — so'mda. oldPrice — ixtiyoriy (chegirma). img — public/img/ ichidagi fayl; bo'lmasa emoji chiqadi.
export const CATEGORIES = [
  { id: 'all', name: 'Hammasi', icon: '✨' },
  { id: 'oil', name: "Yog'", icon: '🛢️' },
  { id: 'drink', name: 'Ichimlik', icon: '🧃' },
  { id: 'sweet', name: 'Shirinlik', icon: '🍫' },
  { id: 'bread', name: 'Non', icon: '🥐' },
];

export const PRODUCTS = [
  { id: 1, cat: 'oil', name: "Donya paxta yog'i", desc: "Paxta moyi, dezodoratsiyalangan (hidsiz). Katta 5 litrlik qadoq — oila uchun tejamkor.", size: '5 litr', price: 105000, img: 'yog.jpg', hit: true },
  { id: 2, cat: 'drink', name: 'Bliss Classic — nozik shaftoli', desc: 'Shaftoli sharbati, yorqin ta’m. Agromir.', size: 'Karton qadoq', price: 15000, img: 'bliss.jpg' },
  { id: 3, cat: 'sweet', name: 'Alpen Gold Blueberry Yogurt', desc: 'Sutli shokolad: ko‘kbarg va yogurt to‘ldirmasi bilan.', size: 'Plitka', price: 15000, img: 'alpen.jpg', hit: true },
  { id: 4, cat: 'sweet', name: 'Vafli', desc: 'Mo‘rt va mazali vafli — choy bilan juda yoqimli.', size: 'Qadoq', price: 13000, emoji: '🧇' },
  { id: 5, cat: 'sweet', name: 'Bon-bon (konfet)', desc: 'Shirin konfetlar.', size: 'Qadoq', price: 12000, emoji: '🍬' },
  { id: 6, cat: 'bread', name: 'Bulochka', desc: 'Kunjutli, shokolad naqshli yumshoq bulochkalar. Yangi pishirilgan.', size: '4 dona', price: 15000, img: 'bulochka.jpg', isNew: true },
];
