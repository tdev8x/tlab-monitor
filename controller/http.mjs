import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { Invalid, check } from './engine.mjs';

const roles = new Map(
  Object.entries({
    alerts: 'ingest',
    propose: 'ingest',
    metrics: 'ingest',
    decision: 'approve',
    history: 'read',
    memory: 'read',
  }),
);

export function server(run, keys) {
  const values = ['ingest', 'approve', 'read'].map((role) => keys[role]);
  check(
    new Set(values).size === 3 &&
      values.every((v) => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v)),
  );
  return createServer({ requestTimeout: 15000 }, async (req, res) => {
    const reply = (code, data = {}) => {
      res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    const route = req.url.slice(1);
    if (!roles.has(route)) return reply(404);
    if (req.method !== 'POST') return reply(405);
    const auth = Buffer.from(req.headers.authorization || '');
    const expected = Buffer.from('Bearer ' + keys[roles.get(route)]);
    if (auth.length !== expected.length || !timingSafeEqual(auth, expected)) return reply(401);
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return reply(415);
    try {
      const parts = [];
      let size = 0;
      for await (const part of req) {
        size += part.length;
        if (size > 1024 * 1024) return reply(413);
        parts.push(part);
      }
      let body;
      try {
        body = JSON.parse(Buffer.concat(parts).toString('utf8'));
      } catch {
        return reply(400);
      }
      reply(200, await run(route, body));
    } catch (err) {
      if (err instanceof Invalid) return reply(400);
      console.error('Request failed', route);
      reply(500);
    }
  });
}
