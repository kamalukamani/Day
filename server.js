// Game server: serves the game files and keeps the ranking.
// Set DATABASE_URL (a Postgres address) to keep the ranking for good.
// Without it the ranking lives in memory and is lost when the server restarts.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const FILES = { '/': 'index.html', '/index.html': 'index.html', '/face.js': 'face.js', '/balance.js': 'balance.js', '/hero.js': 'hero.js', '/world.js': 'world.js', '/game.js': 'game.js' };
const SKINS = ['normal', 'ink', 'marshal', 'neon'], SLOTS = ['glove', 'neck', 'cape', 'boots'], LIMIT = 200;

let pool = null; const memory = new Map();
async function openDb() {
  if (!process.env.DATABASE_URL) return console.log('No DATABASE_URL: ranking is kept in memory only');
  const { Pool } = require('pg');
  pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
  pool.on('error', e => console.error('Database connection:', e.message));
  await pool.query('CREATE TABLE IF NOT EXISTS ranks (id text PRIMARY KEY, best integer NOT NULL, data jsonb NOT NULL, updated timestamptz NOT NULL DEFAULT now())');
  console.log('Ranking is kept in Postgres');
}
async function list() {
  if (pool) return (await pool.query('SELECT id, data FROM ranks ORDER BY best DESC, updated ASC LIMIT $1', [LIMIT])).rows;
  return [...memory].map(([id, data]) => ({ id, data })).sort((a, b) => b.data.best - a.data.best).slice(0, LIMIT);
}
async function put(id, d) {
  if (pool) return pool.query('INSERT INTO ranks (id, best, data) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET best = $2, data = $3, updated = now()', [id, d.best, JSON.stringify(d)]);
  if (!memory.has(id) && memory.size >= 5000) memory.delete(memory.keys().next().value);
  memory.set(id, d);
}

const num = (v, lo, hi) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; };
function clean(d) {
  const name = String(d.name || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 14);
  if (!name) return null;
  const gear = {}; for (const s of SLOTS) gear[s] = Math.floor(num(d.gear && d.gear[s], -1, 4));
  return { name, best: Math.floor(num(d.best, 1, 9999)), pts: Math.floor(num(d.pts, 0, 1e6)), skin: SKINS.includes(d.skin) ? d.skin : 'normal', gear,
    atk: num(d.atk, 1, 1e60), hp: num(d.hp, 1, 1e60), crit: num(d.crit, 0, 1), cdmg: num(d.cdmg, 1, 1e4), spd: num(d.spd, .1, 50) };
}

// at most 40 saves a minute from one address
const hits = new Map(); setInterval(() => hits.clear(), 60000).unref();
function tooMany(req) { const f = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress, n = (hits.get(f) || 0) + 1; hits.set(f, n); return n > 40; }
function json(res, code, body) { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); }
function readBody(req) {
  return new Promise((ok, no) => { let n = 0; const a = []; req.on('data', c => { n += c.length; if (n > 4096) { no(new Error('too large')); req.destroy(); } else a.push(c); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(a).toString('utf8'))); } catch (e) { no(e); } }); req.on('error', no); });
}

const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  try {
    if (url === '/api/ranks' && req.method === 'GET') return json(res, 200, { rows: await list() });
    if (url === '/api/ranks' && req.method === 'POST') {
      if (tooMany(req)) return json(res, 429, { error: 'slow down' });
      let b; try { b = await readBody(req); } catch (e) { return json(res, 400, { error: 'bad request' }); }
      if (!b || typeof b.key !== 'string' || !/^[a-f0-9]{32}$/.test(b.key)) return json(res, 400, { error: 'bad key' });
      const d = clean(b.data || {}); if (!d) return json(res, 400, { error: 'name needed' });
      // the public id is a hash of the player's secret key, so nobody can write over someone else's row
      const id = crypto.createHash('sha256').update(b.key).digest('hex').slice(0, 20);
      await put(id, d); return json(res, 200, { id });
    }
    const f = FILES[url]; if (!f || !['GET', 'HEAD'].includes(req.method)) { res.writeHead(404); return res.end('Not found'); }
    const file = path.join(__dirname, f), st = fs.statSync(file), tag = `"${st.size}-${Math.floor(st.mtimeMs)}"`;
    const h = { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache', ETag: tag, 'X-Content-Type-Options': 'nosniff' };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, h); return res.end(); }
    res.writeHead(200, h); if (req.method === 'HEAD') return res.end(); fs.createReadStream(file).pipe(res);
  } catch (e) { console.error(e.message); if (!res.headersSent) json(res, 500, { error: 'server error' }); else res.end(); }
});
const port = process.env.PORT || 3000;
openDb().catch(e => { console.error('Could not open the database, using memory instead:', e.message); pool = null; }).then(() => server.listen(port, '0.0.0.0', () => console.log('Game running on port ' + port)));
