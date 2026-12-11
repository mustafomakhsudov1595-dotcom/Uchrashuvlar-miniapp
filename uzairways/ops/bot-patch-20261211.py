import re,json,sys
src=open('/tmp/uzw/body.bin','rb').read().decode('utf-8')
# --- split multipart: keep boundary parts, only touch index.js part ---
m=re.match(r'--([0-9a-f]+)\r?\n',src)
bd=m.group(1)
parts=src.split('--'+bd)
out=[]; patched=False
def rep(s,old,new,cnt=1):
    assert s.count(old)>=1, 'MISSING: '+old[:70]
    return s.replace(old,new,cnt)

NEWC=[("MRV","Минеральные Воды","Mineralnye Vody","Mineralnye Vody","مينيرالني فودي"),
("ROV","Ростов-на-Дону","Rostov-na-Donu","Rostov-on-Don","روستوف على الدون"),
("STW","Ставрополь","Stavropol","Stavropol","ستافروبول"),
("ASF","Астрахань","Astraxan","Astrakhan","أستراخان"),
("VOZ","Воронеж","Voronej","Voronezh","فورونيج"),
("SGC","Сургут","Surgut","Surgut","سورغوت"),
("OGZ","Владикавказ","Vladikavkaz","Vladikavkaz","فلاديكافكاز"),
("NAL","Нальчик","Nalchik","Nalchik","نالتشيك"),
("GRV","Грозный","Grozniy","Grozny","غروزني"),
("MMK","Мурманск","Murmansk","Murmansk","مورمانسك"),
("KEJ","Кемерово","Kemerovo","Kemerovo","كيميروفو"),
("TOF","Томск","Tomsk","Tomsk","تومسك"),
("ULV","Ульяновск","Ulyanovsk","Ulyanovsk","أوليانوفسك"),
("SAR","Саратов","Saratov","Saratov","ساراتوف"),
("PEZ","Пенза","Penza","Penza","بينزا"),
("IJK","Ижевск","Izhevsk","Izhevsk","إيجيفسك"),
("CSY","Чебоксары","Cheboksari","Cheboksary","تشيبوكساري"),
("REN","Оренбург","Orenburg","Orenburg","أورينبورغ"),
("YKS","Якутск","Yakutsk","Yakutsk","ياكوتسك"),
("UUD","Улан-Удэ","Ulan-Ude","Ulan-Ude","أولان أوده"),
("AAQ","Анапа","Anapa","Anapa","أناباا"),
("CIT","Шымкент","Shymkent","Shymkent","شيمكنت"),
("SCO","Актау","Aktau","Aktau","أكتاو"),
("KGF","Караганда","Karaganda","Karaganda","قره غندي"),
("GUW","Атырау","Atirau","Atyrau","أتيراو"),
("ASB","Ашхабад","Ashgabat","Ashgabat","عشق آباد"),
("DOH","Доха","Doha","Doha","الدوحة"),
("RUH","Эр-Рияд","Ar-Riyod","Riyadh","الرياض"),
("MLE","Мале","Male","Male","ماليه"),
("TLV","Тель-Авив","Tel-Aviv","Tel Aviv","تل أبيب"),
("DEL2","Нью-Дели","Nyu-Dehli","New Delhi","نيودلهي")]
NEWC=[c for c in NEWC if c[0]!="DEL2"]
cities_js='var __NEWC = '+json.dumps([{"code":a,"ru":b,"uz":c,"en":d,"ar":e} for a,b,c,d,e in NEWC],ensure_ascii=True)+';\nfor (const __c of __NEWC) if (!CITIES.some((k) => k.code === __c.code)) CITIES.push(__c);\n'

HELPERS=r'''
// ===== bot aqlli tushunish: imlo xatolari, shahar nomlarini topish (patch 2026-12-11) =====
const TGB_CYR = { а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"e",ж:"j",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"h",ц:"s",ч:"c",ш:"s",щ:"s",ъ:"",ы:"i",ь:"",э:"e",ю:"u",я:"a",қ:"k",ғ:"g",ҳ:"h",ў:"u",ҷ:"j",ӣ:"i",ӯ:"u" };
function tgbSkel(s) {
  let t = String(s ?? "").toLowerCase().replace(/[‘’ʻʼ`'´]/g, "");
  t = t.replace(/[Ѐ-ӿ]/g, (c) => TGB_CYR[c] ?? c);
  t = t.replace(/kh/g, "h").replace(/sh|ch|ts/g, "s").replace(/ph/g, "f").replace(/w/g, "v").replace(/x/g, "h").replace(/q/g, "k").replace(/y/g, "i").replace(/[^a-z]/g, "");
  if (!t) return "";
  t = t[0] + t.slice(1).replace(/[aeiou]/g, "");
  return t.replace(/(.)\1+/g, "$1");
}
function tgbLev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m || !n) return Math.max(m, n);
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
const TGB_STOP = new Set(["bilet","bilat","chipta","ciptha","bormi","borimi","narx","narhi","narhi","qancha","kerak","reys","reyslar","salom","assalom","aleykum","alaykum","valaykum","valoykum","vaalaykum","hayr","rahmat","price","ticket","tickets","flight","flights","need","want","have","there","from","with","your","fly","aviabilet","aviachipta","dekabr","yanvar","fevral","mart","aprel","iyun","iyul","avgust","sentabr","oktabr","noyabr","kuni","kun","sana","uchun","dan","gacha","boraman","borish","qaytish","ketish","olish","olib","bering","bormi","yoq","bor","qanday","keyin","hozir","ozi","menga","sizga","bizga"]);
const TGB_ALIAS = { "минводы": "MRV", "мин воды": "MRV", "минвод": "MRV", "минеральные воды": "MRV", "mineralnie vodi": "MRV", "minvodi": "MRV", "питер": "LED", "спб": "LED", "piter": "LED", "spb": "LED", "екб": "SVX", "ekb": "SVX", "нск": "OVB", "msk": "MOW", "мск": "MOW", "ташкент": "TAS", "toshkent": "TAS", "samarqand": "SKD", "самарқанд": "SKD", "москва": "MOW", "moskva": "MOW", "tashkent": "TAS" };
let TGB_CIDX = null;
function tgbCityIndex() {
  if (TGB_CIDX && TGB_CIDX.n === CITIES.length) return TGB_CIDX.v;
  const v = [];
  for (const c of CITIES) {
    const seen = new Set();
    for (const l of ["ru", "uz", "en", "ar"]) {
      const nm = c[l]; if (!nm || l === "ar") continue;
      for (const part of [nm, ...String(nm).split(/[\s\-]+/)]) {
        const sk = tgbSkel(part);
        if (sk.length >= 3 && !seen.has(sk) && !TGB_STOP.has(String(part).toLowerCase())) { seen.add(sk); v.push({ code: c.code, sk, full: part === nm, words: String(nm).split(/[\s\-]+/).length }); }
      }
    }
  }
  TGB_CIDX = { n: CITIES.length, v };
  return v;
}
function tgbFindCities(text) {
  const idx = tgbCityIndex();
  const words = String(text ?? "").toLowerCase().replace(/[^\p{L}\p{N}‘’ʻʼ`'\s-]/gu, " ").split(/\s+/).filter(Boolean);
  const hits = [];
  const used = new Array(words.length).fill(false);
  for (const n of [3, 2, 1]) {
    for (let i = 0; i + n <= words.length; i++) {
      if (used.slice(i, i + n).some(Boolean)) continue;
      let phrase = words.slice(i, i + n).join(" ");
      if (TGB_ALIAS[phrase]) { if (!hits.some((h) => h.code === TGB_ALIAS[phrase])) hits.push({ code: TGB_ALIAS[phrase], pos: i }); for (let k = i; k < i + n; k++) used[k] = true; continue; }
      if (n === 1 && /(dan|dagi|gacha|ning|ga|da|ni|ka|qa|га|да|ни|дан)$/i.test(phrase) && phrase.length > 5 && !idx.some((e) => e.sk === tgbSkel(phrase))) phrase = phrase.replace(/(dan|dagi|gacha|ning|ga|da|ni|ka|qa|га|да|ни|дан)$/i, "");
      if (n === 1 && (TGB_STOP.has(phrase) || phrase.length < 4)) continue;
      const sk = tgbSkel(phrase);
      if (sk.length < 3) continue;
      let best = null, bd = 99;
      for (const e of idx) {
        if (n > 1 && e.words < n) continue;
        const d = tgbLev(sk, e.sk);
        const lim = e.sk.length <= 4 ? 0 : e.sk.length <= 7 ? 1 : 2;
        if (d <= lim && d < bd && (n > 1 || e.words === 1 || e.full)) { bd = d; best = e; }
      }
      if (best && !hits.some((h) => h.code === best.code)) { hits.push({ code: best.code, pos: i }); for (let k = i; k < i + n; k++) used[k] = true; }
    }
  }
  return hits.sort((a, b) => a.pos - b.pos).map((h) => h.code);
}
const TGB_TKT2 = /bilet|bilat|chipta|ciptha|билет|чипта|ticket|борми|bormi|bor mi|бор ми|уч(иш|моқ|мок)|uch(ish|moq|ib)|reys|рейс|лет(и|ать|им)|fly|flight|aviabilet|авиа/i;
const TGB_DATE2 = /\d{1,2}\s*[.\/-]\s*\d{1,2}|\d{1,2}\s*(yan|fev|mar|apr|iyun|iyul|avg|sen|okt|noy|dek|янв|фев|мар|апр|мая|июн|июл|авг|сен|окт|ноя|дек)|(yan|fev|mar|apr|iyun|iyul|avg|sen|okt|noy|dek|янв|фев|апр|июн|июл|авг|сен|окт|ноя|дек)[a-zа-я]*\s*\d{1,2}|(bugun|ertaga|indinga|завтра|сегодня|послезавтра|tomorrow|today)/i;
function tgbTravelHint(text, cities) {
  const t = String(text ?? "");
  return !!(cities.length || TGB_TKT2.test(t) || TGB_DATE2.test(t) || /\b(\d)\s*(kishi|nafar|человек|чел|pax|adult|bola|ребен)/i.test(t) || /\+?\d[\d\s()-]{8,}\d/.test(t));
}
function tgbSmartHint(text, history) {
  const last = tgbFindCities(text);
  const prev = last.length ? [] : tgbFindCities(history.filter((h) => h.r === "u").slice(-3).map((h) => h.c).join(" . "));
  const names = (arr) => arr.map((c) => { const k = CITIES.find((x) => x.code === c); return `${c}=${k ? k.ru + "/" + k.en : c}`; }).join(", ");
  let h = "";
  if (last.length) h += `\nDETECTED CITIES IN THE CUSTOMER'S LAST MESSAGE (typos already corrected, in order of appearance): ${names(last)}. Treat these as the real cities the customer means.`;
  else if (prev.length) h += `\nCITIES MENTIONED EARLIER IN THIS CONVERSATION: ${names(prev)}.`;
  h += `\nUNDERSTANDING (very important): customers often write with typos, in Uzbek (Latin or Cyrillic), Russian, English or a mix, and in broken grammar. Always infer the most likely meaning. Examples: "bilet bormi/билет борми" = "are there tickets?"; "20 dekabirgacha" = "until/by December 20"; "Минирални вода тошкент" = "Mineralnye Vody - Tashkent flight"; "toshkentga" = "to Tashkent"; "moskvadan" = "from Moscow". NEVER refuse or say you cannot help when the message could be about a trip, a date, a city, tickets or prices - instead answer helpfully and ask ONE short clarifying question (which city to fly to/from, which date, how many passengers). Only refuse clearly unrelated topics (coding, politics, jokes, homework).\nBe professional: perfectly correct grammar in the reply language, warm tone, concise.`;
  return { last, prev, hint: h };
}
'''

def patch_index(s):
    # 1) cities
    j=s.find('var CITIES = ['); e=s.find('}];',j)+3
    s=s[:e]+'\n'+cities_js+s[e:]
    # 2) helpers before tgbAiAsk
    s=rep(s,'async function tgbAiAsk(env, lang, history, text, opts = {}) {',HELPERS+'\nasync function tgbAiAsk(env, lang, history, text, opts = {}) {')
    # 3) smart hint after kb
    s=rep(s,'const kb = await tgbKnowledge(env, lang);','const kb = await tgbKnowledge(env, lang);\n  const SM = tgbSmartHint(text, history);\n  const hasTravel = tgbTravelHint(text, SM.last);')
    s=rep(s,'\nCITY CODES: ${cities}\n\nKNOWLEDGE:','\nCITY CODES: ${cities}${SM.hint}\n\nKNOWLEDGE:')
    s=rep(s,'Use these codes: ${cities}`;','Use these codes: ${cities}.${SM.last.length ? " The customer\'s last message mentions these cities (typos corrected): " + SM.last.join(", ") + "." : ""} Messages with typos, mixed languages or Cyrillic Uzbek are still about travel if they mention a city, date, price or ticket; set topic to \\"travel\\" for them."`;')
    # 4) gating
    s=rep(s,'exj.topic === "other" && !exj.tickets) return { reply: tgbSafeText(lang), search: null, blocked: true };','exj.topic === "other" && !exj.tickets && !hasTravel) return { reply: tgbSafeText(lang), search: null, blocked: true };')
    s=rep(s,'  if (smalltalk) s = null;\n','  if (exj && typeof exj === "object" && SM.last.length && TGB_TKT2.test(text) && !exj.to) { exj.tickets = true; const nm = SM.last.filter((c) => c !== "MOW"); exj.to = nm[nm.length - 1] || null; exj.from = SM.last.find((c) => c !== exj.to) || "MOW"; }\n  if (smalltalk) s = null;\n')
    s=rep(s,'else if (exj && typeof exj === "object" && exj.tickets === false) s = null;','else if (exj && typeof exj === "object" && exj.tickets === false && !(SM.last.length && TGB_TKT2.test(text))) s = null;')
    # 5) greetings
    s=rep(s,'W("salom|salom alaykum|assalom|','W("salom|valoykum salom|valaykum salom|vaalaykum salom|vaalaykum assalom|valoykum assalom|va alaykum assalom|salom alaykum|assalom|')
    return s

for p in parts:
    if 'filename="index.js"' in p[:300]:
        hdr,body=p.split('\r\n\r\n',1) if '\r\n\r\n' in p else p.split('\n\n',1)
        sep='\r\n\r\n' if '\r\n\r\n' in p else '\n\n'
        tail=''
        # body ends with CRLF before next boundary
        core=body
        if core.endswith('\r\n'): core=core[:-2]; tail='\r\n'
        elif core.endswith('\n'): core=core[:-1]; tail='\n'
        core=patch_index(core)
        p=hdr+sep+core+tail
        patched=True
    out.append(p)
assert patched
open('/tmp/uzw/p/patched.bin','w',encoding='utf-8').write(('--'+bd).join(out))
print('ok',len(src),len(('--'+bd).join(out)))
