// Cloudflare Workers AI: kunlik bepul limit (10 000 "neyron", UTC 00:00 da yangilanadi) ichida ishlash.
// Barcha AI chaqiruvlari (agent, guruh xabarlarini o'qish, qidiruv tushunish) shu yerdan o'tadi:
// - model limit qolganiga qarab tanlanadi (kuchli -> o'rtacha -> eng arzon), limit tugasa chaqiruv to'xtaydi;
// - guruh xabarlarini o'qish kunlik byudjetning 35% idan, qidiruv tushunish 15% idan oshmaydi (agent qolganidan foydalanadi).

export const MODELS = {
  big: { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', style: 'chat', rin: 26668, rout: 204805 },       // eng kuchli, ko'p tilli
  mid: { id: '@cf/mistralai/mistral-small-3.1-24b-instruct', style: 'chat', rin: 31876, rout: 50505 },       // tez, ancha arzon
  small: { id: '@cf/openai/gpt-oss-20b', style: 'responses', rin: 18182, rout: 27273 },                      // eng arzon (neyron hisobini o'zi qaytaradi)
};
const ORDER = ['big', 'mid', 'small'];
const CAP = { ingest: 0.35, query: 0.15 }; // kunlik byudjetdan ulush (agent uchun cheklov yo'q)

export class BudgetError extends Error { constructor(msg = 'AI kunlik limiti tugadi') { super(msg); this.code = 'BUDGET'; } }

const today = () => new Date().toISOString().slice(0, 10);

// Javobdan matn va ishlatilgan neyronni ajratadi (ikki xil API shakli: chat va responses)
function parseOut(model, out) {
  if (model.style === 'responses') {
    const parts = (out.output || []).filter((x) => x.type === 'message').flatMap((x) => x.content || []).map((c) => c.text).filter(Boolean);
    const u = out.usage || {};
    return { text: parts.join('\n'), neurons: u.neurons ?? ((u.input_tokens || 300) * model.rin + (u.output_tokens || 200) * model.rout) / 1e6 };
  }
  const u = out.usage || {};
  const text = out.choices?.[0]?.message?.content ?? (typeof out.response === 'string' ? out.response : JSON.stringify(out.response ?? ''));
  return { text, neurons: ((u.prompt_tokens || 400) * model.rin + (u.completion_tokens || 150) * model.rout) / 1e6 };
}

export function createRunner({ ai, db, daily = 10000 }) {
  const q = (sql, ...a) => db.prepare(sql).get(...a);
  const used = (cat) => (cat ? q('SELECT COALESCE(SUM(neurons), 0) AS n FROM ai_budget WHERE day = ? AND cat = ?', today(), cat).n : q("SELECT COALESCE(SUM(neurons), 0) AS n FROM ai_budget WHERE day = ? AND cat != '_exhausted'", today()).n);
  const record = (cat, neurons) => db.prepare('INSERT INTO ai_budget (day, cat, neurons) VALUES (?, ?, ?) ON CONFLICT(day, cat) DO UPDATE SET neurons = neurons + excluded.neurons').run(today(), cat, neurons);
  const exhausted = () => !!q("SELECT 1 AS x FROM ai_budget WHERE day = ? AND cat = '_exhausted'", today());

  // Qaysi tartibda modellarni sinash kerak (bo'sh bo'lsa — limit tugagan)
  function plan(cat) {
    if (exhausted()) return [];
    const f = used() / daily;
    if (CAP[cat] && used(cat) / daily >= CAP[cat]) return [];
    let start = f < 0.5 ? 0 : f < 0.8 ? 1 : f < 0.97 ? 2 : -1;
    if (start < 0) return [];
    if (cat !== 'agent') start = Math.max(start, 1); // ingest/query hech qachon eng qimmat modelni ishlatmaydi
    return ORDER.slice(start);
  }

  // req: { messages, schema?, max_tokens?, temperature? }  ->  matn (assistant javobi)
  async function run(cat, req) {
    const tiers = plan(cat);
    if (!tiers.length) throw new BudgetError();
    let lastErr;
    for (const name of tiers) {
      const model = MODELS[name];
      try {
        const input = model.style === 'responses'
          ? { input: req.messages, reasoning: { effort: 'low' }, max_output_tokens: Math.max(req.max_tokens || 300, 400) }
          : { messages: req.messages, ...(req.schema && { response_format: { type: 'json_schema', json_schema: req.schema } }), max_tokens: req.max_tokens || 300, temperature: req.temperature ?? 0 };
        const out = await Promise.race([ai.run(model.id, input), new Promise((_, rej) => setTimeout(() => rej(new Error('AI timeout')), 25000))]); // osilib qolmasin
        const { text, neurons } = parseOut(model, out);
        record(cat, neurons);
        return text;
      } catch (e) {
        const msg = String(e);
        if (/4006|daily free allocation|neurons/i.test(msg) && !/deprecated/i.test(msg)) { db.prepare("INSERT OR IGNORE INTO ai_budget (day, cat, neurons) VALUES (?, '_exhausted', 1)").run(today()); throw new BudgetError(); }
        lastErr = e; // model vaqtincha ishlamasa keyingisini sinaymiz
      }
    }
    throw lastErr;
  }

  const status = () => ({ day: today(), used: Math.round(used()), daily, percent: Math.round((used() / daily) * 100), exhausted: exhausted(),
    by_cat: Object.fromEntries(['agent', 'ingest', 'query'].map((c) => [c, Math.round(used(c))])), tiers: { agent: plan('agent'), ingest: plan('ingest') } });
  return { run, status, plan };
}

// Matndan JSON obyektini ajratib oladi (model ba'zan ortiqcha matn qo'shadi)
export function extractJson(text) {
  const s = String(text || '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}
