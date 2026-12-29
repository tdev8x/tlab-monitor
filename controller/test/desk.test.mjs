import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalize,
  parseBatch,
  recordPoint,
  differences,
  triageOrder,
  burnPair,
  assessment,
  fields,
} from '../evidence.mjs';
import { advisor } from '../advisory.mjs';
import { guided } from '../guided.mjs';

test('default incident and model language is English, Vietnamese is opt-in', () => {
  assert.equal(normalize({ issue: 'HostDown' }).language, 'en');
  assert.equal(normalize({ issue: 'HostDown', language: 'vi' }).language, 'vi');
  assert.equal(
    parseBatch('[{"status":"firing","labels":{"alertname":"HostDown"}}]')[0].language,
    'en',
  );
});

test('entry timestamps are separate from samples, no duplicate records or private fields', () => {
  const item = { ...normalize({ issue: 'HostDown', state: 'firing' }), instance: 'SENSITIVE' };
  assert.equal(recordPoint(item), 'saved');
  item.language = 'vi';
  assert.equal(recordPoint(item), 'unchanged');
  item.sample = 'single';
  assert.deepEqual(differences(item.history[0].evidence, item), [['sample', 'unknown', 'single']]);
  assert.equal(recordPoint(item), 'saved');
  assert.equal(item.history[0].evidence.sample, 'unknown');
  assert.doesNotMatch(JSON.stringify(item.history), /SENSITIVE/);
  for (let i = 0; i < 48; i++) {
    item.sample = i % 2 ? 'gap' : 'healthy';
    assert.equal(recordPoint(item), 'saved');
  }
  item.sample = 'single';
  assert.equal(recordPoint(item), 'full');
  assert.equal(item.history.length, 50);
  assert.ok(!('history' in normalize(item)));
});
test('queue prioritizes impact and independent failures without reassigning row numbers', () => {
  const item = {
    status: 'firing',
    labels: { alertname: 'HostDown', instance: '  ' },
    startsAt: '2026-12-11T00:00:00Z',
  };
  const rows = parseBatch(JSON.stringify([item, item, item, item]));
  rows[0].sample = 'single';
  rows[2].independent = 'failed';
  rows[3].impact = 'outage';
  assert.deepEqual(triageOrder(rows), [3, 2, 1, 0]);
  assert.deepEqual(
    rows.map((e) => e.firstIndex),
    [1, 2, 3, 4],
  );
  assert.throws(() => parseBatch(JSON.stringify([{ ...item, fingerprint: {} }])));
});
test('burn uses strict threshold, nested event counts and exact decimal comparison', () => {
  const row = {
    goal: '99.9',
    limit: '14.4',
    total1: '15000',
    bad1: '216',
    total5: '1000',
    bad5: '30',
  };
  const result = burnPair(row);
  assert.equal(result.hour.burn, 14.4);
  assert.equal(result.hour.above, false);
  assert.equal(result.short.burn, 30);
  assert.equal(result.status, 'below');
  assert.equal(burnPair({ ...row, goal: '99,9', bad1: '217' }).status, 'breach');
  const item = {
    ...normalize({
      issue: 'HttpServiceDown',
      impact: 'passing',
      rule: 'inactive',
      sample: 'healthy',
    }),
    counts: { ...row, bad1: '217' },
  };
  assert.equal(assessment(item), 'conflict');
  assert.equal(assessment({ ...item, impact: 'outage' }), 'impact');
  assert.deepEqual(triageOrder([normalize({ issue: 'HostDown' }), item]), [1, 0]);
  for (const invalid of [
    { goal: '100' },
    { total1: '0' },
    { total5: '0' },
    { total5: '16000' },
    { bad5: '217' },
    { total5: '14999' },
    { bad5: '-1' },
    { limit: 'NaN' },
    { bad5: '0.1' },
    { goal: '99e0' },
  ])
    assert.equal(burnPair({ ...row, ...invalid }).status, 'incomplete');
  assert.equal(burnPair({ ...row, bad1: '0', bad5: '0' }).hour.burn, 0);
});
test('fresh exporter refusals suggest listener and path comparisons, not a missing series', () => {
  const evidence = {
    issue: 'HostDown',
    detail: 'refused',
    sample: 'failing',
    independent: 'passed',
  };
  const allowed = (changes) =>
    guided(normalize({ ...evidence, ...changes })).schema.properties.focus.enum;
  assert.deepEqual(allowed({}), ['tcp', 'exporter']);
  assert.ok(allowed({ impact: 'outage' }).includes('scope'));
  assert.ok(allowed({ sample: 'gap' }).includes('telemetry'));
});
test('guided advice chooses bounded bilingual comparisons across all issue types', async () => {
  for (const issue of fields.issue)
    for (const language of ['vi', 'en']) {
      const info = guided(normalize({ issue, language }));
      for (const focus of info.schema.properties.focus.enum) {
        const result = info.read(JSON.stringify({ focus }));
        assert.ok(result.discriminator.length > 65);
        assert.notEqual(result.hypothesis, result.alternative);
      }
      for (const bad of [
        '{}',
        '{"focus":"constructor"}',
        '{"focus":"telemetry","command":"admin"}',
        '[]',
        'null',
      ])
        assert.throws(() => info.read(bad));
    }
  const cfg = { provider: 'ollama', model: 'test', compact: true };
  const ask = advisor(cfg, async (url, opts) => {
    assert.doesNotMatch(opts.body, /PRIVATE|history|counts|532187/);
    const body = JSON.parse(opts.body);
    assert.ok(body.format.properties.focus.enum.includes('scope'));
    return Response.json({ done: true, message: { content: '{"focus":"scope"}' } });
  });
  const result = await ask({
    issue: 'HostDown',
    impact: 'outage',
    counts: { total1: '532187' },
    language: 'vi',
    history: ['PRIVATE'],
  });
  assert.match(result.discriminator, /giao dịch/);
  assert.throws(() => advisor({ ...cfg, provider: 'openrouter', aiKey: 'test' }));
});
