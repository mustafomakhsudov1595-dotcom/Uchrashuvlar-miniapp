export const tg = window.Telegram?.WebApp;

export function initTelegram() {
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    tg.disableVerticalSwipes?.();
    tg.setHeaderColor?.('#1c1410');
    document.documentElement.dataset.tg = tg.colorScheme || '';
  } catch {}
}

export const haptic = (t = 'light') => { try { tg?.HapticFeedback?.impactOccurred(t); } catch {} };
export const notify = (t = 'success') => { try { tg?.HapticFeedback?.notificationOccurred(t); } catch {} };

export function openLink(url) {
  try {
    if (tg?.openTelegramLink && /^https:\/\/t\.me\//.test(url)) return tg.openTelegramLink(url);
    if (tg?.openLink) return tg.openLink(url);
  } catch {}
  window.open(url, '_blank');
}

export const callPhone = (tel) => { window.location.href = `tel:${tel}`; };
