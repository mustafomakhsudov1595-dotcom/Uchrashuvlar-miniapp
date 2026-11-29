export const tg = window.Telegram?.WebApp;
export const initData = tg?.initData || '';

export function initTelegram() {
  if (!tg) return;
  tg.ready();
  tg.expand();
  try { tg.setHeaderColor('#FFF8F3'); tg.setBackgroundColor('#FFF8F3'); } catch {}
  try { tg.disableVerticalSwipes?.(); } catch {}
}
export const haptic = (t = 'light') => { try { tg?.HapticFeedback?.impactOccurred(t); } catch {} };
export const notify = (t = 'success') => { try { tg?.HapticFeedback?.notificationOccurred(t); } catch {} };

export function openExternal(url) {
  if (url.startsWith('https://t.me/') && tg?.openTelegramLink) return tg.openTelegramLink(url);
  if (tg?.openLink) return tg.openLink(url);
  window.open(url, '_blank');
}

export function onBack(handler) {
  const b = tg?.BackButton;
  if (!b) return () => {};
  if (handler) { b.show(); b.onClick(handler); return () => { b.offClick(handler); b.hide(); }; }
  b.hide();
  return () => {};
}

export async function confirmDialog(msg) {
  return new Promise((res) => (tg?.showConfirm ? tg.showConfirm(msg, res) : res(window.confirm(msg))));
}
