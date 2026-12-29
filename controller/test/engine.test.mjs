import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { engine, Invalid, validatePolicy } from '../engine.mjs';

test('two aliases cannot bypass a resource cooldown or running claim', () => {
  const app = { type: 'docker', name: 'web', alerts: ['HttpServiceDown'] };
  const vm = { type: 'qemu', node: 'alpha', vmid: 101, alerts: ['HostDown'] };
  assert.throws(
    () => validatePolicy({ first: app, second: { ...app, alerts: ['ContainerDown'] } }),
    Invalid,
  );
  assert.throws(
    () => validatePolicy({ first: vm, second: { ...vm, type: 'lxc', node: 'beta' } }),
    Invalid,
  );
  assert.doesNotThrow(() =>
    validatePolicy({ first: app, guest: vm, another: { ...vm, vmid: 102 } }),
  );
});

const sql = new PGlite();
const db = { query: sql.query.bind(sql), connect: async () => ({ query: db.query, release() {} }) };
before(async () => {
  for (const file of ['init', '002_approval', '002_approval']) {
    await sql.exec(
      readFileSync(new URL('../../database/' + file + '.sql', import.meta.url), 'utf8'),
    );
  }
});
after(() => sql.close());
const issue = 'HttpServiceDown';
test('deferred live verification locks a target and does not learn from transient health', async () => {
  let finish, complete;
  const gate = new Promise((resolve) => {
    finish = resolve;
  });
  const done = new Promise((resolve) => {
    complete = resolve;
  });
  const target = 'background';
  const config = {
    live: true,
    background: true,
    targets: { [target]: { type: 'docker', name: target, alerts: [issue], auto: true } },
  };
  const run = engine(db, config, {
    advise: async () => {},
    execute: () => gate,
    notify: async (event) => {
      if (event.status === 'unconfirmed') complete();
    },
  });
  const { id } = await run('propose', { target, issue });
  assert.equal((await run('decision', { id, decision: 'approve' })).status, 'running');
  assert.equal((await run('propose', { target, issue })).status, 'blocked');
  assert.equal((await run('decision', { id, decision: 'approve' })).status, 'unavailable');
  finish('unconfirmed');
  await done;
  assert.equal(
    (await run('history', {})).history.find((row) => row.id === id).result,
    'unconfirmed',
  );
  assert.equal((await run('memory', { target })).memory.length, 0);
});

test('changing recovery requirements invalidates pending plans and legacy memory', async () => {
  const f = fixture('oldpolicy', true);
  const { id } = await f.propose();
  f.config.targets.oldpolicy.recoverySamples = 5;
  assert.equal((await f.approve(id)).status, 'policy_changed');
  assert.equal(f.commands.length, 0);
  await db.query(
    "INSERT INTO tlab_memory(container,issue_type,solution,outcome,confidence,verified_plan) VALUES('oldpolicy',$1,'restart','SUCCESS',0.95,'{}')",
    [issue],
  );
  assert.equal((await f.run('memory', { target: 'oldpolicy' })).memory.length, 0);
  assert.throws(
    () => engine(db, { targets: { x: { ...f.config.targets.oldpolicy, recoverySamples: 1 } } }, {}),
    Invalid,
  );
});
function fixture(target, live = false, success = true) {
  const config = {
    live,
    targets: { [target]: { name: target, type: 'docker', alerts: [issue], auto: true } },
  };
  const commands = [],
    advice = [];
  const run = engine(db, config, {
    execute: async (plan) => {
      commands.push(plan);
      return success ? 'verified' : 'failed';
    },
    notify: async () => {},
    advise: async (name) => {
      advice.push(name);
    },
  });
  return {
    config,
    commands,
    run,
    advice,
    propose: () => run('propose', { target, issue }),
    approve: (id) => run('decision', { id, decision: 'approve' }),
    alert: () =>
      run('alerts', {
        alerts: [{ status: 'firing', labels: { container: target, alertname: issue } }],
      }),
  };
}
test('one decision per proposal, no learning in simulation', async () => {
  const f = fixture('demo');
  const { id, status } = await f.propose();
  assert.equal(status, 'pending');
  assert.equal((await f.propose()).status, 'blocked');
  for (const bad of [
    { id },
    { id, decision: 'yes' },
    { id, decision: 'approve', target: 'other' },
  ]) {
    await assert.rejects(f.run('decision', bad), Invalid);
  }
  const results = await Promise.all([f.approve(id), f.approve(id)]);
  assert.deepEqual(results.map((r) => r.status).sort(), ['simulated', 'unavailable']);
  assert.equal(f.commands.length, 0);
  assert.deepEqual(await f.run('memory', { target: 'demo' }), { memory: [] });
});
test('reject, expiration and changed policy never execute', async () => {
  const f = fixture('change', true);
  const first = await f.propose();
  assert.equal((await f.run('decision', { id: first.id, decision: 'reject' })).status, 'cancelled');
  assert.equal((await f.approve(first.id)).status, 'unavailable');
  const { id } = await f.propose();
  await db.query(
    "UPDATE tlab_audit SET proposed_at=NOW()-interval '11 minutes' WHERE execution_id=$1",
    [id],
  );
  assert.equal((await f.approve(id)).status, 'unavailable');
  assert.equal((await f.run('history', {})).history.find((x) => x.id === id).result, 'expired');
  const next = await f.propose();
  f.config.targets.change.name = 'different';
  assert.equal((await f.approve(next.id)).status, 'policy_changed');
  assert.equal(f.commands.length, 0);
});
test('automatic action requires an exact verified plan, policy and cooldown', async () => {
  const f = fixture('service', true);
  const [pending] = (await f.alert()).results;
  assert.equal(pending.status, 'pending');
  assert.equal((await f.approve(pending.id)).status, 'verified');
  assert.equal((await f.alert()).results[0].status, 'blocked');
  const age = () =>
    db.query(
      "UPDATE tlab_audit SET proposed_at=NOW()-interval '1 hour',decided_at=NOW()-interval '1 hour' WHERE target='service'",
    );
  await age();
  assert.equal((await f.alert()).results[0].status, 'verified');
  assert.equal(f.commands.length, 2);
  await age();
  f.config.targets.service.auto = false;
  assert.equal((await f.alert()).results[0].status, 'pending');
  await age();
  f.config.targets.service.auto = true;
  f.config.targets.service.name = 'new-service';
  assert.equal((await f.alert()).results[0].status, 'pending');
  assert.equal(f.commands.length, 2);
});
test('failed check cannot teach, history still records it', async () => {
  const f = fixture('failure', true, false);
  const { id } = await f.propose();
  assert.equal((await f.approve(id)).status, 'failed');
  assert.equal((await f.run('memory', { target: 'failure' })).memory.length, 0);
  assert.equal((await f.run('history', {})).history.find((x) => x.id === id).result, 'failed');
});
test('grouped alerts ignore resolved, unexpected labels and untrusted annotations', async () => {
  const f = fixture('group', true);
  const labels = { container: 'group', alertname: issue };
  const batch = await f.run('alerts', {
    alerts: [
      { status: 'resolved', labels },
      { status: 'firing', labels: { instance: 'group', alertname: issue } },
      {
        status: 'firing',
        labels: { ...labels, container: 'unknown' },
        annotations: { summary: 'private' },
      },
      { status: 'firing', labels: { ...labels, alertname: 'HostHighCPU' } },
      { status: 'firing', labels },
    ],
  });
  assert.deepEqual(
    batch.results.map((x) => x.status),
    ['unmapped', 'observe', 'observe', 'pending'],
  );
  assert.deepEqual(f.advice, [
    {
      issue,
      state: 'firing',
      sample: 'unknown',
      rule: 'unknown',
      impact: 'unknown',
      independent: 'unknown',
      detail: 'unknown',
      language: 'en',
    },
  ]);
  assert.equal(f.commands.length, 0);
});
test('metrics use schema columns and reject partial invalid batches', async () => {
  const { run } = fixture('app');
  const app = { cpu: 1.25, memory: 48 };
  await assert.rejects(run('metrics', { metrics: { app, bad: { cpu: '2' } } }), Invalid);
  await assert.rejects(run('memory', { target: "bad'name" }), Invalid);
  await run('metrics', { metrics: { app } });
  assert.deepEqual((await db.query('SELECT cpu,memory FROM tlab_events')).rows, [app]);
});

test('AI receives bounded observations only. An unavailable model cannot change a plan', async () => {
  const sent = [];
  const target = 'private-host';
  const run = engine(
    db,
    { live: false, targets: { [target]: { name: target, type: 'docker', alerts: [issue] } } },
    {
      notify: async () => {},
      advise: async (value) => {
        sent.push(value);
        throw Error('upstream');
      },
      execute: async () => assert.fail('model cannot actuate'),
    },
  );
  await assert.rejects(run('propose', { target, issue, evidence: { impact: 'invalid' } }), Invalid);
  const row = await run('propose', {
    target,
    issue,
    evidence: {
      impact: 'outage',
      detail: 'tls',
      language: 'vi',
      issue: 'HostDown',
      state: 'resolved',
      message: 'PRIVATE',
      decision: 'approve',
    },
  });
  assert.equal(row.status, 'pending');
  assert.equal(row.adviceUnavailable, true);
  assert.deepEqual(sent, [
    {
      issue,
      state: 'unknown',
      sample: 'unknown',
      rule: 'unknown',
      impact: 'outage',
      detail: 'tls',
      language: 'vi',
      independent: 'unknown',
    },
  ]);
  assert.equal((await run('decision', { id: row.id, decision: 'reject' })).status, 'cancelled');
});

test('the controller role can process requests but cannot rewrite a plan', async () => {
  const grants = readFileSync(new URL('../../database/003_controller.sql', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => !line.startsWith('\\'))
    .join('\n')
    .replace(":'app_password'", "'fixture'");
  await sql.exec(grants);
  await sql.exec('SET ROLE tlab_controller');
  try {
    const f = fixture('limited', true);
    const { id } = await f.propose();
    assert.equal((await f.approve(id)).status, 'verified');
    assert.equal((await f.run('memory', { target: 'limited' })).memory.length, 1);
    await f.run('metrics', { metrics: { limited: { cpu: 12, memory: 10 } } });
    await assert.rejects(db.query('UPDATE tlab_audit SET approved_plan=NULL'), /permission denied/);
  } finally {
    await sql.exec('RESET ROLE');
  }
});
