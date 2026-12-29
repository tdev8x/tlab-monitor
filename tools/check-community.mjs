// Offline demonstration. Use the Desk's own parser, priority rules and SLO calculations.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseBatch, triageOrder, burnPair, recordPoint } from '../controller/evidence.mjs';
import { validatePolicy } from '../controller/engine.mjs';

const load = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const groups = parseBatch(load('examples/shift.json'));
assert.deepEqual(
  groups.map((g) => [g.firstIndex, g.notifications, g.state]),
  [
    [1, 2, 'firing'],
    [2, 1, 'firing'],
    [4, 1, 'resolved'],
  ],
);
console.log('4 alerts → 3 groups. The old resolution stays separate.');
groups[0].sample = 'gap';
const checkout = groups[1];
checkout.impact = 'outage';
assert.equal(recordPoint(checkout), 'saved');
assert.equal(recordPoint(checkout), 'unchanged');
assert.equal(triageOrder(groups)[0], 1);
console.log('Reported checkout impact puts group #2 first. Duplicate checkpoints add no evidence.');
const counts = {
  goal: '99.9',
  limit: '14.4',
  total1: '20000',
  bad1: '320',
  total5: '2000',
  bad5: '4',
};
const pair = burnPair(counts);
assert.equal(pair.hour.burn, 16);
assert.equal(pair.short.burn, 2);
assert.equal(pair.status, 'below');
assert.equal(burnPair({ ...counts, total5: '0', bad5: '0' }).status, 'incomplete');
console.log('1h 16× · 5m 2× · threshold 14.4×. The pair does not fire. Escalate user impact.');
validatePolicy(JSON.parse(load('targets.example.json')));
console.log('Example mappings validated. Offline checks passed without contacting any services.');
