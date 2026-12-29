import test from 'node:test';
import assert from 'node:assert/strict';
import { createIO } from '../adapters.mjs';
import { recover, verificationPolicy } from '../recovery.mjs';

test('startup grace is bounded and only tolerates leading failures', async () => {
  for (const startupSeconds of [-1, 301, 1.5, '15', null])
    assert.throws(() => verificationPolicy({ startupSeconds }));
  assert.deepEqual(verificationPolicy({ startupSeconds: 0 }), verificationPolicy({}));
  for (const [variant, expected] of [
    ['boot', 'signal_recovered'],
    ['late', 'unconfirmed'],
    ['relapse', 'unconfirmed'],
    ['gap', 'unconfirmed'],
    ['late-sample', 'signal_recovered'],
    ['stale', 'precheck_failed'],
  ]) {
    const verification = verificationPolicy({ startupSeconds: 10, intervalSeconds: 5 });
    const metric = { container: 'guest', job: 'node-exporter' };
    let time = 1000000,
      started,
      starts = 0,
      delayed = 0;
    const status = await recover(
      { issue: 'HostDown', target: 'guest', verification },
      {
        clock: () => time,
        wait: async (ms) => {
          time += ms;
        },
        run: async () => {
          starts++;
          started = time / 1000;
          return true;
        },
        call: async (url) => {
          const q = new URL(url).searchParams.get('query');
          const lag = variant === 'stale' || (variant === 'late-sample' && delayed++ < 2);
          const values = started
            ? [0, 0, 1, 1, 1].map((v, i) => [started + 5 * (i + 1), String(v)])
            : [[time / 1000 - (lag ? 9 : 1), '0']];
          if (started && variant === 'gap') values.splice(1, 1);
          if (started && variant === 'late') values[2][1] = '0';
          if (started && variant === 'relapse') values[0][1] = '1';
          const vector = q.startsWith('timestamp') || q.startsWith('ALERTS');
          const result = vector
            ? q.startsWith('ALERTS')
              ? []
              : [{ metric, value: [0, String(values.at(-1)[0])] }]
            : [{ metric: { ...metric, __name__: 'up' }, values }];
          return Response.json({
            status: 'success',
            data: { resultType: vector ? 'vector' : 'matrix', result },
          });
        },
      },
    );
    assert.equal(status, expected, variant);
    assert.equal(starts, variant === 'stale' ? 0 : 1);
  }
});

test('Docker waits only for starting health, never resends the restart', async () => {
  for (const [steps, expected, seconds] of [
    [['starting', 'healthy'], 'runtime_ready', 15],
    [['unhealthy'], 'unconfirmed', 10],
    [['starting'], 'unconfirmed', 50],
  ]) {
    let restarts = 0,
      elapsed = 0;
    const io = createIO(
      { live: true },
      {
        wait: async (ms) => {
          elapsed += ms;
        },
        local: async (method) => {
          if (method === 'POST') {
            restarts++;
            return {};
          }
          if (!restarts)
            return {
              Id: 'b'.repeat(64),
              Name: '/demo',
              State: { Running: false, Status: 'exited' },
            };
          return {
            State: {
              Running: true,
              Health: { Status: steps.length > 1 ? steps.shift() : steps[0] },
            },
          };
        },
      },
    );
    assert.equal(
      await io.execute({ mode: 'live', issue: 'ContainerDown', type: 'docker', name: 'demo' }),
      expected,
    );
    assert.equal(restarts, 1);
    assert.equal(elapsed, seconds * 1000);
  }
});
