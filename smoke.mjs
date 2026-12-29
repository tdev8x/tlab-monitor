// Run only against your local preview after binding and publishing all four workflows.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

async function call(role, path, data) {
  const key = readFileSync(new URL('./secrets/' + role, import.meta.url), 'utf8').trim();
  const res = await fetch('http://127.0.0.1:5678/webhook/' + path, {
    method: data ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  assert.ok(res.ok, path + ' failed with HTTP ' + res.status);
  return res.json();
}

const item = await call('ingest', 'tlab-propose', { target: 'preview', issue: 'ContainerDown' });
assert.equal(item.mode, 'simulate', 'Check the preview target and disable live mode.');
assert.equal(item.status, 'pending', 'Allow ten minutes between tests.');
const decision = { id: item.id, decision: 'approve' };
assert.equal((await call('approve', 'tlab-decision', decision)).status, 'simulated');
assert.equal((await call('approve', 'tlab-decision', decision)).status, 'unavailable');
const { history } = await call('read', 'tlab-get-history');
assert.ok(history.some((row) => row.id === item.id && row.result === 'simulated'));
const { results, brief } = await call('ingest', 'prometheus-alerts', {
  alerts: [{ status: 'firing', labels: { container: 'preview', alertname: 'HostHighCPU' } }],
});
assert.equal(results[0].status, 'observe');
assert.equal(brief.schema, 'tlab.brief.v1');
assert.equal(brief.cases[0].history, null);
assert.equal(brief.cases[0].issue, 'HostHighCPU');
assert.equal(
  (await call('ingest', 'tlab-save-metrics', { metrics: { preview: { cpu: 5, memory: 30 } } }))
    .count,
  1,
);
assert.deepEqual((await call('read', 'tlab-get-memory?target=preview')).memory, []);
console.log('All six local webhook paths passed in simulation.');
