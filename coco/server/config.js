// Do'kon ma'lumotlari — o'zgartirish kerak bo'lsa shu yerda.
export const SHOP = {
  name: 'COCO',
  slogan: 'Made with love',
  phone: '+998940229222',
  telegram: 'https://t.me/coco_sweethome',
  instagram: 'https://www.instagram.com/coco_sweeth0me?gwpx=MWNvMGJtdmY1MmFucQ==',
  location: 'https://maps.app.goo.gl/3AH8ZKKaBcBUC15e9',
  // Karta orqali to'lov uchun
  card: { number: '9860160149065098', holder: 'Iulduz S.' },
};

export const STATUSES = {
  new: 'Yangi',
  awaiting: "To'lov kutilmoqda",
  confirmed: 'Tasdiqlangan',
  ready: 'Tayyor',
  delivered: 'Topshirildi',
  cancelled: 'Bekor qilingan',
};

export const SEED = {
  categories: [
    { id: 1, name: "Tug'ilgan kun tortlari", sort: 1 },
    { id: 2, name: 'Oq tortlar', sort: 2 },
  ],
  products: [
    {
      id: 1, categoryId: 1, name: 'Sofia — Happy Birthday', price: 220000, active: true,
      description: "Qizlar uchun Sofia the First uslubidagi tort: toj, qasr, shar va kapalaklar bilan bezatilgan. Ismni yozib beramiz.",
      images: ['/img/sofia-1.jpg', '/img/sofia-2.jpg'],
    },
    {
      id: 2, categoryId: 2, name: 'Oq tort', price: 200000, active: true,
      description: "Mayin oq krem, atirgullar va qizil lenta bilan bezatilgan klassik tort. Bayram va sovg'a uchun.",
      images: ['/img/oq-1.jpg', '/img/oq-2.jpg'],
    },
  ],
};
