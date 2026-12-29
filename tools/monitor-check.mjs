import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
const key = readFileSync('/lab/secrets/read', 'utf8').trim();
const local = 'http://127.0.0.1:5678/webhook/';
const auth = { Authorization: 'Bearer ' + key };
for (const [module, target] of [
  ['http_2xx', 'http://tlab-prometheus:9090/-/ready'],
  ['tcp_connect', 'tlab-prometheus:9090'],
]) {
  const res = await fetch(
    'http://blackbox-exporter:9115/probe?' + new URLSearchParams({ module, target }),
  );
  assert.ok(res.ok);
  assert.match(await res.text(), /^probe_success 1$/m);
  console.log(module, 'passed');
}
assert.ok([401, 403].includes((await fetch(local + 'tlab-get-history')).status));
assert.ok(
  [401, 403].includes(
    (await fetch(local + 'tlab-decision', { method: 'POST', headers: auth })).status,
  ),
);
console.log('Anonymous read and incorrect approval role blocked');
const target = 'test-' + Date.now();
const result = await fetch('http://tlab-alertmanager:9093/api/v2/alerts', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify([
    {
      labels: { alertname: 'HostHighCPU', container: target, instance: 'synthetic' },
      endsAt: new Date(Date.now() + 150000).toISOString(),
    },
  ]),
});
assert.ok(result.ok, 'Synthetic alert rejected');
for (let i = 0; i < 22; i++) {
  await delay(3000);
  const r = await fetch(local + 'tlab-get-history', { headers: auth });
  assert.ok(r.ok);
  const found = (await r.json()).history.find((row) => row.target === target);
  if (found) {
    assert.equal(found.result, 'observe');
    console.log('Alertmanager -> n8n -> controller -> PostgreSQL -> history passed');
    process.exit(0);
  }
}
assert.fail('Alert missing after delivery window');
