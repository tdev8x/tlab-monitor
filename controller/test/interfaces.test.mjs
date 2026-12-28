import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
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
      return Response.json({ data: { result: [{ value: [0, requests.length ? '1' : '0'] }] } });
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
  const io = createIO(cfg, { send, wait });
  assert.ok(
    await io.execute({
      mode: 'live',
      origin: cfg.pveOrigin,
      node: 'demo',
      type: 'qemu',
      vmid: 123,
      issue: 'HostDown',
      target: 'guest',
    }),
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
test('Docker checks the named container and both probe readings', async () => {
  const plan = {
    mode: 'live',
    target: 'app',
    type: 'docker',
    name: 'app',
    issue: 'HttpServiceDown',
  };
  for (const [readings, posts, verified] of [
    [[46], 0, false],
    [[5, 1], 0, false],
    [[5, 0, 1, 0], 1, false],
    [[5, 0, 1, 1], 1, true],
  ]) {
    const id = 'a'.repeat(64);
    let count = 0;
    const local = async (method, path) => {
      if (method === 'POST') {
        count++;
        assert.equal(path, '/containers/' + id + '/restart');
      }
      return { Name: '/app', Id: id, State: { Running: true } };
    };
    const send = async (url, options) => {
      assert.match(decodeURIComponent(url), /probe_success.*container="app"/);
      assert.equal(options.headers, undefined);
      return Response.json({ data: { result: [{ value: [0, String(readings.shift())] }] } });
    };
    const result = await createIO(cfg, { send, local, wait })
      .execute(plan)
      .catch(() => false);
    assert.equal(result, verified);
    assert.equal(count, posts);
  }
});

const read = (file) => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
test('six fixed routes, no embedded credentials, no default Docker socket', () => {
  const paths = [];
  for (let i = 1; i <= 4; i++) {
    const wf = JSON.parse(read('n8n-workflows/OC-' + i + '.json'));
    assert.equal(wf.active, false);
    for (const node of wf.nodes) {
      assert.equal(node.credentials, undefined);
      if (node.type.endsWith('.webhook')) {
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
