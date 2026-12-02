-- R2 yoqilmagan bo'lsa, admin paneldan yuklangan rasmlar shu jadvalda saqlanadi (base64, ~1.4 MB gacha).
CREATE TABLE media (
  key TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  data TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
