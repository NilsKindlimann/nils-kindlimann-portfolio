-- Datenbank-Schema. Wird beim Start ausgeführt; IF NOT EXISTS macht es wiederholbar.

-- Nachrichten aus dem Kontaktformular (Mail-App im Handy)
CREATE TABLE IF NOT EXISTS messages (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  message    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Video-Projekte für den Tab «NK Studios · Watch» auf dem Monitor
CREATE TABLE IF NOT EXISTS videos (
  id       SERIAL PRIMARY KEY,
  position INT NOT NULL DEFAULT 0,
  title    TEXT NOT NULL UNIQUE,
  tag      TEXT NOT NULL DEFAULT '',
  text     TEXT NOT NULL DEFAULT '',
  img      TEXT NOT NULL DEFAULT '',
  yt       TEXT,
  url      TEXT NOT NULL DEFAULT '',
  visible  BOOLEAN NOT NULL DEFAULT TRUE
);

-- Zähler, z. B. wie oft die Katze gestreichelt wurde
CREATE TABLE IF NOT EXISTS counters (
  key   TEXT PRIMARY KEY,
  value BIGINT NOT NULL DEFAULT 0
);
