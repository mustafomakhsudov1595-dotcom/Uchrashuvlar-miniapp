// Oddiy o'zbekchadan operatsiya ajratib olish va "yordamchi" savollariga javob. Qoidalarga asoslangan: hech narsa o'ylab topilmaydi.
// Aniqlanmagan qiymat `missing` ro'yxatiga tushadi, noaniq qiymat `ambiguous` ichida variantlari bilan qaytariladi.
import * as M from './model.js';

export const norm = (s) => String(s || '').toLowerCase().replace(/[’ʻʼ`‘´]/g, "'").replace(/[^\p{L}\p{N}'.,:$€₽%\/\- ]/gu, ' ').replace(/\s+/g, ' ').trim();

const WORDS = { nol: 0, bir: 1, ikki: 2, uch: 3, "to'rt": 4, besh: 5, olti: 6, yetti: 7, sakkiz: 8, "to'qqiz": 9, "o'n": 10, yigirma: 20, "o'ttiz": 30, qirq: 40, ellik: 50, oltmish: 60, yetmish: 70, sakson: 80, "to'qson": 90, yuz: 100, yarim: 0.5 };
const MULT = { ming: 1e3, million: 1e6, mln: 1e6, milyon: 1e6, milliard: 1e9, mlrd: 1e9, mlrd_: 1e9 };
const UNIT_AFTER = /^(kun|kunlik|hafta|haftalik|oy|oylik|yil|ta|dona|soat|daqiqa|marta|%|foiz|kishi|nafar|-?chi)\b/;
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
const CUR_WORD = [[/^(so'?m|sum|uzs|som)$/, 'UZS'], [/^(dollar|dollarda|usd|dol|\$|bak|baks)$/, 'USD'], [/^(yevro|evro|eur|€)$/, 'EUR'], [/^(rubl|rub|₽|rubl'?)$/, 'RUB']];

/* ---------- sana ---------- */
function parseDate(t, today) {
  let m;
  if (/\b(bugun|hozir)\b/.test(t)) return { date: today, rest: t.replace(/\b(bugun|hozir)\b/, ' ') };
  if (/\bkecha\b/.test(t)) return { date: M.addDays(today, -1), rest: t.replace(/\bkecha\b/, ' ') };
  if (/\b(ertaga)\b/.test(t)) return { date: M.addDays(today, 1), rest: t.replace(/\bertaga\b/, ' ') };
  if (/\b(avvalgi kuni|o'tgan kuni|oldingi kuni)\b/.test(t)) return { date: M.addDays(today, -2), rest: t.replace(/\b(avvalgi kuni|o'tgan kuni|oldingi kuni)\b/, ' ') };
  if ((m = /\b(\d{1,2}) kun (oldin|avval)\b/.exec(t))) return { date: M.addDays(today, -Number(m[1])), rest: t.replace(m[0], ' ') };
  if ((m = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(t)) && M.isDate(m[0])) return { date: m[0], rest: t.replace(m[0], ' ') };
  if ((m = /\b(\d{1,2})[./](\d{1,2})[./](\d{4})\b/.exec(t))) { const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; if (M.isDate(iso)) return { date: iso, rest: t.replace(m[0], ' ') }; }
  if ((m = /\b(\d{1,2})[./](\d{1,2})\b(?![.,]?\d)/.exec(t)) && Number(m[2]) <= 12 && Number(m[1]) <= 31) { const iso = `${today.slice(0, 4)}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; if (M.isDate(iso)) return { date: iso, rest: t.replace(m[0], ' ') }; }
  if ((m = new RegExp(`\\b(\\d{1,2})[- ]?(${MONTHS.join('|')})\\w*`).exec(t))) { const iso = `${today.slice(0, 4)}-${String(MONTHS.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; if (M.isDate(iso)) return { date: iso, rest: t.replace(m[0], ' ') }; }
  return { date: null, rest: t };
}

/* ---------- summa ---------- */
// "500 ming", "2 million", "1.5 mln", "120 000", "yarim million", "ikki yuz ming", "$50"
export function parseAmounts(t) {
  const s = t.replace(/(\d)\s(\d{3})(?!\d)/g, '$1$2').replace(/(\d)\s(\d{3})(?!\d)/g, '$1$2'); // "500 000" -> 500000
  const toks = s.split(' ').filter(Boolean), out = [];
  for (let i = 0; i < toks.length; i++) {
    let w = toks[i], symCur = null;
    if (/^[$€₽]/.test(w)) { symCur = w[0] === '$' ? 'USD' : w[0] === '€' ? 'EUR' : 'RUB'; w = w.slice(1); }
    if (/[$€₽]$/.test(w)) { symCur = w.slice(-1) === '$' ? 'USD' : w.slice(-1) === '€' ? 'EUR' : 'RUB'; w = w.slice(0, -1); }
    const dig = /^\d+(?:[.,]\d+)?$/.test(w), word = w in WORDS;
    if (!dig && !word) continue;
    let total = 0, cur = 0, j = i, had = false, mult = false, cu = symCur, any = false;
    for (; j < toks.length; j++) {
      const x = toks[j].replace(/^[$€₽]|[$€₽]$/g, '');
      if (/^\d+(?:[.,]\d+)?$/.test(x)) { if (any && cur && !mult && !(j === i)) { if (had) break; } cur += parseFloat(x.replace(',', '.')); any = true; had = true; mult = false; }
      else if (x in WORDS) { if (x === 'yuz') cur = (cur || 1) * 100; else cur += WORDS[x]; any = true; mult = false; }
      else if (x in MULT) { total += (cur || 1) * MULT[x]; cur = 0; mult = true; any = true; }
      else break;
    }
    total += cur;
    let k = j; // valyuta so'zi
    const nxt = toks[k] || '';
    for (const [re, c] of CUR_WORD) if (re.test(nxt)) { cu = cu || c; k++; break; }
    const after = toks.slice(k).join(' ');
    const unit = UNIT_AFTER.test(after) && !cu && !mult;
    out.push({ value: Math.round(total * 100) / 100, cur: cu, strong: !!(cu || mult), unit, at: i });
    i = Math.max(i, k - 1);
  }
  return out.filter((a) => a.value > 0 && !a.unit);
}

/* ---------- nom moslash (qo'shimchalar bilan: Alidan, Aliga, kartadan) ---------- */
const stemMatch = (w, tok) => { const n = Math.min(w.length, tok.length); if (n < 3) return false; if (n < 4) return w === tok || (w.startsWith(tok) && w.length - tok.length <= 4); let i = 0; while (i < n && w[i] === tok[i]) i++; return i >= Math.min(5, n) && (i === tok.length || i >= 5 || tok.length - i <= 0); };
const GENERIC = new Set(['hisob', 'hisobi', 'bank', 'pul', 'hamyon', 'loyiha']);
function matchNames(words, items, nameOf) {
  const hits = [];
  for (const it of items) {
    const toks = norm(nameOf(it)).split(' ').filter((x) => x.length >= 3);
    if (!toks.length) continue;
    const matched = toks.filter((tk) => words.some((w) => stemMatch(w, tk)));
    if (matched.length === toks.length || matched.some((m) => m.length >= 4 && !GENERIC.has(m))) hits.push({ it, score: matched.length / toks.length, len: matched.join('').length });
  }
  hits.sort((a, b) => b.score - a.score || b.len - a.len);
  return hits;
}

const CAT_HINTS = [
  ['expense', /hosting|domen|server|vps|cloudflare/, 'hosting'], ['expense', /reklama|target|smm|ads\b|promo/, 'reklama'], ['expense', /oylik ish|ish haqi|maosh|xodim/, 'ish haqi'], ['expense', /ijara|ofis|arenda|kommunal/, 'ofis'],
  ['expense', /internet|aloqa|wifi|simkarta|tarif/, 'internet'], ['expense', /taksi|benzin|yo'l|transport|avtobus|metro|yandex go/, 'transport'], ['expense', /ovqat|tushlik|kechki|nonushta|bozor|market|kafe|restoran|osh\b/, 'oziq'],
  ['expense', /soliq|nalog/, 'soliq'], ['expense', /kompyuter|noutbuk|uskuna|jihoz|printer|monitor|klaviatura|sichqoncha/, 'asbob'],
  ['income', /obuna/, 'obuna'], ['income', /xizmat|konsultatsiya|maslahat/, 'xizmat'], ['income', /sayt|bot\b|loyiha|dastur|logo|dizayn|ilova|avans|mijoz/, 'loyiha'],
];

/* ---------- asosiy tahlil ---------- */
export function parse(doc, text, now) {
  const orig = String(text || '').slice(0, 400).trim();
  const todayStr = M.today(doc, now);
  let t = norm(orig);
  const res = { ok: true, intent: 'unknown', note: orig, missing: [], ambiguous: {}, guessed: {} };
  if (!t) return { ...res, ok: false };
  const d = parseDate(t, todayStr); t = d.rest;
  const words = t.split(' ').filter(Boolean);
  const amounts = parseAmounts(t);
  const strong = amounts.filter((a) => a.strong);
  const pick = (strong.length ? strong : amounts)[0];
  const distinct = [...new Set((strong.length ? strong : amounts).map((a) => a.value))];
  if (distinct.length > 1 && strong.length > 1) res.ambiguous.amount = distinct;
  let intent = null, kind = null, dir = null, type = null;
  const has = (re) => re.test(t);
  if (has(/o'tkaz(dim|ma)|ko'chir(dim|ma)|almashtir(dim)?|konvert/) && !has(/mijoz|qarz/)) intent = 'transfer';
  else if (has(/qarz/)) {
    intent = 'debt';
    if (has(/qarz(ni|ini)? (qaytar|to'la|uzdi)|qaytardi|qaytardim/)) { intent = 'unknown'; res.hint = 'debtPay'; }
    else if (has(/menga.*qarz (berdi|bergan)|qarz oldim|qarzga oldim|qarz olindi|qarz so'radim|dan qarz/)) dir = 'i_owe';
    else if (has(/qarz berdim|qarz bergan edim|ga qarz bergan|qarz berildi/)) dir = 'owed_to_me';
    else if (has(/qarz (berdi|bergan)/)) dir = null;
  } else if (has(/sotib oldim|ketdi|ketti|chiqib ketdi|sarf bo'ldi|sarflandi|xarid|harid|sarfladim|sarf qildim|xarajat|chiqim|to'ladim|to'lab berdim|to'landi|to'lov qildim|berdim|sotib olindi|ishlatdim/)) { intent = 'tx'; type = 'expense'; kind = 'exp'; }
  else if (has(/oldim|olindi|tushdi|tushum|keldi|daromad|kirim|to'ladi|to'lab berdi|to'lov oldim|topdim|ishladim|avans/)) { intent = 'tx'; type = 'income'; kind = has(/avans/) ? 'advance' : 'sale'; }
  if (kind === 'advance' && has(/avans berdim/)) { type = 'expense'; kind = 'exp'; }
  res.intent = intent || 'unknown';

  // hisoblar
  const accounts = doc.accounts.filter((a) => !a.archived);
  const accHits = matchNames(words, accounts, (a) => a.name);
  const curHint = pick && pick.cur;
  let accs = accHits.map((h) => h.it);
  if (!accs.length && curHint) accs = accounts.filter((a) => a.currency === curHint);
  else if (accs.length > 1 && curHint) { const f = accs.filter((a) => a.currency === curHint); if (f.length) accs = f; }
  if (!accs.length && accounts.length === 1 && res.intent !== 'transfer') accs = [accounts[0]];

  const amount = pick ? pick.value : null;
  if (res.intent === 'transfer') {
    const fromW = words.filter((w) => /(dan|ndan)$/.test(w)), toW = words.filter((w) => /(ga|ka|qa)$/.test(w));
    const from = matchNames(fromW, accounts, (a) => a.name)[0], to = matchNames(toW, accounts, (a) => a.name)[0];
    res.tx = { type: 'transfer', kind: 'transfer', amount, account_id: from && from.it.id, to_account_id: to && to.it.id, date: d.date || todayStr, note: orig };
    if (!amount) res.missing.push('amount'); if (!res.tx.account_id) res.missing.push('account'); if (!res.tx.to_account_id) res.missing.push('to_account');
    if (res.tx.account_id && res.tx.account_id === res.tx.to_account_id) { res.tx.to_account_id = undefined; res.missing.push('to_account'); }
    return res;
  }
  if (res.intent === 'unknown') { if (!amount) res.missing.push('amount'); return { ...res, ok: !!amount, tx: amount ? { amount, date: d.date || todayStr, note: orig } : undefined, missing: [...res.missing, 'type'] }; }

  // mijoz / loyiha
  const cl = matchNames(words, doc.clients, (c) => c.name), pr = matchNames(words, doc.projects.filter((p) => p.status !== 'cancelled'), (p) => p.name);
  const top = (hits) => (hits.length > 1 && hits[0].score === hits[1].score && hits[0].len === hits[1].len ? null : hits[0]);
  let client = top(cl), project = top(pr);
  if (cl.length > 1 && !client) res.ambiguous.client = cl.slice(0, 4).map((h) => h.it.id);
  if (pr.length > 1 && !project) res.ambiguous.project = pr.slice(0, 4).map((h) => h.it.id);
  if (project && !client && project.it.client_id) client = { it: doc.clients.find((c) => c.id === project.it.client_id) };

  if (res.intent === 'debt') {
    const caps = orig.split(/\s+/).map((w) => w.replace(/[^\p{L}'’ʻ-]/gu, '')).filter((w) => /^\p{Lu}/u.test(w) && w.length >= 2 && !MONTHS.includes(w.toLowerCase()) && !['Bugun', 'Kecha', 'Ertaga', 'Men', 'Menga'].includes(w));
    const strip = (w) => w.replace(/(dan|ga|ni|ning|da|ka|qa)$/i, '');
    let person = client ? client.it.name : caps.length ? strip(caps[0]) : '';
    if (!client && caps.length > 1 && new Set(caps.map(strip)).size > 1) res.ambiguous.person = [...new Set(caps.map(strip))].slice(0, 4);
    const acc = accs.length === 1 ? accs[0] : null;
    res.debt = { dir, person, client_id: client ? client.it.id : undefined, amount, account_id: acc ? acc.id : undefined, date: d.date || todayStr, note: orig };
    if (!amount) res.missing.push('amount'); if (!dir) res.missing.push('dir'); if (!person) res.missing.push('person');
    if (curHint) res.debt.currency = curHint;
    if (accs.length > 1) res.ambiguous.account = accs.map((a) => a.id);
    return res;
  }

  // kategoriya (taxmin sifatida belgilanadi)
  let cat = null;
  const cats = doc.categories.filter((c) => c.kind === type && !c.hidden);
  for (const c of cats) { const toks = norm(c.name).split(' ').filter((x) => x.length >= 4); if (toks.some((tk) => words.some((w) => stemMatch(w, tk)))) { cat = c; break; } }
  if (!cat) for (const [k, re, stem] of CAT_HINTS) if (k === type && re.test(t)) { cat = cats.find((c) => norm(c.name).includes(stem)) || null; if (cat) { res.guessed.category = true; break; } }

  res.tx = { type, kind, amount, account_id: accs.length === 1 ? accs[0].id : undefined, category_id: cat ? cat.id : undefined, project_id: project ? project.it.id : undefined, client_id: client ? client.it.id : undefined, date: d.date || todayStr, note: orig };
  if (project && curHint && project.it.currency !== curHint) res.guessed.currencyMismatch = true;
  if (!amount) res.missing.push('amount');
  if (!res.tx.account_id) { res.missing.push('account'); if (accs.length > 1) res.ambiguous.account = accs.map((a) => a.id); }
  return res;
}

/* ---------- yordamchi: savollarga javob ---------- */
const money = (cur, n) => M.fmtMoney(cur, n);
const joinCur = (obj, f) => { const e = Object.entries(obj || {}); return e.length ? e.map(([c, v]) => f(c, v)).join(' · ') : null; };
const PER_NAME = { today: 'bugun', week: 'bu hafta', month: 'bu oy', last_month: 'o‘tgan oy', year: 'bu yil' };

export function ask(doc, text, now) {
  const t = norm(text);
  const out = (text2, extra = {}) => ({ ok: true, text: text2, ...extra });
  if (!t) return { ok: false, text: 'Savolingizni yozing. Masalan: «Bu oy qancha foyda qildim?»' };
  const basisBase = 'Hisob-kitob asosi: bekor qilinmagan operatsiyalar; hisoblar orasidagi o‘tkazmalar va qarz harakatlari foydaga kirmaydi; valyutalar alohida hisoblanadi.';
  const perKey = /o'tgan oy|oldingi oy/.test(t) ? 'last_month' : /bugun/.test(t) ? 'today' : /hafta/.test(t) ? 'week' : /yil/.test(t) ? 'year' : 'month';
  const per = M.period(doc, perKey, undefined, undefined, now), label = `${PER_NAME[perKey]} (${per.from} — ${per.to})`;
  const dash = M.dashboard(doc, { period: perKey }, now);
  const none = (what) => out(`${what} bo‘yicha ma’lumot topilmadi.`, { basis: basisBase });

  if (/kimlar(dan)?.*(pul )?(olishim|olinadi|qarz)|menga kim.*qarz|kim(lar)? menga|mendan olinadigan|debitor|kimdan.*olish/.test(t)) {
    const rows = [];
    for (const d of doc.debts) { const v = M.debtView(doc, d); if (d.dir === 'owed_to_me' && v.status !== 'cancelled' && v.left > 0) rows.push({ who: d.person, amount: v.left, currency: d.currency, why: 'qarz' + (d.due ? `, muddat ${d.due}` : '') }); }
    for (const p of doc.projects) { if (p.status === 'cancelled') continue; const f = M.projectFinance(doc, p); if (f.remaining > 0) { const c = p.client_id && doc.clients.find((x) => x.id === p.client_id); rows.push({ who: c ? c.name : '—', amount: f.remaining, currency: p.currency, why: `«${p.name}» loyihasi qoldig‘i` }); } }
    if (!rows.length) return out('Hozircha sizga qaytarilishi kerak bo‘lgan pul yo‘q.', { basis: 'Asos: ochiq qarzlar va loyihalarning to‘lanmagan qoldig‘i.' });
    return out('Sizga to‘lashi kerak:\n' + rows.map((r) => `• ${r.who} — ${money(r.currency, r.amount)} (${r.why})`).join('\n'), { basis: 'Asos: ochiq qarzlar va loyihalarning to‘lanmagan qoldig‘i. Jami: ' + joinCur(dash.owedToMe, money) });
  }
  if (/kimga.*(qarz|to'lash)|to'lashim kerak|qarzim|majburiyat/.test(t) && !/kelasi|keyingi/.test(t)) {
    const rows = doc.debts.map((d) => M.debtView(doc, d)).filter((v) => v.dir === 'i_owe' && v.status !== 'cancelled' && v.left > 0);
    if (!rows.length) return out('Hozircha to‘lashingiz kerak bo‘lgan qarz yo‘q.', { basis: 'Asos: ochiq qarzlar.' });
    return out('Siz to‘lashingiz kerak:\n' + rows.map((v) => `• ${v.person} — ${money(v.currency, v.left)}${v.due ? ` (muddat ${v.due})` : ''}`).join('\n'), { basis: 'Asos: ochiq qarzlar. Jami: ' + joinCur(dash.iOwe, money) });
  }
  if (/kelasi|keyingi|yaqin/.test(t) && /(to'lov|to'lash|tushum|muddat)/.test(t)) {
    const days = /hafta/.test(t) ? 7 : /oy/.test(t) ? 30 : 14, up = M.upcoming(doc, now, days).filter((u) => u.days >= -3650 && u.kind !== 'project');
    if (!up.length) return out(`Kelasi ${days} kunda belgilangan to‘lov yo‘q.`, { basis: 'Asos: muddati belgilangan qarzlar va takroriy xarajatlar.' });
    return out(`Kelasi ${days} kundagi to‘lovlar:\n` + up.map((u) => `• ${u.date} — ${u.title}: ${money(u.currency, u.amount)} (${u.type === 'pay' ? 'to‘lashim kerak' : 'olishim kerak'}${u.days < 0 ? `, ${-u.days} kun kechikkan` : ''})`).join('\n'), { basis: 'Asos: muddati belgilangan qarzlar va takroriy xarajatlar.' });
  }
  if (/qaysi loyiha|eng (ko'p|katta) (daromad|foyda)/.test(t) && /loyiha/.test(t)) {
    const rep = M.report(doc, { period: 'all' }, now);
    if (!rep.projects.length) return none('Loyihalar');
    const key = /foyda/.test(t) ? 'profit' : 'income', top = [...rep.projects].sort((a, b) => b[key] - a[key])[0];
    return out(`Eng ${key === 'profit' ? 'foydali' : 'ko‘p daromad keltirgan'} loyiha — «${top.name}»: daromad ${money(top.currency, top.income)}, xarajat ${money(top.currency, top.expense)}, foyda ${money(top.currency, top.profit)}.`, { basis: 'Davr: barcha vaqt. ' + basisBase });
  }
  if (/solishtir|taqqosla|oxirgi (\d|uch|ikki|to'rt|besh|olti) oy/.test(t)) {
    const n = /ikki|\b2\b/.test(t) ? 2 : /to'rt|\b4\b/.test(t) ? 4 : /besh|\b5\b/.test(t) ? 5 : /olti|\b6\b/.test(t) ? 6 : 3, rep = M.report(doc, { period: 'month' }, now), ms = rep.months.slice(-n);
    const what = /daromad/.test(t) ? 'income' : /foyda/.test(t) ? 'profit' : 'expense', wl = { income: 'daromad', profit: 'foyda', expense: 'xarajat' }[what];
    const lines = []; for (const c of rep.currencies) lines.push(`${c}: ` + ms.map((m) => `${m.ym} — ${money(c, m.pl[c][what])}`).join(' | '));
    if (!lines.length) return none('Oylar');
    return out(`Oxirgi ${n} oy ${wl}i:\n` + lines.join('\n'), { basis: `Davr: oxirgi ${n} oy. ` + basisBase });
  }
  if (/foyda/.test(t)) {
    const r = joinCur(dash.pl, (c, v) => `${money(c, v.profit)} (daromad ${money(c, v.income)}, xarajat ${money(c, v.expense)})`);
    return r ? out(`${label[0].toUpperCase() + label.slice(1)} sof foyda: ${r}.`, { basis: 'Sof foyda = daromad − xarajat. ' + basisBase }) : none(label);
  }
  if (/daromad|kirim|tushum/.test(t) && /qancha|jami|necha/.test(t)) { const r = joinCur(dash.pl, (c, v) => money(c, v.income)); return r ? out(`${label[0].toUpperCase() + label.slice(1)} daromad: ${r}.`, { basis: basisBase }) : none(label); }
  if (/eng (katta|ko'p)/.test(t) && /xarajat/.test(t)) {
    const rep = M.report(doc, { period: perKey }, now); if (!rep.categories.length) return none(label); const c = rep.categories[0];
    return out(`${label[0].toUpperCase() + label.slice(1)} eng katta xarajat kategoriyasi — ${c.icon} ${c.name}: ${money(c.currency, c.amount)}.`, { basis: basisBase });
  }
  if (/xarajat|sarf|chiqim/.test(t) && /qancha|jami|necha/.test(t)) { const r = joinCur(dash.pl, (c, v) => money(c, v.expense)); return r ? out(`${label[0].toUpperCase() + label.slice(1)} xarajat: ${r}.`, { basis: basisBase }) : none(label); }
  if (/qancha pul|balans|hisobimda|pulim|mavjud pul|hamyon/.test(t)) {
    if (!dash.accounts.length) return none('Hisoblar');
    return out('Hozirgi qoldiq:\n' + dash.accounts.map((a) => `• ${a.name} — ${money(a.currency, a.balance)}`).join('\n') + '\n\nJami: ' + joinCur(dash.total, money), { basis: 'Asos: hisoblardagi joriy qoldiq (boshlang‘ich qoldiq + barcha bekor qilinmagan harakatlar).' });
  }
  if (/vazifa/.test(t)) { const o = doc.tasks.filter((x) => !x.done); return out(o.length ? `Bajarilmagan vazifalar (${o.length}):\n` + o.slice(0, 10).map((x) => `• ${x.title}${x.due ? ` — ${x.due}` : ''}`).join('\n') : 'Barcha vazifalar bajarilgan.'); }
  return { ok: false, text: 'Savolni tushunmadim. Masalan, so‘rang:\n• Bu oy qancha foyda qildim?\n• Qaysi loyiham eng ko‘p daromad keltirdi?\n• Kimlardan pul olishim kerak?\n• Kelasi hafta qanday to‘lovlarim bor?\n• Oxirgi uch oy xarajatlarimni solishtir.' };
}

export const ASK_EXAMPLES = ['Bu oy qancha foyda qildim?', 'Qaysi loyiham eng ko‘p daromad keltirdi?', 'Kimlardan pul olishim kerak?', 'Kelasi hafta qanday to‘lovlarim bor?', 'Oxirgi uch oy xarajatlarimni solishtir'];
