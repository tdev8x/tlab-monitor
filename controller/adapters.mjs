import { request } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { check } from './engine.mjs';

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

export function createIO(cfg, { send = fetch, local = docker, wait = sleep } = {}) {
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

  // Check the actual signal for mapped alerts. Missing or ambiguous series fail closed.
  async function signal(p) {
    const selector =
      {
        HttpServiceDown: 'probe_success{job="blackbox"',
        TcpServiceDown: 'probe_success{job="blackbox-tcp"',
        HostDown: 'up{job="node-exporter"',
      }[p.issue] +
      ',container="' +
      p.target +
      '"}';
    const query = async (expr) => {
      const res = await call(
        'http://tlab-prometheus:9090/api/v1/query?query=' + encodeURIComponent(expr),
        {},
      );
      const rows = (await res.json()).data.result;
      check(rows.length === 1);
      return Number(rows[0].value[1]);
    };
    const age = await query('time() - timestamp(' + selector + ')');
    check(age >= 0 && age < 45);
    return query(selector);
  }

  async function run(p) {
    if (p.type === 'docker') {
      const path = '/containers/' + encodeURIComponent(p.name);
      const before = await local('GET', path + '/json');
      check(before.Name === '/' + p.name && /^[a-f0-9]{64}$/.test(before.Id));
      const container = '/containers/' + before.Id;
      await local('POST', container + '/restart');
      await wait(10000);
      const { State } = await local('GET', container + '/json');
      return (
        State?.Running === true &&
        !State.Restarting &&
        (!State.Health || State.Health.Status === 'healthy')
      );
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
      if (p.issue === 'ContainerDown') return run(p);
      if ((await signal(p)) !== 0 || !(await run(p))) return false;
      await wait(20000);
      return (await signal(p)) === 1;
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
    async advise(issue) {
      if (!cfg.aiKey) return;
      check(cfg.model);
      const res = await call('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + cfg.aiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: cfg.model,
          max_tokens: 120,
          messages: [
            {
              role: 'user',
              content: 'Suggest two read-only diagnostic checks, no commands. Alert class ' + issue,
            },
          ],
        }),
      });
      return (await res.json()).choices[0].message.content.slice(0, 600);
    },
  };
}
