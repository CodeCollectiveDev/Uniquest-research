const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { Pool } = require('pg');

const { DATABASE_URL, ADMIN_PASSWORD, CORS_ORIGIN, PORT = 3000 } = process.env;
if (!DATABASE_URL || !ADMIN_PASSWORD) throw new Error('Set DATABASE_URL and ADMIN_PASSWORD');
const pool = new Pool({ connectionString: DATABASE_URL });
const origins = (CORS_ORIGIN || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
const COLS = ['q1','q1_other','q2','q3','q3_other','q4','q5','q6','waitlist'];

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: origins }));
app.use(express.json({ limit: '10kb' }));
const wrap = fn => (req, res, next) => fn(req, res).catch(next);
// Generous limit: many students can share one campus Wi-Fi address
const limit = rateLimit({ windowMs: 60000, limit: 60 });

app.get('/health', (req, res) => res.json({ ok: true }));

// One row per respondent: the waitlist step updates the same row
app.post('/api/responses', limit, wrap(async (req, res) => {
  const b = req.body || {};
  if (!/^[\w-]{8,64}$/.test(b.id || '')) return res.status(400).json({ ok: false });
  const vals = COLS.map(c => {
    const v = Array.isArray(b[c]) ? b[c].join(', ') : b[c];
    return v ? String(v).slice(0, 300) : null;
  });
  await pool.query(
    `INSERT INTO responses (id, ${COLS}) VALUES ($1, ${COLS.map((_, i) => '$' + (i + 2))})
     ON CONFLICT (id) DO UPDATE SET ${COLS.map(c => `${c} = EXCLUDED.${c}`)}`,
    [b.id, ...vals]);
  res.json({ ok: true });
}));

app.get('/api/admin/responses', rateLimit({ windowMs: 60000, limit: 30 }), wrap(async (req, res) => {
  if (req.get('x-admin-password') !== ADMIN_PASSWORD) return res.status(401).json({ ok: false });
  const { rows } = await pool.query('SELECT * FROM responses ORDER BY created_at DESC');
  res.json({ ok: true, data: rows });
}));

app.use((err, req, res, next) => { console.error(err); res.status(err.status || 500).json({ ok: false }); });

pool.query(`CREATE TABLE IF NOT EXISTS responses (id TEXT PRIMARY KEY, created_at TIMESTAMPTZ DEFAULT NOW(),
  ${COLS.map(c => c + ' TEXT')})`)
  .then(() => app.listen(PORT, () => console.log('API on ' + PORT)))
  .catch(e => { console.error(e); process.exit(1); });
