import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { incidentBrief, webhookBrief } from '../brief.mjs';

const sample = () =>
  JSON.parse(readFileSync(new URL('../../examples/brief.json', import.meta.url)));
test('brief uses exact alert cycles and puts independently confirmed impact first', () => {
  const data = sample();
  data.alerts.push({ ...data.alerts[1], status: 'resolved', startsAt: '2025-12-01T10:00:00Z' });
  const { cases } = incidentBrief(data);
  assert.deepEqual(
    cases.map((c) => c.ref),
    ['case-2', 'case-1', 'case-4'],
  );
  assert.equal(cases[0].notifications, 2);
  assert.deepEqual(cases[0].burn, { status: 'breach', hour: 20, fiveMinutes: 30 });
  assert.equal(cases[2].state, 'resolved');
  assert.equal(cases[0].state, 'firing');
});
test('count distinct audit records only, no cross-target or cross-issue inference', () => {
  const d = sample();
  for (const [i, changes] of [
    { target: 'lab-a' },
    { issue: 'ContainerDown' },
    { mode: 'simulate' },
    { result: 'pending' },
  ].entries())
    d.history.push({ ...d.history[0], id: 'new' + i, ...changes });
  assert.deepEqual(incidentBrief(d).cases[0].history, {
    verified: 1,
    simulated: 1,
    failed: 1,
    other: 2,
  });
  d.history.push(d.history[0]);
  assert.throws(() => incidentBrief(d));
});
test('remove free text even for unknown alerts and strip enrichment at ingest', () => {
  const d = sample();
  d.alerts[0].labels.alertname = 'SECRET';
  d.alerts[0].annotations = { message: 'SECRET' };
  d.alerts[0].fingerprint = 'SECRET';
  d.observations[0].notes = 'SECRET';
  d.history[0].solution = 'SECRET';
  assert.doesNotMatch(JSON.stringify(incidentBrief(d)), /lab-|SECRET/);
  const a = webhookBrief(d.alerts);
  assert.equal(a.cases[0].issue, 'ManualReview');
  assert.ok(a.cases.every((c) => c.history === null && c.impact === 'unknown' && c.burn === null));
  assert.equal(webhookBrief([null]), null);
});
test('invalid observations, ambiguous joins and inconsistent counts', () => {
  const d = sample();
  for (const extra of [{ row: 3 }, { row: 2 }, { row: 1, impact: 'bad' }])
    assert.throws(() => incidentBrief({ ...d, observations: [d.observations[1], extra] }));
  d.observations[1].counts.bad5 = '500';
  assert.equal(incidentBrief(d).cases[0].burn.status, 'incomplete');
});
test('CLI demo and stdin agree, failures never echo raw data', () => {
  const tool = fileURLToPath(new URL('../../tools/incident-brief.mjs', import.meta.url));
  const run = (args, input) =>
    spawnSync(process.execPath, [tool, ...args], { input, encoding: 'utf8' });
  const demo = run(['--demo'], '');
  assert.deepEqual(JSON.parse(demo.stdout), incidentBrief(sample()));
  assert.equal(run([], JSON.stringify(sample())).stdout, demo.stdout);
  for (const input of ['SECRET', 'SECRET'.repeat(86000)]) {
    const r = run([], input);
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
    assert.doesNotMatch(r.stderr, /SECRET/);
  }
});
