import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';
import { setLang, t } from './i18n/index.js';
import { applyTheme, backButton, haptic } from './telegram.js';
import { Dialog, Toast } from './ui.jsx';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const loadFilters = () => { try { return JSON.parse(sessionStorage.getItem('iw.filters') || '{}'); } catch { return {}; } };

export function AppProvider({ children, renderSheet }) {
  const [boot, setBoot] = useState(null);
  const [bootErr, setBootErr] = useState(null);
  const [rev, setRev] = useState(0);
  const [nav, setNav] = useState({ tab: 'home', stack: [] });
  const [sheet, setSheet] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [filters, setFilters] = useState(loadFilters);
  const dirty = useRef(false);

  const refresh = useCallback(async () => {
    try { const b = await api('/bootstrap'); setBoot(b); setBootErr(null); setLang(b.settings.lang); applyTheme(b.settings.theme); return b; } catch (e) { setBootErr(e); throw e; }
  }, []);
  useEffect(() => { refresh().catch(() => {}); }, [refresh]);
  const bump = useCallback(() => { setRev((r) => r + 1); return refresh().catch(() => {}); }, [refresh]); // har qanday o'zgarishdan keyin hamma ro'yxat yangilanadi

  const toast = useCallback((msg, kind) => { setToastMsg({ msg, kind }); clearTimeout(toast.tm); toast.tm = setTimeout(() => setToastMsg(null), 2600); if (kind === 'bad') haptic.error(); else haptic.success(); }, []);
  const confirm = useCallback((o) => new Promise((res) => setDialog({ ...o, res })), []);
  const answer = (v) => { dialog?.res(v); setDialog(null); };

  const go = useCallback((v, p = {}) => setNav((n) => ({ ...n, stack: [...n.stack, { v, ...p }] })), []);
  const back = useCallback(() => setNav((n) => ({ ...n, stack: n.stack.slice(0, -1) })), []);
  const setTab = useCallback((tab) => setNav({ tab, stack: [] }), []);
  const setFilter = useCallback((key, val) => setFilters((f) => { const n = { ...f, [key]: typeof val === 'function' ? val(f[key] || {}) : val }; try { sessionStorage.setItem('iw.filters', JSON.stringify(n)); } catch { /* ignore */ } return n; }), []);

  const closeSheetNow = useCallback(() => { dirty.current = false; setSheet(null); }, []);
  const openSheet = useCallback((name, props = {}) => { dirty.current = false; setSheet({ name, props }); }, []);
  const requestClose = useCallback(async () => {
    if (dirty.current && !(await confirm({ title: t('c.unsavedTitle'), text: t('c.unsavedText'), okLabel: t('c.discard'), cancelLabel: t('c.keepEditing'), danger: true }))) return;
    closeSheetNow();
  }, [confirm, closeSheetNow]);
  const setDirty = useCallback((v) => { dirty.current = v; }, []);

  // Telegram "Orqaga" tugmasi: oyna -> ichki sahifa -> bosh sahifa
  const canBack = !!sheet || nav.stack.length > 0 || nav.tab !== 'home';
  const handler = useRef();
  handler.current = () => { if (dialog) return answer(false); if (sheet) return requestClose(); if (nav.stack.length) return back(); if (nav.tab !== 'home') return setTab('home'); };
  useEffect(() => { if (!backButton) return undefined; const f = () => handler.current(); backButton.onClick(f); return () => backButton.offClick(f); }, []);
  useEffect(() => { if (!backButton) return; if (canBack) backButton.show(); else backButton.hide(); }, [canBack]);
  useEffect(() => { document.body.classList.toggle('no-scroll', !!sheet || !!dialog); }, [sheet, dialog]);
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') handler.current(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);

  const value = useMemo(() => ({ boot, bootErr, refresh, rev, bump, nav, go, back, setTab, sheet, openSheet, closeSheet: closeSheetNow, requestClose, setDirty, toast, confirm, filters, setFilter }), [boot, bootErr, refresh, rev, bump, nav, go, back, setTab, sheet, openSheet, closeSheetNow, requestClose, setDirty, toast, confirm, filters, setFilter]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {sheet && renderSheet(sheet)}
      {dialog && <Dialog {...dialog} onOk={() => answer(true)} onCancel={() => answer(false)} />}
      <Toast toast={toastMsg} />
    </Ctx.Provider>
  );
}

// Ma'lumot yuklash: birinchi marta skeleton, keyin eski ma'lumot ko'rinib turadi (miltillamaydi). Har qanday o'zgarishdan keyin (rev) qayta yuklanadi.
export function useData(path, query, enabled = true) {
  const { rev } = useApp();
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const key = path + JSON.stringify(query || {});
  const seq = useRef(0);
  const load = useCallback(() => {
    const my = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    return api(path, { query }).then((data) => { if (my === seq.current) setState({ data, error: null, loading: false }); }).catch((error) => { if (my === seq.current) setState((s) => ({ ...s, error, loading: false })); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => { if (enabled) load(); }, [load, rev, enabled]);
  return { ...state, reload: load };
}

// Saqlash (ikki marta bosishdan himoya): bajarilayotganda tugma o'chiriladi
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const ref = useRef(false);
  const run = useCallback(async (fn) => { if (ref.current) return undefined; ref.current = true; setBusy(true); try { return await fn(); } finally { ref.current = false; setBusy(false); } }, []);
  return [busy, run];
}
