import { recover } from './recovery.mjs';
import { request } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { check } from './engine.mjs';
import { advisor } from './advisory.mjs';

function docker(method, path) {
  return new Promise((resolve, reject) => {
    const req = request(
      { socketPath: '/var/run/docker.sock', method, path, signal: AbortSignal.timeout(30000) },
      (res) => {
        let text = '';
        res.setEncoding('utf8');
        res.on('error', reject);
        res.on('data', (chunk) => {
          text += chunk;
          if (text.length > 2_000_000) res.destroy(new Error());
        });
        res.on('end', () => {
          if (res.statusCode >= 300) return reject(new Error());
          try {
            resolve(text ? JSON.parse(text) : {});
          } catch (err) {
            reject(err);
          }
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

export function createIO(
  cfg,
  { send = fetch, local = docker, wait = sleep, clock = Date.now } = {},
) {
  if (cfg.pveOrigin) {
    const url = new URL(cfg.pveOrigin);
    check(url.protocol === 'https:' && url.origin === cfg.pveOrigin);
  }
  if (cfg.ntfy) {
    const url = new URL(cfg.ntfy);
    check(url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash);
  }
  async function call(url, options) {
    const res = await send(url, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error('Upstream request failed');
    return res;
  }

  async function run(p) {
    if (p.type === 'docker') {
      const path = '/containers/' + encodeURIComponent(p.name);
      const before = await local('GET', path + '/json');
      check(before.Name === '/' + p.name && /^[a-f0-9]{64}$/.test(before.Id));
      const state = before.State;
      if (!state || state.Paused || state.Restarting || state.Dead) return 'precheck_failed';
      if (p.issue === 'ContainerDown') {
        // The original report may already be stale by the time approval arrives.
        const stopped = state.Running === false && state.Status === 'exited';
        const unhealthy = state.Running === true && state.Health?.Status === 'unhealthy';
        if (!stopped && !unhealthy) return 'precheck_failed';
      }
      const container = '/containers/' + before.Id;
      await local('POST', container + '/restart');
      await wait(10000);
      for (let attempt = 0; attempt <= 8; attempt++) {
        const { State } = await local('GET', container + '/json');
        if (State?.Running !== true || State.Restarting || State.Paused || State.Dead) return false;
        if (!State.Health || State.Health.Status === 'healthy') return true;
        if (State.Health.Status !== 'starting' || attempt === 8) return false;
        await wait(5000);
      }
    }
    check(cfg.pveOrigin && p.origin === cfg.pveOrigin && cfg.pveToken);
    const base = p.origin + '/api2/json/nodes/' + p.node + '/' + p.type + '/' + p.vmid + '/status/';
    const headers = { Authorization: 'PVEAPIToken=' + cfg.pveToken };
    const status = async () =>
      (await (await call(base + 'current', { headers })).json()).data.status;
    if ((await status()) !== 'stopped') return false;
    await call(base + 'start', { method: 'POST', headers });
    await wait(10000);
    return (await status()) === 'running';
  }

  return {
    async execute(p) {
      check(cfg.live && p.mode === 'live');
      return recover(p, { call, run, wait, clock });
    },
    async notify({ id, target, issue, action, mode, status }) {
      if (!cfg.ntfy) return;
      check(cfg.ntfyToken);
      await call(cfg.ntfy, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + cfg.ntfyToken },
        body: [status, mode, action, target, issue, id].join(' '),
      });
    },
    advise: advisor({ ...cfg, timeoutMs: 8000 }, send),
  };
}
