// ====== MENYU ======
// price — so'mda. hidden: true — menyuda ko'rinmaydi (narxni qo'ygach hidden ni olib tashlang).
// img — bitta fayl yoki bir nechta (rasmlar public/img papkada).
export const CATEGORIES = [
  { id: 'salat', name: 'Salatlar', icon: '🥗' },
  { id: 'issiq', name: 'Issiq taomlar', icon: '🍖' },
  { id: 'gazak', name: 'Manti va gazaklar', icon: '🥟' },
  { id: 'ichimlik', name: 'Ichimliklar', icon: '🥤' },
];

export const ITEMS = [
  // --- Salatlar ---
  { id: 'achchiq-chuchuk', cat: 'salat', name: 'Achchiq-chuchuk', desc: 'Pomidor, bodring va piyozdan tayyorlangan yengil, sersuv salat.', size: '1 porsiya', price: 21000, img: 'achchiq-chuchuk.jpg' },
  { id: 'vostochniy', cat: 'salat', name: 'Vostochniy', desc: 'Yangi yashil barglar va go‘sht bilan sharqona salat.', size: '1 porsiya', price: 25000, img: 'vostochniy.jpg' },
  { id: 'oumarovs', cat: 'salat', name: 'O‘umarovs salati', desc: 'Til, qo‘ziqorin, ruccola, pomidor va tuzlangan bodring bilan.', size: '1 porsiya', price: 40000, img: 'til-salat.jpg', hit: true },
  { id: 'salat-chips', cat: 'salat', name: 'Tovuqli salat', desc: 'Tovuq go‘shti, mayonez va qovurilgan kartoshka somoncha.', size: '1 porsiya', price: 0, img: 'salat-chips.jpg', hidden: true },
  { id: 'salat-pishloq', cat: 'salat', name: 'Pishloqli salat', desc: 'Go‘sht, pishloq va ko‘kat bilan to‘yimli salat.', size: '1 porsiya', price: 0, img: 'salat-pishloq.jpg', hidden: true },

  // --- Issiq taomlar ---
  { id: 'sazan', cat: 'issiq', name: 'Sazan', desc: 'Qarsildoq qilib qovurilgan butun sazan baliq, pomidor bilan.', size: '1 porsiya', price: 110000, img: 'sazan.jpg', hit: true },
  { id: 'chuponcha', cat: 'issiq', name: 'Chuponcha', desc: 'Qovurilgan qo‘y qovurg‘asi, fri kartoshka va yangi sabzavotlar bilan.', size: '1 porsiya', price: 250000, img: 'chuponcha.jpg', hit: true },
  { id: 'kofte', cat: 'issiq', name: 'Kofte', desc: 'Grilda pishirilgan sersuv kofte, fri kartoshka va ruccola bilan.', size: '3 dona', price: 65000, img: 'kofte.jpg' },
  { id: 'shor-kabob', cat: 'issiq', name: 'Shor kabob', desc: 'Mazali qovurilgan go‘sht, kartoshka, piyoz va yangi sabzavotlar bilan.', size: '1 porsiya', price: 70000, img: ['jigar-1.jpg', 'jigar-2.jpg', 'jigar-3.jpg'], isNew: true },
  { id: 'suyak-shorva', cat: 'issiq', name: 'Suyak sho‘rva', desc: 'Quyuq go‘sht bulyoni va ilikli suyak, limon va achchiq qalampir bilan.', size: '1 porsiya', price: 0, img: 'suyak-shorva.jpg', hidden: true },
  { id: 'kazi', cat: 'issiq', name: 'Qazi', desc: 'Piyoz va ko‘kat bilan.', size: '3 dona', price: 0, img: 'kazi.jpg', hidden: true },

  // --- Manti va gazaklar ---
  { id: 'qovurma-manti', cat: 'gazak', name: 'Qovurma manti', desc: 'Qarsildoq qovurilgan manti, chili sous bilan. Narxi 1 dona uchun.', size: '1 dona', price: 14000, img: 'qovurma-manti.jpg', hit: true },

  // --- Ichimliklar (narx va nomlarni to‘ldiring) ---
  { id: 'choy', cat: 'ichimlik', name: 'Choy', desc: 'Qora yoki ko‘k choy, choynakda.', size: '1 choynak', price: 0, img: '', hidden: true },
  { id: 'kola', cat: 'ichimlik', name: 'Gazli ichimlik', desc: 'Sovuq gazli ichimlik.', size: '0.5 l', price: 0, img: '', hidden: true },
  { id: 'suv', cat: 'ichimlik', name: 'Mineral suv', desc: '', size: '0.5 l', price: 0, img: '', hidden: true },
];

export const VISIBLE = ITEMS.filter((i) => !i.hidden && i.price > 0);
