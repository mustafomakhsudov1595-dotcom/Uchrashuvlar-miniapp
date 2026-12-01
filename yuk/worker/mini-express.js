// Workers uchun Express'ning kerakli qismini almashtiradi (wrangler `alias` orqali).
// app.js ishlatadigan imkoniyatlar: use/get/post/put/delete, :params, regex yo'llar,
// req.get/query/params/body/ip, res.status/json, async handlerlar.
function compile(path) {
  if (path instanceof RegExp) return { test: (p) => (path.test(p) ? {} : null) };
  const keys = [];
  const src = path.replace(/:([A-Za-z_]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; });
  const re = new RegExp(`^${src}$`);
  return { test: (p) => { const m = re.exec(p); return m ? Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) : null; } };
}

function express() {
  const layers = [];
  const add = (method, path, fns) => {
    if (typeof path === 'function') { fns = [path, ...fns]; path = null; }
    for (const fn of fns) layers.push({ method, prefix: method ? null : path, route: method && path ? compile(path) : null, fn });
  };
  const app = {
    use: (path, ...fns) => add(null, path, fns),
    get: (p, ...f) => add('GET', p, f),
    post: (p, ...f) => add('POST', p, f),
    put: (p, ...f) => add('PUT', p, f),
    delete: (p, ...f) => add('DELETE', p, f),
    async handle(request) {
      const url = new URL(request.url);
      const headers = Object.fromEntries([...request.headers].map(([k, v]) => [k.toLowerCase(), v]));
      const req = {
        method: request.method, path: url.pathname, headers, query: Object.fromEntries(url.searchParams), params: {}, body: {},
        ip: headers['cf-connecting-ip'] || 'unknown', get: (h) => headers[h.toLowerCase()],
      };
      let done;
      const result = new Promise((r) => { done = r; });
      const res = {
        code: 200,
        status(c) { this.code = c; return this; },
        json(o) { done(new Response(JSON.stringify(o), { status: this.code, headers: { 'content-type': 'application/json' } })); },
        sendFile(_, cb) { cb?.(new Error('static')); },
      };
      if (request.method !== 'GET' && request.method !== 'HEAD' && (headers['content-type'] || '').includes('json')) {
        try { req.body = (await request.json()) ?? {}; } catch { return Response.json({ error: "JSON noto'g'ri" }, { status: 400 }); }
      }
      let i = 0;
      const next = async () => {
        while (i < layers.length) {
          const l = layers[i++];
          if (l.method && l.method !== request.method) continue;
          if (!l.method && l.prefix && !(req.path === l.prefix || req.path.startsWith(l.prefix + '/'))) continue;
          if (l.route) { const p = l.route.test(req.path); if (!p) continue; req.params = p; }
          try { await l.fn(req, res, next); } catch (e) { console.error(e); res.status(500).json({ error: 'Server xatosi' }); }
          return;
        }
        res.status(404).json({ error: 'Topilmadi' });
      };
      next();
      return result;
    },
  };
  return app;
}
express.json = () => (req, res, next) => next(); // tanani handle() o'zi o'qiydi
express.static = () => (req, res, next) => next();
export default express;
