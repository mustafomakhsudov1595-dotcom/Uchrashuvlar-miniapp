// Telegram Mini App bilan ulanish (mavzu, orqaga tugma, tebranish). Bu yerda maxfiy token yo'q va bo'lmasligi kerak.
const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined;
export const isTelegram = Boolean(tg?.initData);
export const initData = tg?.initData || '';
export const tgUser = tg?.initDataUnsafe?.user || null; // faqat ko'rsatish uchun; shaxs serverda initData imzosi bilan tekshiriladi
const atLeast = (v) => { try { return Boolean(tg?.isVersionAtLeast?.(v)); } catch { return false; } };
const BG = { light: '#F3F6FA', dark: '#0A1626' };
let pref = 'auto';
const scheme = () => (pref !== 'auto' ? pref : isTelegram && tg.colorScheme ? tg.colorScheme : window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
export function applyTheme(p) {
  if (p) pref = p;
  const th = scheme();
  document.documentElement.dataset.theme = th;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BG[th]);
  if (!isTelegram) return;
  try { if (atLeast('6.9')) tg.setHeaderColor(BG[th]); if (atLeast('6.1')) tg.setBackgroundColor(BG[th]); if (atLeast('7.10')) tg.setBottomBarColor(BG[th]); } catch { /* eski versiya */ }
}
export function initTelegram() {
  applyTheme();
  if (tg) { tg.ready(); tg.expand(); if (isTelegram && atLeast('7.7')) { try { tg.disableVerticalSwipes(); } catch { /* ignore */ } } }
  if (isTelegram) tg.onEvent('themeChanged', () => applyTheme()); else window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyTheme());
}
export const backButton = isTelegram && atLeast('6.1') ? tg.BackButton : null;
const fb = () => (isTelegram && atLeast('6.1') ? tg.HapticFeedback : null);
const safe = (fn) => { try { fn(); } catch { /* ignore */ } };
export const haptic = { tap: () => safe(() => fb()?.impactOccurred('light')), select: () => safe(() => fb()?.selectionChanged()), success: () => safe(() => fb()?.notificationOccurred('success')), warning: () => safe(() => fb()?.notificationOccurred('warning')), error: () => safe(() => fb()?.notificationOccurred('error')) };
export const openLink = (url) => { if (isTelegram && tg.openLink) tg.openLink(url); else window.open(url, '_blank', 'noopener,noreferrer'); };
