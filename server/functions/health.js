'use strict';
// Bot salomatligi: ish urishi (heartbeat), webhook nazorati va avto-tuzatish, /holat buyrugʻi.
const S = require('./_shared');
const { tg, esc } = S;

const SITE = () => String(process.env.SITE_URL || '').replace(/\/$/, '');

const WANT = ['message', 'callback_query', 'business_connection', 'business_message', 'edited_business_message', 'deleted_business_messages'];
async function webhookInfo() {
  const r = await tg('getWebhookInfo', {});
  return r && r.ok ? r.result : null;
}
async function repairWebhook() {
  const body = { url: `${SITE()}/api/tg`, allowed_updates: WANT, max_connections: 20 };
  if (process.env.WEBHOOK_SECRET) body.secret_token = process.env.WEBHOOK_SECRET;
  return tg('setWebhook', body);
}

// Cron har daqiqada chaqiradi; ogʻir ishlar kamdan-kam.
async function tick(now = Date.now()) {
  const st = S.openStore({});
  const min = Math.floor(now / 60000);
  const alert = require('./alert');
  try {
    if (min % 5 === 0) await st.set('health/cron', now);
    if (min % 30 === 7) {
      const w = await webhookInfo();
      if (w) {
        const want = `${SITE()}/api/tg`;
        if (!w.url || w.url !== want) {
          const r = await repairWebhook();
          await alert.notify('webhook', new Error(`Webhook manzili noto'g'ri edi (${w.url || 'yo\'q'}). Avtomatik tiklandi: ${r && r.ok ? 'ok' : 'XATO'}`));
        } else if (Array.isArray(w.allowed_updates) && w.allowed_updates.length && !w.allowed_updates.includes('business_message')) {
          await repairWebhook(); // Telegram Business yangilanishlari ham kelsin
        } else if (w.last_error_date && now / 1000 - w.last_error_date < 35 * 60) {
          await alert.notify('webhook', new Error(`Telegram yetkazib berishda xato: ${w.last_error_message}`));
        }
        if (w.pending_update_count > 25) await alert.notify('webhook', new Error(`Navbatda ${w.pending_update_count} ta xabar to'planib qoldi`));
        await st.set('health/webhook', JSON.stringify({ at: now, pending: w.pending_update_count || 0, err: w.last_error_message || '' }));
      }
    }
  } catch (e) { console.error('health', e.message); }
  try {
    if (min % 5 === 2) await require('./perf').flush(st, true);
    if (min % 30 === 13) await probeAI(st, now);
    const uz = new Date(now + 5 * 3600000), day = uz.toISOString().slice(0, 10);
    if (uz.getUTCDay() === 1 && uz.getUTCHours() === 9 && uz.getUTCMinutes() >= 11 && !(await st.get(`health/wk/${day}`))) { // dushanba: bot sifati haqida adminlarga xulosa
      await st.set(`health/wk/${day}`, '1');
      const text = await weekText(st);
      for (const id of S.adminIds()) await tg('sendMessage', { chat_id: id, text, parse_mode: 'HTML' });
    }
  } catch (e) { console.error('health2', e.message); }
}

// AI salomatligi: har 30 daqiqada eng qisqa soʻrov. Ketma-ket 2 marta hech bir model javob bermasa — ogohlantirish, tiklansa — xabar.
async function probeAI(st, now) {
  const ext = require('./ext'), alert = require('./alert');
  const res = await ext.probe(false);
  if (!res.length) return null;
  const prev = (await st.get('health/ai', { type: 'json' })) || {}, good = res.find((r) => r.ok), primaryOk = Boolean(res[0] && res[0].ok);
  const h = { at: now, ok: Boolean(good), model: good ? good.m : '', ms: good ? good.ms : 0, primary: res[0] ? res[0].m : '', primaryOk, allFails: good ? 0 : (prev.allFails || 0) + 1, primaryFails: primaryOk ? 0 : (prev.primaryFails || 0) + 1, down: Boolean(prev.down), errs: res.filter((r) => !r.ok).map((r) => `${r.m}: ${r.err}`).slice(0, 3) };
  if (!good && h.allFails >= 2 && !h.down) { h.down = true; await alert.notify('AI', new Error(`Hech bir AI model javob bermayapti (${h.errs.join('; ')})`)); }
  if (good && h.down) { h.down = false; for (const id of S.adminIds()) await tg('sendMessage', { chat_id: id, text: `✅ <b>AI tiklandi</b> (${esc(good.m)}).`, parse_mode: 'HTML' }); }
  if (good && !primaryOk && h.primaryFails === 3) await alert.notify('AI', new Error(`Asosiy model (${h.primary}) ishlamayapti, zaxira (${good.m}) ishlayapti`));
  await st.setJSON('health/ai', h);
  return h;
}
async function weekText(st) {
  const perf = require('./perf'), d = await perf.summary(st, 7), errs = ((await st.get('health/errors', { type: 'json' })) || []).filter((e) => Date.now() - e.at < 7 * 86400000);
  const L = ['📊 <b>Bot sifati · oxirgi 7 kun</b>', ''];
  const pl = perf.lines(d);
  L.push(...(pl.length ? pl : ['Hali maʼlumot yigʻilmadi.']));
  const ms = Object.entries(d.ai.models).filter(([, v]) => v.n);
  if (ms.length) L.push('', ...ms.map(([k, v]) => `• ${esc(k)}: ${v.ok}/${v.n}${v.ok ? ` · ${(v.ms / v.ok / 1000).toFixed(1).replace('.', ',')} s` : ''}`));
  L.push('', errs.length ? `🚨 Xabar qilingan xatolar: ${errs.length} ta (soʻnggisi: ${esc(errs[0].where)})` : '✅ Xato haqida ogohlantirish boʻlmadi.');
  return L.join('\n');
}

const ago = (t, now) => {
  if (!t) return 'yoʻq';
  const m = Math.max(0, Math.round((now - t) / 60000));
  return m < 60 ? `${m} daq oldin` : m < 1440 ? `${Math.round(m / 60)} soat oldin` : `${Math.round(m / 1440)} kun oldin`;
};
const hhmm = (t) => new Date(t + 5 * 3600000).toISOString().slice(11, 16);
const sec = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

// Hamma tekshiruvlarni bajarib, panel matnini va tugmalarini qaytaradi
async function panel(u) {
  const st = S.openStore({}), now = Date.now(), perf = require('./perf');
  const cron = Number(await st.get('health/cron')) || 0;
  const w = await webhookInfo().catch(() => null);
  let kvMs = -1;
  try { const t0 = Date.now(), v = String(t0); await st.set('health/kvtest', v); kvMs = (await st.get('health/kvtest')) === v ? Date.now() - t0 : -1; } catch { kvMs = -1; }
  const ai = (await st.get('health/ai', { type: 'json' }).catch(() => null)) || null;
  const bz = await require('./biz').connections(st).catch(() => []);
  const day = await perf.summary(st, 1), week = await perf.summary(st, 7);
  const errs = ((await st.get('health/errors', { type: 'json' }).catch(() => null)) || []).slice(0, 4);
  const cronOk = cron && now - cron < 12 * 60000, urlOk = w && w.url === `${SITE()}/api/tg`, errRecent = w && w.last_error_date && now / 1000 - w.last_error_date < 3600;
  const whOk = urlOk && !errRecent, pend = w ? w.pending_update_count || 0 : 0;
  const bizHook = !w || !Array.isArray(w.allowed_updates) || !w.allowed_updates.length || w.allowed_updates.includes('business_message');
  const L = [`🩺 <b>Bot holati</b> · ${hhmm(now)}`, ''];
  L.push(`${whOk && pend < 25 ? '🟢' : '🔴'} Telegram ulanishi: ${w ? (urlOk ? 'toʻgʻri' : 'MANZIL NOTOʻGʻRI') : 'tekshirib boʻlmadi'} · navbatda ${w ? pend : '?'} ta xabar`);
  if (w && w.last_error_message && errRecent) L.push(`   ⚠️ ${esc(w.last_error_message)} (${ago(w.last_error_date * 1000, now)})`);
  L.push(`${cronOk ? '🟢' : '🔴'} Avto-vazifalar (cron): ${ago(cron, now)}`);
  L.push(`${kvMs >= 0 ? (kvMs < 800 ? '🟢' : '🟠') : '🔴'} Saqlash (KV): ${kvMs >= 0 ? `${kvMs} ms` : 'YOZIB/OʻQIB BOʻLMADI'}`);
  L.push(`${bz.length && bizHook ? '🟢' : bz.length ? '🔴' : '⚪'} Telegram Business: ${bz.length ? `ulangan (${bz.length})${bizHook ? '' : ' · webhook business xabarlarini olmayapti!'}` : 'ulanmagan'}`);
  if (!ai) L.push('⚪ AI: hali tekshirilmagan (30 daqiqada bir marta tekshiriladi)');
  else if (!ai.ok) L.push(`🔴 AI: HECH BIR MODEL JAVOB BERMAYAPTI · ${ago(ai.at, now)}`);
  else if (!ai.primaryOk) L.push(`🟠 AI: asosiy model (${esc(ai.primary)}) ishlamayapti, zaxira ishlayapti (${esc(ai.model)}) · ${ago(ai.at, now)}`);
  else L.push(`🟢 AI: ishlayapti (${esc(ai.model)}, ${sec(ai.ms)}) · ${ago(ai.at, now)}`);
  const bad = Object.entries(globalThis.__aiBad || {}).filter(([, v]) => v.until > now).map(([k]) => k.split('/').pop());
  if (bad.length) L.push(`   🔁 Vaqtincha chetlab oʻtilmoqda: ${esc(bad.join(', '))}`);
  L.push(`🧮 Sizning AI limitingiz: ${u.ai && u.ai.d === S.todayISO(u.tz) ? u.ai.n : 0}/80 (bugun)`);
  const dl = perf.lines(day), wl = perf.lines(week);
  if (dl.length) L.push('', '<b>Bugun</b>', ...dl);
  if (wl.length) L.push('', '<b>7 kun</b>', ...wl);
  if (errs.length) L.push('', '<b>Oxirgi xatolar</b>', ...errs.map((e) => `• ${hhmm(e.at)} ${esc(e.where)} — ${esc(e.msg.slice(0, 90))} (${ago(e.at, now)})`));
  else L.push('', '✅ Oxirgi xatolar yoʻq.');
  const kb = [[{ text: '🧪 AI sinash', callback_data: 'hai:0' }, { text: '🔄 Yangilash', callback_data: 'hre:0' }]];
  if (!urlOk || !bizHook || pend >= 25) kb.unshift([{ text: '🔧 Ulanishni tiklash', callback_data: 'hfx:0' }]);
  return { text: L.join('\n'), kb: { inline_keyboard: kb } };
}
async function onMessage(chat, u, cmd) {
  if (cmd !== '/holat' && cmd !== '/status') return false;
  if (!S.isAdmin(u.id)) return false;
  const p = await panel(u);
  await tg('sendMessage', { chat_id: chat, text: p.text, parse_mode: 'HTML', reply_markup: p.kb });
  return true;
}
async function onCallback(ctx, u, act) {
  if (!S.isAdmin(u.id)) return '🔒';
  if (act === 'hfx') { const r = await repairWebhook(); await tg('sendMessage', { chat_id: ctx.chat, text: r && r.ok ? '✅ Telegram ulanishi tiklandi.' : '❌ Tiklab boʻlmadi.' }); return '🔧'; }
  if (act === 'hre') {
    const p = await panel(u);
    await tg('editMessageText', { chat_id: ctx.chat, message_id: ctx.mid, text: p.text, parse_mode: 'HTML', reply_markup: p.kb });
    return '🔄';
  }
  if (act === 'hai') {
    await tg('sendChatAction', { chat_id: ctx.chat, action: 'typing' });
    const res = await require('./ext').probe(true), st = S.openStore({});
    await tg('sendMessage', { chat_id: ctx.chat, text: `🧪 <b>AI sinovi</b>\n\n${res.length ? res.map((r) => `${r.ok ? '✅' : '❌'} ${esc(r.m)} — ${sec(r.ms)}${r.ok ? '' : ` (${esc(r.err)})`}`).join('\n') : 'AI ulanmagan.'}`, parse_mode: 'HTML' });
    if (res.length) { const good = res.find((r) => r.ok), prev = (await st.get('health/ai', { type: 'json' }).catch(() => null)) || {}; await st.setJSON('health/ai', { ...prev, at: Date.now(), ok: Boolean(good), model: good ? good.m : '', ms: good ? good.ms : 0, primary: res[0].m, primaryOk: Boolean(res[0].ok) }); }
    return '🧪';
  }
  return '';
}
module.exports = { tick, repairWebhook, webhookInfo, onMessage, onCallback, probeAI, weekText, panel, ACTS: ['hfx', 'hre', 'hai'] };
