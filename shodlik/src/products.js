// ====== KATEGORIYA VA MAHSULOTLAR ======
// MUHIM: narxlarni BOT ORQALI o'zgartirish mumkin (admin): /narx <id> <narx>, /aksiya, /yashir, /korsat.
// confirmed: true — narxi do'kon egasi bergan; qolganlari TAXMINIY (demo) narx — albatta tekshiring!
// art: [tur, rang1, rang2, yozuv, kichik yozuv] — rasm bo'lmasa chiziladi. img — public/img/ dagi haqiqiy rasm.
export const CATEGORIES = [
  { id: 'oil', name: "Yog'", icon: '🛢️', c: ['#f6c453', '#e08a1e'] },
  { id: 'drink', name: 'Ichimlik', icon: '🧃', c: ['#ff9a8b', '#e5484d'] },
  { id: 'sweet', name: 'Shirinlik', icon: '🍫', c: ['#b07a5b', '#6b3f2a'] },
  { id: 'bread', name: 'Non', icon: '🥐', c: ['#f3b36b', '#c9772b'] },
  { id: 'grocery', name: 'Un va yorma', icon: '🌾', c: ['#e7d08a', '#b8923a'] },
  { id: 'dairy', name: 'Sut mahsuloti', icon: '🥛', c: ['#bcd7f5', '#6a9bd8'] },
  { id: 'meat', name: "Go'sht", icon: '🥩', c: ['#f08a8a', '#b8323a'] },
  { id: 'fruit', name: 'Meva-sabzavot', icon: '🍎', c: ['#9be08a', '#3f9b3a'] },
  { id: 'tea', name: 'Choy-qahva', icon: '☕', c: ['#c9a27a', '#7a4f2b'] },
  { id: 'home', name: 'Maishiy', icon: '🧴', c: ['#8fd3f4', '#3a8fd1'] },
];

const P = (id, cat, name, size, price, art, desc, f = {}) => ({ id, cat, name, size, price, art, desc, ...f });

export const PRODUCTS = [
  // --- do'kon egasi bergan (haqiqiy rasm va narx) ---
  { id: 1, cat: 'oil', name: "Donya paxta yog'i", desc: "Paxta moyi, dezodoratsiyalangan (hidsiz). Katta 5 litrlik qadoq — oila uchun tejamkor.", size: '5 litr', price: 105000, img: 'yog.jpg', hit: true, confirmed: true },
  { id: 2, cat: 'drink', name: 'Bliss Classic — nozik shaftoli', desc: 'Shaftoli sharbati, yorqin ta’m. Agromir.', size: 'Karton qadoq', price: 15000, img: 'bliss.jpg', confirmed: true },
  { id: 3, cat: 'sweet', name: 'Alpen Gold Blueberry Yogurt', desc: 'Sutli shokolad: ko‘kbarg va yogurt to‘ldirmasi bilan.', size: 'Plitka', price: 15000, img: 'alpen.jpg', hit: true, confirmed: true },
  { id: 4, cat: 'sweet', name: 'Vafli', desc: 'Mo‘rt va mazali vafli — choy bilan juda yoqimli.', size: 'Qadoq', price: 13000, img: 'vafli.svg', confirmed: true },
  { id: 5, cat: 'sweet', name: 'Bon-bon (konfet)', desc: 'Shirin konfetlar.', size: 'Qadoq', price: 12000, img: 'bonbon.svg', confirmed: true },
  { id: 6, cat: 'bread', name: 'Bulochka', desc: 'Kunjutli, shokolad naqshli yumshoq bulochkalar. Yangi pishirilgan.', size: '4 dona', price: 15000, img: 'bulochka.jpg', isNew: true, confirmed: true },

  // --- Yog' ---
  P(7, 'oil', "Kungaboqar yog'i", '1 litr', 21000, ['bottle', '#ffd84d', '#e0a30f', "Yog'", '1 L'], 'Tozalangan kungaboqar yog‘i, kundalik pazandalik uchun.', { hit: true }),
  P(8, 'oil', "Zaytun yog'i", '500 ml', 68000, ['bottle', '#9bb34a', '#5c7a1c', 'Zaytun', '500 ml'], 'Salat va yengil taomlar uchun zaytun yog‘i.'),
  // --- Ichimlik ---
  P(9, 'drink', 'Cola', '1.5 litr', 14000, ['bottle', '#3b1d12', '#150805', 'Cola', '1.5 L'], 'Sovutilgan holda ayniqsa mazali gazli ichimlik.', { hit: true }),
  P(10, 'drink', 'Apelsinli gazli ichimlik', '1.5 litr', 14000, ['bottle', '#ffa31f', '#e06a00', 'Apelsin', '1.5 L'], 'Apelsin ta’mli gazli ichimlik.'),
  P(11, 'drink', 'Limonli gazli ichimlik', '1.5 litr', 13000, ['bottle', '#c9ee54', '#7fb21c', 'Limon', '1.5 L'], 'Limon ta’mli yengil gazli ichimlik.'),
  P(12, 'drink', 'Mineral suv', '1.5 litr', 4000, ['water', '#bfe6ff', '#2f7de1', 'Suv', '1.5 L'], 'Toza ichimlik suvi.'),
  P(13, 'drink', 'Muzli choy (limon)', '1 litr', 12000, ['carton', '#ffd24d', '#e09a12', 'Choy', 'limon']  , 'Limonli muzli choy.'),
  P(14, 'drink', 'Energetik ichimlik', '0.5 litr', 12000, ['can', '#2b6df2', '#12308f', 'Energy', '0.5 L'], 'Energetik ichimlik, sovutib iching.'),
  // --- Shirinlik ---
  P(15, 'sweet', 'Sutli pechenye', '300 g', 14000, ['tin', '#e8b04a', '#b87714', 'Pechenye', '300 g'], 'Sutli, yumshoq pechenye.'),
  P(16, 'sweet', 'Shokolad plitka', '90 g', 12000, ['bar', '#6b3a22', '#3b1b0d', 'Shokolad', '90 g'], 'Sutli shokolad plitka.'),
  P(17, 'sweet', 'Marmelad', '250 g', 11000, ['jar', '#ff7a5c', '#d83c3c', 'Marmelad', '250 g'], 'Mevali marmelad.'),
  P(18, 'sweet', 'Lolipop', '1 dona', 3000, ['lolly', '#ff5c8a', '#e0245e', 'Lolipop'], 'Bolalar sevadigan yumaloq lolipop.', { isNew: true }),
  P(19, 'sweet', 'Halva', '400 g', 22000, ['cup', '#e8c26a', '#b88a1f', 'Halva', '400 g'], 'Kunjutli an’anaviy halva.'),
  // --- Non ---
  P(20, 'bread', 'Patir non', '1 dona', 5000, ['patir'], 'Tandirdek issiq patir non.', { hit: true }),
  P(21, 'bread', 'Lavash', '1 dona', 3000, ['flat'], 'Yupqa va yumshoq lavash.'),
  P(22, 'bread', 'Tost noni', '400 g', 9000, ['toast'], 'Kesilgan tost noni.'),
  P(23, 'bread', 'Baton non', '1 dona', 4500, ['loaf'], 'Yangi baton non.'),
  // --- Un va yorma ---
  P(24, 'grocery', 'Un (oliy nav)', '5 kg', 52000, ['bag', '#f1e3c3', '#c9ad6a', 'Un', '5 kg'], 'Oliy navli bug‘doy uni.', { hit: true }),
  P(25, 'grocery', 'Guruch', '1 kg', 18000, ['bag', '#f4efe4', '#bda26a', 'Guruch', '1 kg'], 'Palov uchun sifatli guruch.'),
  P(26, 'grocery', 'Grechka', '800 g', 22000, ['bag', '#b9854e', '#7a4b21', 'Grechka', '800 g'], 'Grechka yormasi.'),
  P(27, 'grocery', 'Makaron', '400 g', 8000, ['bag', '#ffd45c', '#e0a200', 'Makaron', '400 g'], 'Qaynatishga tayyor makaron.'),
  P(28, 'grocery', 'Shakar', '1 kg', 14000, ['bag', '#ffffff', '#b9c4d6', 'Shakar', '1 kg'], 'Oq shakar.'),
  P(29, 'grocery', 'Tuz', '1 kg', 3000, ['bag', '#eef3fb', '#8fa6c9', 'Tuz', '1 kg'], 'Oshxona tuzi.'),
  P(30, 'grocery', 'Mosh', '1 kg', 20000, ['bag', '#9bc24c', '#5a8a1c', 'Mosh', '1 kg'], 'Sifatli mosh.'),
  P(31, 'grocery', "No'xat", '1 kg', 17000, ['bag', '#e2c36b', '#b8903a', "No'xat", '1 kg'], 'Sarg‘ish no‘xat.'),
  // --- Sut mahsuloti ---
  P(32, 'dairy', 'Sut', '1 litr', 11000, ['carton', '#ffffff', '#8fb5ea', 'Sut', '1 L'], 'Pasterizatsiyalangan sut.', { hit: true }),
  P(33, 'dairy', 'Qatiq', '1 litr', 10000, ['cup', '#f4f8ff', '#7ea6e0', 'Qatiq', '1 L'], 'Tabiiy qatiq.'),
  P(34, 'dairy', 'Qaymoq', '400 g', 18000, ['cup', '#fff6d8', '#e0b84a', 'Qaymoq', '400 g'], 'Quyuq qaymoq.'),
  P(35, 'dairy', 'Tvorog', '500 g', 22000, ['cup', '#ffffff', '#9ab8e0', 'Tvorog', '500 g'], 'Yumshoq tvorog.'),
  P(36, 'dairy', "Sariyog'", '180 g', 24000, ['box', '#ffe27a', '#e0a81a', "Sariyog'", '180 g'], 'Tabiiy sariyog‘.'),
  P(37, 'dairy', 'Pishloq', '300 g', 38000, ['box', '#ffcf4d', '#e09a0f', 'Pishloq', '300 g'], 'Yarim qattiq pishloq.'),
  P(38, 'dairy', 'Tuxum', '10 dona', 16000, ['eggs'], 'Yangi tovuq tuxumi.', { hit: true }),
  // --- Go'sht ---
  P(39, 'meat', "Mol go'shti", '1 kg', 110000, ['meat'], 'Yangi mol go‘shti.'),
  P(40, 'meat', 'Tovuq (butun)', '1 kg', 32000, ['drum'], 'Yangi tovuq go‘shti.'),
  P(41, 'meat', 'Kolbasa', '500 g', 45000, ['sausage'], 'Pishirilgan kolbasa.'),
  P(42, 'meat', 'Sosiska', '500 g', 28000, ['sausage'], 'Tez tayyorlanadigan sosiska.'),
  // --- Meva-sabzavot ---
  P(43, 'fruit', 'Kartoshka', '1 kg', 5000, ['fruit', '#e1c283', '#a97d3a', 'potato'], 'Yangi kartoshka.'),
  P(44, 'fruit', 'Piyoz', '1 kg', 4000, ['fruit', '#f0c97a', '#c28a2a', 'onion'], 'Sariq piyoz.'),
  P(45, 'fruit', 'Sabzi', '1 kg', 5000, ['carrot'], 'Shirin sabzi.'),
  P(46, 'fruit', 'Pomidor', '1 kg', 12000, ['fruit', '#ff6a5a', '#d11f1f', 'tomato'], 'Pishgan pomidor.', { hit: true }),
  P(47, 'fruit', 'Bodring', '1 kg', 10000, ['cucumber'], 'Yangi bodring.'),
  P(48, 'fruit', 'Olma', '1 kg', 14000, ['fruit', '#ff7a5a', '#c91f2b', 'apple'], 'Shirin olma.'),
  P(49, 'fruit', 'Banan', '1 kg', 20000, ['banana'], 'Pishgan banan.'),
  P(50, 'fruit', 'Limon', '1 kg', 22000, ['fruit', '#ffe65c', '#e0b80f', 'lemon'], 'Suvli limon.'),
  // --- Choy-qahva ---
  P(51, 'tea', 'Qora choy', '250 g', 24000, ['tea', '#3b6b3a', '#1c3d1c', 'Qora choy', '250 g'], 'Xushbo‘y qora choy.', { hit: true }),
  P(52, 'tea', 'Yashil choy', '100 g', 14000, ['tea', '#7fb84a', '#3f7a1c', 'Yashil choy', '100 g'], 'Yashil choy.'),
  P(53, 'tea', 'Qahva 3-in-1', '10 dona', 18000, ['box', '#8b5a3c', '#4b2a16', '3in1', '10 dona'], 'Tez tayyor qahva.'),
  P(54, 'tea', 'Qahva (kukun)', '100 g', 48000, ['jar', '#5a3320', '#2a140a', 'Qahva', '100 g'], 'Eruvchan qahva.'),
  // --- Maishiy ---
  P(55, 'home', 'Kir yuvish kukuni', '3 kg', 59000, ['box', '#3a8fe8', '#1c4f9c', 'Kukun', '3 kg'], 'Kir yuvish kukuni.'),
  P(56, 'home', 'Idish yuvish suyuqligi', '500 ml', 14000, ['pump', '#7fe0a8', '#1fae6a', 'Idish', '500 ml'], 'Idish yuvish vositasi.'),
  P(57, 'home', 'Sovun', '1 dona', 4000, ['soap', '#8fd3f4', '#3a8fd1', 'Sovun'], 'Hammom sovuni.'),
  P(58, 'home', "Tualet qog'ozi", '4 dona', 12000, ['roll'], 'Yumshoq tualet qog‘ozi.'),
];
