-- Uma linha por duelo; `data` é o Duel de server/duel.ts em JSON. `rev` protege escritas simultâneas.
CREATE TABLE duel (
  code TEXT PRIMARY KEY,
  a_hash TEXT NOT NULL UNIQUE,
  rev INTEGER NOT NULL,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX duel_expires ON duel (expires);
CREATE INDEX duel_created ON duel (created);
