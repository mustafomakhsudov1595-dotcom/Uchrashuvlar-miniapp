// Diagnostika: voqealar izi serverga yuboriladi. Iz telefonda ham saqlanadi: sahifa o'lib qayta yuklansa,
// keyingi ochilishda OLDINGI sessiyaning izi yuboriladi (qaysi qadamda uzilganini ko'rish uchun).
export const PID = Math.random().toString(36).slice(2);
const TK = 'adm_trail';
const trail = []; let timer = null;
const hhmmss = () => new Date().toTimeString().slice(0, 8);
const persist = () => { try { localStorage.setItem(TK, JSON.stringify({ pid: PID, t: Date.now(), trail })); } catch { /* */ } };
function flush(kind) { try { window.__diag?.log(kind || 'trail', trail[trail.length - 1] || '', trail.join(' | ')); } catch { /* */ } }
export function dlog(kind, msg, now) {
  try {
    trail.push(`${hhmmss()} ${kind}: ${String(msg).slice(0, 140)}`); if (trail.length > 30) trail.shift(); persist();
    clearTimeout(timer); if (now) flush(kind); else timer = setTimeout(() => flush('trail'), 1500);
  } catch { /* */ }
}
export function markPick() { try { localStorage.setItem('adm_pick', JSON.stringify({ pid: PID, t: Date.now() })); dlog('pick', 'fayl tanlash bosildi'); } catch { /* */ } }
export function clearPick() { try { localStorage.removeItem('adm_pick'); } catch { /* */ } }
export function reloadedDuringPick() { // oldingi sahifa nusxasi tanlash paytida yo'qolgan bo'lsa true
  try { const v = JSON.parse(localStorage.getItem('adm_pick') || 'null'); if (v && v.pid !== PID && Date.now() - v.t < 15 * 60e3) { localStorage.removeItem('adm_pick'); return true; } } catch { /* */ }
  return false;
}
document.addEventListener('visibilitychange', () => {
  dlog(document.hidden ? 'hidden' : 'visible', '');
  if (!document.hidden) setTimeout(() => { try { const v = JSON.parse(localStorage.getItem('adm_pick') || 'null'); if (v && v.pid === PID) localStorage.removeItem('adm_pick'); } catch { /* */ } }, 3500);
});
window.addEventListener('pagehide', () => dlog('pagehide', ''));
export function bootInfo() { // sahifa ochilganda: oldingi sessiya izi + (12 soatda bir) qurilma imkoniyatlari
  try {
    const prev = JSON.parse(localStorage.getItem(TK) || 'null');
    if (prev && prev.pid !== PID && prev.trail?.length && /pick|picked|cam|imgfail|savefail|silent|hidden|pagehide/.test(prev.trail.join(' '))) {
      window.__diag?.log('prev-session', prev.trail[prev.trail.length - 1] || '', prev.trail.join(' | '));
    }
    const last = Number(localStorage.getItem('adm_boot') || 0);
    if (Date.now() - last > 12 * 3600e3) {
      localStorage.setItem('adm_boot', String(Date.now())); const tg = window.Telegram?.WebApp;
      dlog('boot', JSON.stringify({ chrome: (navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1], dvh: !!(window.CSS && CSS.supports('height', '1dvh')), worker: typeof Worker, wasm: typeof WebAssembly, oc: typeof OffscreenCanvas, bmp: typeof createImageBitmap, cam: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia), tg: tg?.version, plat: tg?.platform }), true);
    }
  } catch { /* */ }
}
