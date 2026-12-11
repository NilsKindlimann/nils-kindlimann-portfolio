// Zugriff auf PostgreSQL. Alle SQL-Abfragen des Servers stehen hier, parametrisiert ($1, $2 …).
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { VIDEOS } from '../src/content.js';

export function createDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error('DATABASE_URL fehlt (siehe .env.example)');
  const pool = new pg.Pool({ connectionString: url, max: 5 });

  return {
    // Schema anlegen und die Videos beim allerersten Start aus content.js übernehmen
    async migrate() {
      await pool.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
      const { rows } = await pool.query('SELECT count(*)::int AS n FROM videos');
      if (rows[0].n === 0) {
        for (const [i, v] of VIDEOS.entries()) {
          await pool.query(
            'INSERT INTO videos (position, title, tag, text, img, yt, url) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (title) DO NOTHING',
            [i, v.title, v.tag, v.text, v.img, v.yt ?? null, v.url],
          );
        }
      }
    },
    async ping() {
      await pool.query('SELECT 1');
      return true;
    },
    async videos() {
      const { rows } = await pool.query('SELECT title, tag, text, img, yt, url FROM videos WHERE visible ORDER BY position, id');
      return rows.map((r) => (r.yt ? r : { ...r, yt: undefined }));
    },
    async addMessage({ name, email, message }) {
      const { rows } = await pool.query('INSERT INTO messages (name, email, message) VALUES ($1, $2, $3) RETURNING id, created_at', [name, email, message]);
      return rows[0];
    },
    async messages(limit = 100) {
      const { rows } = await pool.query('SELECT id, name, email, message, created_at FROM messages ORDER BY created_at DESC LIMIT $1', [limit]);
      return rows;
    },
    async counter(key) {
      const { rows } = await pool.query('SELECT value FROM counters WHERE key = $1', [key]);
      return Number(rows[0]?.value ?? 0);
    },
    async increment(key) {
      const { rows } = await pool.query(
        'INSERT INTO counters (key, value) VALUES ($1, 1) ON CONFLICT (key) DO UPDATE SET value = counters.value + 1 RETURNING value',
        [key],
      );
      return Number(rows[0].value);
    },
    end: () => pool.end(),
  };
}
