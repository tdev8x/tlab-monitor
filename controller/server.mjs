import pg from 'pg';
import { readFileSync } from 'node:fs';
import { engine, check } from './engine.mjs';
import { server } from './http.mjs';
import { createIO } from './adapters.mjs';

const env = process.env;
const read = (path) => readFileSync(path, 'utf8').trim();
const keys = Object.fromEntries(
  ['ingest', 'approve', 'read'].map((k) => [k, read('/run/secrets/' + k)]),
);
const cfg = {
  background: true,
  live: env.TLAB_LIVE === 'true',
  targets: JSON.parse(read('/app/targets.json')),
  pveOrigin: env.PVE_ORIGIN,
  pveToken: env.PVE_TOKEN,
  ntfy: env.NTFY_URL,
  ntfyToken: env.NTFY_TOKEN,
  aiKey: env.TLAB_AI_KEY,
  provider: env.TLAB_AI_PROVIDER,
  compact: env.TLAB_GUIDED === 'true',
  webuiOrigin: env.TLAB_WEBUI_ORIGIN,
  webuiKey: env.TLAB_WEBUI_KEY,
  model: env.TLAB_MODEL,
};
check(!cfg.live || Object.keys(cfg.targets).length > 0);
check(!cfg.ntfy || cfg.ntfyToken);
check(!cfg.provider || ['off', 'openrouter', 'openwebui'].includes(cfg.provider));
const pool = new pg.Pool({
  password: read('/run/secrets/db_app'),
  connectionTimeoutMillis: 5000,
  statement_timeout: 10000,
});
pool.on('error', () => console.error('Database connection lost'));
await pool.query('SELECT approved_plan,verified_plan FROM tlab_audit,tlab_memory LIMIT 0');
server(engine(pool, cfg, createIO(cfg)), keys).listen(8080);
