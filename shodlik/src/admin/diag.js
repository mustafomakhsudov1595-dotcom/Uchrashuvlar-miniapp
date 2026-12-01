// Diagnostika: voqealar izi serverga yuboriladi (xato bo'lsa sababini ko'rish uchun) + "rasm tanlash paytida sahifa qayta yuklandi" aniqlash.
export const PID = Math.random().toString(36).slice(2);
const trail = []; let timer = null;
const hhmmss = () => new Date().toTimeString().slice(0, 8);
export function dlog(kind, msg) {
  try {
    trail.push(`${hhmmss()} ${kind}: ${String(msg).slice(0, 120)}`); if (trail.length > 25) trail.shift();
    clearTimeout(timer); timer = setTimeout(() => { try { window.__diag?.log('trail', trail[trail.length - 1], trail.join(' | ')); } catch { /* */ } }, 2500);
  } catch { /* */ }
}
export function markPick() { try { localStorage.setItem('adm_pick', JSON.stringify({ pid: PID, t: Date.now() })); dlog('pick', 'fayl tanlash ochildi'); } catch { /* */ } }
export function clearPick() { try { localStorage.removeItem('adm_pick'); } catch { /* */ } }
export function reloadedDuringPick() { // oldingi sahifa nusxasi tanlash paytida yo'qolgan bo'lsa true
  try { const v = JSON.parse(localStorage.getItem('adm_pick') || 'null'); if (v && v.pid !== PID && Date.now() - v.t < 15 * 60e3) { localStorage.removeItem('adm_pick'); return true; } } catch { /* */ }
  return false;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { try { const v = JSON.parse(localStorage.getItem('adm_pick') || 'null'); if (v && v.pid === PID) localStorage.removeItem('adm_pick'); } catch { /* */ } }, 3500); });
export function bootInfo() { // 12 soatda bir marta: qurilma imkoniyatlari
  try {
    const last = Number(localStorage.getItem('adm_boot') || 0); if (Date.now() - last < 12 * 3600e3) return; localStorage.setItem('adm_boot', String(Date.now()));
    const tg = window.Telegram?.WebApp;
    dlog('boot', JSON.stringify({ chrome: (navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1], dvh: !!(window.CSS && CSS.supports('height', '1dvh')), worker: typeof Worker, wasm: typeof WebAssembly, oc: typeof OffscreenCanvas, bmp: typeof createImageBitmap, tg: tg?.version, plat: tg?.platform }));
  } catch { /* */ }
}
