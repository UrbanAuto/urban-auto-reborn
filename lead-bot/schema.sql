-- Аналітика відвідувань: один рядок на перегляд сторінки (без IP, імен і cookie)
CREATE TABLE IF NOT EXISTS visits (
  pv TEXT PRIMARY KEY, sid TEXT NOT NULL, day TEXT NOT NULL, ts INTEGER NOT NULL,
  path TEXT NOT NULL, source TEXT, device TEXT, last_section TEXT, sections TEXT,
  scroll INTEGER DEFAULT 0, seconds INTEGER DEFAULT 0, contact TEXT DEFAULT '', lead INTEGER DEFAULT 0,
  n INTEGER NOT NULL DEFAULT 0 -- скільки разів перегляд доповнювали (колонку Worker додає й сам)
);
CREATE INDEX IF NOT EXISTS visits_day ON visits (day);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
