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

// "09:00 – 22:00" -> ochiq/yopiq holati (Toshkent vaqti bilan)
export function hoursInfo(hours) {
  const m = /(\d{1,2})[:.](\d{2})\s*[-–—]\s*(\d{1,2})[:.](\d{2})/.exec(hours || '');
  if (!m) return null;
  const o = +m[1] * 60 + +m[2], c = +m[3] * 60 + +m[4];
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
  const now = +parts.find((p) => p.type === 'hour').value % 24 * 60 + +parts.find((p) => p.type === 'minute').value;
  const open = o === c ? true : o < c ? now >= o && now < c : now >= o || now < c;
  const t = (x) => String(Math.floor((x % 1440) / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
  return { open, text: open ? `Hozir ochiq · ${t(c)} gacha` : `Hozir yopiq · ${t(o)} da ochiladi` };
}
