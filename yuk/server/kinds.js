// E'lon turlari: cargo (yuk), transport (mashina), trailer (prisep/tirkama).
// Bazada trailer = kind 'transport' + is_trailer = 1 (jadval cheklovini o'zgartirmaslik uchun).
export const KINDS = ['cargo', 'transport', 'trailer'];
export const normKind = (k) => (KINDS.includes(k) ? k : 'cargo');
export const kindSql = (kind, a = 'l') => (kind === 'trailer' ? `(${a}.kind = 'transport' AND ${a}.is_trailer = 1)` : kind === 'transport' ? `(${a}.kind = 'transport' AND ${a}.is_trailer = 0)` : `${a}.kind = 'cargo'`);
export const dbKind = (k) => (k === 'trailer' ? { kind: 'transport', is_trailer: 1 } : { kind: k === 'transport' ? 'transport' : 'cargo', is_trailer: 0 });
export const kindOf = (l) => (l.kind === 'cargo' ? 'cargo' : l.is_trailer ? 'trailer' : 'transport');
