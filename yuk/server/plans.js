// Tariflar. Narxlarni shu yerda o'zingiz o'zgartirasiz.
export const PLANS = [
  { id: 'd3',  title: '3 kunlik obuna', days: 3,  price: 20000,  desc: "20 ming so'm to'lov orqali 3 kun mobaynida botdan cheksiz foydalanishingiz mumkin" },
  { id: 'm1',  title: '1 oylik obuna',  days: 30, price: 60000,  desc: "Atigi 60 ming so'm evaziga 1 oyga cheksiz foydalanish imkoniyati! Botning barcha funksiyalari siz uchun ochiq." },
  { id: 'm3',  title: '3 oylik obuna',  days: 90, price: 150000, desc: "Eng tejamkor tarif: 3 oy davomida barcha funksiyalar ochiq.", best: true },
];
export const planById = (id) => PLANS.find((p) => p.id === id);
