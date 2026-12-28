import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { advisor, providerOf } from '../controller/advisory.mjs';
import { normalize } from '../controller/evidence.mjs';

const files = new Map(
  [
    ['/', ['index.html', 'text/html']],
    ['/desk.css', ['desk.css', 'text/css']],
    ['/app.mjs', ['app.mjs', 'text/javascript']],
    ['/evidence.mjs', ['../controller/evidence.mjs', 'text/javascript']],
    ['/tdev.png', ['tdev.png', 'image/png']],
  ].map(([path, [file, type]]) => [path, [readFileSync(new URL(file, import.meta.url)), type]]),
);

export function createDesk(cfg, send) {
  const provider = providerOf(cfg);
  const ask = advisor(cfg, send);
  const server = createServer({ requestTimeout: 12000 }, async (req, res) => {
    const reply = (status, data, type = 'application/json') => {
      res.writeHead(status, {
        'Content-Type': type === 'image/png' ? type : type + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'none'",
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Referrer-Policy': 'no-referrer',
      });
      res.end(type === 'application/json' ? JSON.stringify(data) : data);
    };
    const host = '127.0.0.1:' + server.address().port;
    if (req.headers.host !== host) return reply(403, {});
    if (req.method === 'GET' && files.has(req.url)) return reply(200, ...files.get(req.url));
    if (req.method === 'GET' && req.url === '/config')
      return reply(200, {
        provider,
        model: provider === 'off' ? '' : cfg.model,
        ...(provider === 'openwebui' ? { origin: cfg.webuiOrigin } : {}),
        ...(cfg.compact && provider !== 'off' ? { guided: true } : {}),
      });
    if (req.method !== 'POST' || req.url !== '/analyze') return reply(404, {});
    if (
      req.headers.origin !== 'http://' + host ||
      req.headers['content-type'] !== 'application/json' ||
      req.headers['x-tlab-review'] !== '1'
    )
      return reply(403, {});
    if (provider === 'off') return reply(409, {});
    let evidence;
    try {
      const parts = [];
      let length = 0;
      for await (const part of req) {
        length += part.length;
        if (length > 4096) return reply(413, {});
        parts.push(part);
      }
      evidence = normalize(JSON.parse(Buffer.concat(parts).toString('utf8')));
    } catch {
      return reply(400, {});
    }
    try {
      return reply(200, await ask(evidence));
    } catch {
      return reply(503, { error: 'advisory_unavailable' });
    }
  });
  return server;
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const {
    TLAB_DESK_PROVIDER: provider = 'off',
    TLAB_MODEL: model,
    TLAB_AI_KEY: aiKey,
  } = process.env;
  const desk = createDesk({
    provider,
    model,
    aiKey,
    timeoutMs: 60000,
    compact: process.env.TLAB_GUIDED === 'true',
    webuiOrigin: process.env.TLAB_WEBUI_ORIGIN,
    webuiKey: process.env.TLAB_WEBUI_KEY,
    allowHttpLab: process.env.TLAB_ALLOW_HTTP_LAB === 'true',
  });
  desk.on('error', (err) => {
    console.error('Desk unavailable', err.code);
    process.exitCode = 1;
  });
  desk.listen(4788, '127.0.0.1', () =>
    console.log('TLab Monitor  http://127.0.0.1:4788  AI: ' + provider + '  Ctrl+C to stop'),
  );
}
