export const fmt = (n) => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ') + " so'm";
export const imgSrc = (p) => (p.startsWith('http') || p.startsWith('/') ? p : '/img/' + p);
export const STATUS = {
  new: { label: 'Yangi', color: '#E31E24' },
  accepted: { label: 'Qabul qilindi', color: '#E08A00' },
  ready: { label: 'Tayyor', color: '#2E7D32' },
  done: { label: 'Yakunlandi', color: '#555' },
  cancelled: { label: 'Bekor qilindi', color: '#999' },
};
export const dt = (iso) => new Date(iso).toLocaleString('uz-UZ', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
export const haptic = (t = 'light') => { try { window.Telegram?.WebApp?.HapticFeedback?.impactOccurred(t); } catch {} };
