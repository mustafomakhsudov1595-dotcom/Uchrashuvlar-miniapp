// Eski WebView'lar uchun kichik polifillar
if (!Array.prototype.at) Object.defineProperty(Array.prototype, 'at', { value(n) { n = Math.trunc(n) || 0; if (n < 0) n += this.length; return this[n]; }, writable: true, configurable: true });
if (!String.prototype.replaceAll) Object.defineProperty(String.prototype, 'replaceAll', { value(a, b) { return a instanceof RegExp ? this.replace(a, b) : this.split(a).join(b); }, writable: true, configurable: true });
if (!Object.hasOwn) Object.hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
if (!window.structuredClone) window.structuredClone = (v) => JSON.parse(JSON.stringify(v));
if (!Blob.prototype.arrayBuffer) Blob.prototype.arrayBuffer = function () { const b = this; return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsArrayBuffer(b); }); };
if (!Promise.allSettled) Promise.allSettled = (ps) => Promise.all(Array.from(ps, (p) => Promise.resolve(p).then((value) => ({ status: 'fulfilled', value }), (reason) => ({ status: 'rejected', reason }))));
