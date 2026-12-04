const VISITOR_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BOT = /bot|crawl|spider|slurp|headless|preview|lighthouse/i;
const PAGE = /^\/[\x21-\x7b\x7d\x7e]{0,63}$/;

function headers(origin) {
  const result = new Headers({ 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8', Vary: 'Origin' });
  if (origin) {
    result.set('Access-Control-Allow-Origin', origin);
    result.set('Access-Control-Allow-Headers', 'Content-Type');
    result.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  return result;
}

const json = (data, status, origin) => new Response(JSON.stringify(data), { status, headers: headers(origin) });

async function stats(db) {
  const count = sql => db.prepare(`SELECT COUNT(*) AS count FROM visits WHERE ${sql}`);
  const [online, today, monthly, total, countries, recent] = await db.batch([
    count("last_seen >= datetime('now', '-3 minutes')"),
    count("last_seen >= datetime('now', '+9 hours', 'start of day', '-9 hours')"),
    count("last_seen >= datetime('now', '-30 days')"),
    count('1'),
    db.prepare("SELECT country, COUNT(*) AS count FROM visits WHERE country != 'XX' GROUP BY country ORDER BY count DESC LIMIT 60"),
    db.prepare('SELECT country, trail, last_seen FROM visits ORDER BY last_seen DESC LIMIT 10'),
  ]);
  const number = result => Number(result.results[0]?.count ?? 0);
  return {
    online: number(online),
    today: number(today),
    monthly: number(monthly),
    total: number(total),
    countries: countries.results.map(row => ({ code: row.country, count: Number(row.count) })),
    recent: recent.results.map(row => ({
      code: row.country,
      trail: row.trail ? row.trail.split('|') : [],
      at: `${row.last_seen.replace(' ', 'T')}Z`,
    })),
  };
}

async function record(request, db) {
  const body = await request.json().catch(() => null);
  const visitorId = body?.visitorId;
  if (typeof visitorId !== 'string' || !VISITOR_ID.test(visitorId)) return false;
  if (BOT.test(request.headers.get('User-Agent') ?? '')) return true;
  const trail = (Array.isArray(body.trail) ? body.trail : []).filter(page => typeof page === 'string' && PAGE.test(page)).slice(-24).join('|');
  const country = /^[A-Z]{2}$/.test(request.cf?.country ?? '') ? request.cf.country : 'XX';
  await db
    .prepare(
      'INSERT INTO visits (visitor_id, country, trail) VALUES (?1, ?2, ?3) ' +
        'ON CONFLICT(visitor_id) DO UPDATE SET country = excluded.country, trail = excluded.trail, last_seen = CURRENT_TIMESTAMP',
    )
    .bind(visitorId, country, trail)
    .run();
  return true;
}

export default {
  async fetch(request, env) {
    const supplied = request.headers.get('Origin');
    const origin = supplied && env.ALLOWED_ORIGINS.split(',').map(value => value.trim()).includes(supplied) ? supplied : null;
    if (supplied && !origin) return json({ error: 'Origin not allowed' }, 403, null);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: headers(origin) });
    if (new URL(request.url).pathname !== '/api/visits') return json({ error: 'Not found' }, 404, origin);

    try {
      if (request.method === 'GET') return json(await stats(env.DB), 200, origin);
      if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405, origin);
      if (!origin) return json({ error: 'Origin required' }, 403, null);
      const { success } = await env.VISIT_LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
      if (!success) return json({ error: 'Too many requests' }, 429, origin);
      if (!(await record(request, env.DB))) return json({ error: 'Invalid visit' }, 400, origin);
      return json(await stats(env.DB), 200, origin);
    } catch {
      return json({ error: 'Database unavailable' }, 503, origin);
    }
  },
};
