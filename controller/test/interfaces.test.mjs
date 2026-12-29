import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { verificationPolicy } from '../recovery.mjs';
import { createIO } from '../adapters.mjs';
import { server } from '../http.mjs';

test('HTTP enforces role boundaries, body format and POST only', async (t) => {
  const keys = { ingest: '1'.repeat(64), read: '2'.repeat(64), approve: '3'.repeat(64) };
  assert.throws(() => server(() => {}, { ...keys, read: keys.approve }));
  const app = server(async (route) => ({ route }), keys);
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => app.close());
  const request = async (path, key, method = 'POST', body = '{}') => {
    const res = await fetch('http://127.0.0.1:' + app.address().port + '/' + path, {
      method,
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: method === 'POST' ? body : undefined,
    });
    await res.text();
    return res.status;
  };
  assert.equal(await request('decision', keys.approve, 'GET'), 405);
  assert.equal(await request('decision', keys.ingest), 401);
  assert.equal(await request('alerts', keys.read), 401);
  assert.equal(await request('history', ''), 401);
  assert.equal(await request('history', keys.read), 200);
  assert.equal(await request('decision', keys.approve, 'POST', '{'), 400);
  assert.equal(await request('decision', keys.approve), 200);
});

const wait = async () => {};
const cfg = {
  live: true,
  pveOrigin: 'https://cluster.test:8006',
  pveToken: 'private-pve',
  ntfy: 'https://notify.test/ops',
  ntfyToken: 'private-ntfy',
  aiKey: 'private-model',
  model: 'demo',
};
test('Proxmox, advice and notifications keep credentials separate', async () => {
  assert.throws(() => createIO({ ...cfg, pveOrigin: 'http://cluster.test' }));
  const requests = [];
  const send = async (url, options) => {
    requests.push({ url, ...options });
    if (url.includes('/api/v1/query')) {
      assert.equal(options.headers, undefined);
      requests.pop();
      return metrics(url, requests.length, 'guest');
    }
    return Response.json({
      data: { status: requests.length === 1 ? 'stopped' : 'running' },
      choices: [
        {
          finish_reason: 'stop',
          message: {
            content: JSON.stringify({
              hypothesis: 'Scrape path error',
              alternative: 'Host unavailable',
              discriminator: 'Compare the business endpoint',
            }),
          },
        },
      ],
    });
  };
  let time = 1000000;
  const io = createIO(cfg, {
    send,
    wait: async (ms) => {
      time += ms;
    },
    clock: () => time,
  });
  assert.equal(
    await io.execute({
      verification: verificationPolicy({ serviceSli: true }),
      mode: 'live',
      origin: cfg.pveOrigin,
      node: 'demo',
      type: 'qemu',
      vmid: 123,
      issue: 'HostDown',
      target: 'guest',
    }),
    'verified',
  );
  await io.advise({ issue: 'HostDown' });
  await io.notify({ target: 'guest', status: 'pending', advice: 'hidden' });
  assert.equal(requests.length, 5);
  assert.equal(
    requests[1].url,
    'https://cluster.test:8006/api2/json/nodes/demo/qemu/123/status/start',
  );
  for (const [i, r] of requests.entries()) {
    assert.equal(r.redirect, 'error');
    assert.doesNotMatch(r.url + (r.body || ''), /private-|hidden/);
    assert.equal(
      r.headers.Authorization,
      i < 3 ? 'PVEAPIToken=private-pve' : i === 3 ? 'Bearer private-model' : 'Bearer private-ntfy',
    );
  }
});

function metrics(url, post, target = 'app', variant = '') {
  const q = new URL(url).searchParams.get('query');
  const result = (resultType, result) =>
    Response.json({ status: 'success', data: { resultType, result } });
  const vector = (rows) => result('vector', rows);
  if (q.startsWith('ALERTS')) return vector(variant === 'active' ? [{}] : []);
  const sli = q.includes('tlab_service_sli_ok');
  const name = sli ? 'tlab_service_sli_ok' : target === 'guest' ? 'up' : 'probe_success';
  const metric = { container: target, instance: post && variant === 'moved' ? 'new' : 'old' };
  if (!post && variant === 'missing') return vector([]);
  if (!post && variant === 'duplicate') return vector([{}, {}]);
  if (sli && variant === 'no-sli') return vector([]);
  const before = variant === 'stale' ? 930 : 995;
  let values = post
    ? [
        [1015, '1'],
        [1030, '1'],
        [1045, '1'],
        [1060, '1'],
      ]
    : [[before, variant === 'already-ok' || (sli && variant === 'sli-ok') ? '1' : '0']];
  if (post) {
    if (variant === 'single') values = [[1060, '1']];
    if (variant === 'gap') values.splice(1, 1);
    if (variant === 'duplicate-time') values[2][0] = 1030;
    if (variant === 'relapse' || (variant === 'user-failure' && sli)) values[2][1] = '0';
    if (variant === 'old')
      values = [
        [980, '1'],
        [995, '1'],
        [1060, '1'],
      ];
    if (variant === 'no-data') return vector([]);
  }
  if (q.startsWith('timestamp')) return vector([{ metric, value: [0, String(values.at(-1)[0])] }]);
  return result('matrix', [{ metric: { ...metric, __name__: name }, values }]);
}

test('ContainerDown checks current Docker state before restart and withholds readiness when paused', async () => {
  for (const [before, after, expected, count] of [
    [{ Running: true, Health: { Status: 'healthy' } }, {}, 'precheck_failed', 0],
    [{ Running: true }, {}, 'precheck_failed', 0],
    [{ Running: true, Health: { Status: 'starting' } }, {}, 'precheck_failed', 0],
    [{ Running: false, Restarting: true }, {}, 'precheck_failed', 0],
    [{ Running: false, Paused: true }, {}, 'precheck_failed', 0],
    [undefined, {}, 'precheck_failed', 0],
    [{ Running: false, Status: 'exited' }, { Running: true }, 'runtime_ready', 1],
    [
      { Running: true, Health: { Status: 'unhealthy' } },
      { Running: true, Paused: true },
      'unconfirmed',
      1,
    ],
  ]) {
    let posts = 0;
    const io = createIO(
      { live: true },
      {
        wait: async () => {},
        local: async (method) => {
          if (method === 'POST') posts++;
          return { Name: '/app', Id: 'a'.repeat(64), State: posts ? after : before };
        },
      },
    );
    const result = await io.execute({
      mode: 'live',
      name: 'app',
      type: 'docker',
      issue: 'ContainerDown',
    });
    assert.equal(posts, count);
    assert.equal(result, expected);
  }
});

test('recovery requires distinct, fresh post-action samples and matching service evidence', async () => {
  for (const [variant, expected, count] of [
    ...['missing', 'duplicate', 'stale', 'already-ok', 'no-sli', 'sli-ok'].map((v) => [
      v,
      'precheck_failed',
      0,
    ]),
    ...[
      'no-data',
      'single',
      'gap',
      'old',
      'duplicate-time',
      'relapse',
      'moved',
      'active',
      'user-failure',
    ].map((v) => [v, 'unconfirmed', 1]),
    ['signal', 'signal_recovered', 1],
    ['healthy', 'verified', 1],
    ['container', 'runtime_ready', 1],
  ]) {
    let posts = 0,
      now = 1000000;
    const id = 'a'.repeat(64);
    const local = async (method, path) => {
      if (method === 'POST') {
        posts++;
        assert.equal(path, '/containers/' + id + '/restart');
      }
      const State =
        !posts && variant === 'container'
          ? { Running: false, Status: 'exited' }
          : { Running: true };
      return { Name: '/app', Id: id, State };
    };
    const send = async (url, opts) => {
      assert.equal(opts.headers, undefined);
      return metrics(url, posts, 'app', variant);
    };
    const io = createIO(cfg, {
      send,
      local,
      wait: async (ms) => {
        now += ms;
      },
      clock: () => now,
    });
    const status = await io.execute({
      mode: 'live',
      target: 'app',
      name: 'app',
      type: 'docker',
      issue: variant === 'container' ? 'ContainerDown' : 'HttpServiceDown',
      verification: verificationPolicy({ auto: variant !== 'signal' }),
    });
    assert.equal(status, expected, variant);
    assert.equal(posts, count, variant);
  }
});

const read = (file) => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
test('six fixed routes, no embedded credentials, no default Docker socket', () => {
  const paths = [];
  const webhookIds = new Set();
  for (let i = 1; i <= 4; i++) {
    const wf = JSON.parse(read('n8n-workflows/OC-' + i + '.json'));
    assert.equal(wf.active, false);
    for (const node of wf.nodes) {
      assert.equal(node.credentials, undefined);
      if (node.type.endsWith('.webhook')) {
        assert.match(node.webhookId, /^[0-9a-f-]{36}$/);
        webhookIds.add(node.webhookId);
        assert.equal(node.parameters.authentication, 'headerAuth');
        paths.push(node.parameters.path);
      } else {
        assert.equal(node.parameters.genericAuthType, 'httpHeaderAuth');
        assert.match(node.parameters.url, /^http:\/\/controller:8080\/[a-z]+$/);
      }
    }
  }
  const am = parse(read('prometheus/alertmanager.yml')).receivers[0].webhook_configs[0];
  assert.equal(am.http_config.authorization.credentials_file, '/run/secrets/ingest');
  assert.equal(new Set(paths).size, 6);
  assert.equal(webhookIds.size, 6);
  assert.ok(paths.includes(am.url.split('/').at(-1)));
  const raw = read('docker-compose.yml');
  assert.doesNotMatch(raw, /docker\.sock|2375/);
  for (const service of Object.values(parse(raw).services)) {
    for (const port of service.ports || []) assert.match(port, /^127\.0\.0\.1:/);
  }
  for (const label of parse(read('prometheus/host_alerts.yml')).groups.flatMap((g) =>
    g.rules.map((r) => r.alert),
  )) {
    assert.ok(read('marketplace/tlab-monitor-triage/SKILL.md').includes(label));
  }
});
