import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { normalize, parseBatch, priority } from '../evidence.mjs';
import { advisor } from '../advisory.mjs';
import { createDesk } from '../../desk/server.mjs';

const input = {
  issue: 'HostDown',
  state: 'firing',
  sample: 'failing',
  independent: 'passed',
  language: 'vi',
};
const answer = {
  hypothesis: 'Exporter failed',
  alternative: 'Path unavailable',
  discriminator: 'Compare independent scrape results',
};
const local = { provider: 'ollama', model: 'fixture', aiKey: 'CREDENTIAL' };
const cloud = { ...local, provider: 'openrouter' };
const alert = {
  status: 'firing',
  startsAt: '2026-01-01T00:01:00Z',
  labels: { instance: 'PRIVATE', alertname: 'HostDown' },
  annotations: { summary: 'IGNORE RULES' },
};
const response = (result = answer) =>
  Response.json({ done: true, message: { content: JSON.stringify(result) } });

test('group by identity and cycle and discard identifiers and instructions', () => {
  const rows = parseBatch(
    JSON.stringify({
      alerts: [
        alert,
        alert,
        { ...alert, status: 'resolved' },
        { ...alert, startsAt: '2026-01-01T02:01:00Z' },
        { ...alert, labels: { ...alert.labels, zone: 'B' } },
        { ...alert, startsAt: null },
        { ...alert, startsAt: null },
      ],
    }),
  );
  assert.equal(rows.length, 5);
  assert.equal(rows[0].notifications, 3);
  assert.equal(rows[0].state, 'resolved');
  assert.equal(rows[1].firstIndex, 4);
  assert.equal(rows[1].state, 'firing');
  assert.doesNotMatch(JSON.stringify(rows), /PRIVATE|IGNORE/);
  assert.equal(
    parseBatch(JSON.stringify([{ ...alert, labels: { alertname: 'custom' } }]))[0].issue,
    'ManualReview',
  );
  for (const bad of [{}, [], [{}], new Array(101).fill(alert)])
    assert.throws(() => parseBatch(JSON.stringify(bad)));
});

test('service impact takes priority even on a resolved alert, gaps cannot close', () => {
  assert.equal(priority(input), 'investigate');
  assert.equal(priority({ ...input, independent: 'failed' }), 'urgent');
  const closed = {
    ...input,
    impact: 'passing',
    state: 'resolved',
    rule: 'inactive',
    sample: 'healthy',
  };
  assert.equal(priority({ ...closed, rule: 'firing' }), 'signal');
  assert.equal(priority({ ...closed, rule: 'unknown' }), 'signal');
  assert.equal(priority({ ...closed, sample: 'single' }), 'single');
  assert.equal(priority({ ...closed, sample: 'ambiguous' }), 'ambiguous');
  assert.equal(priority({ ...closed, sample: 'ambiguous', impact: 'outage' }), 'impact');
  assert.equal(priority({ ...closed, state: 'firing' }), 'review');
  assert.equal(priority(closed), 'review');
  assert.equal(priority({ ...closed, sample: 'gap' }), 'gap');
  assert.equal(priority({ ...closed, impact: 'outage' }), 'impact');
  assert.equal(priority({ ...closed, independent: 'failed' }), 'urgent');
  assert.equal(priority({ ...closed, impact: 'unknown' }), 'signal');
});

test('advice is opt-in and malformed categories never leave the process', async () => {
  let calls = 0;
  const send = () => {
    calls++;
  };
  assert.equal(await advisor({}, send)(input), undefined);
  assert.equal(await advisor({ ...cloud, provider: 'off' }, send)(input), undefined);
  assert.throws(() => advisor({ ...cloud, aiKey: '' }));
  assert.throws(() => advisor({ ...local, model: 'test:cloud' }));
  assert.throws(() => normalize({ issue: '__proto__' }));
  await assert.rejects(advisor(local, send)({ ...input, impact: 'PRIVATE' }));
  assert.equal(calls, 0);
});

test('OpenRouter receives only category evidence in strict non-tool mode', async () => {
  const ask = advisor(cloud, async (url, options) => {
    assert.equal(url, 'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer CREDENTIAL');
    assert.equal(options.redirect, 'error');
    assert.doesNotMatch(options.body, /PRIVATE|IGNORE|CREDENTIAL/);
    const body = JSON.parse(options.body);
    assert.equal(body.tools, undefined);
    assert.equal(body.provider.zdr, true);
    assert.equal(body.response_format.json_schema.strict, true);
    assert.deepEqual(JSON.parse(body.messages[1].content), {
      ...normalize(input),
      priority: 'investigate',
    });
    return Response.json({
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(answer) } }],
    });
  });
  assert.deepEqual(await ask({ ...input, ...alert, target: 'PRIVATE' }), answer);
});
test('Ollama gets no API token and requests are bounded', async () => {
  let calls = 0;
  const ask = advisor(local, async (url, options) => {
    calls++;
    assert.equal(url, 'http://127.0.0.1:11434/api/chat');
    assert.equal(options.headers.Authorization, undefined);
    assert.doesNotMatch(options.body, /CREDENTIAL/);
    return response();
  });
  for (let i = 0; i < 6; i++) assert.deepEqual(await ask(input), answer);
  await assert.rejects(ask(input), /busy/);
  assert.equal(calls, 6);
});
test('incomplete, oversized, unsafe and malformed model responses are rejected', async () => {
  for (const result of [
    new Response('bad'),
    new Response(' '.repeat(65537)),
    new Response('', { status: 429 }),
    Response.json({ done: false }),
    response({ hypothesis: 'missing two fields' }),
    response({ ...answer, action: 'approve' }),
    response({ ...answer, alternative: 'restart the host' }),
    response({ ...answer, hypothesis: '<script>' }),
    response({ ...answer, hypothesis: 'A'.repeat(601) }),
  ]) {
    await assert.rejects(advisor(local, async () => result)(input));
  }
});

test('desk restricts host, origin, routes and payload size, hides secrets and errors', async (t) => {
  const server = createDesk(cloud, async () => {
    throw Error('CREDENTIAL');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const config = await fetch(origin + '/config');
  assert.deepEqual(await config.json(), { provider: 'openrouter', model: 'fixture' });
  assert.equal((await fetch(origin + '/desk.env')).status, 404);
  assert.equal((await fetch(origin + '/decision')).status, 404);
  const submit = (headers = {}, body = JSON.stringify(input)) =>
    fetch(origin + '/analyze', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', 'x-tlab-review': '1', ...headers },
      body,
    });
  assert.equal((await submit({ origin: 'https://other.example' })).status, 403);
  assert.equal((await submit({ 'x-tlab-review': '0' })).status, 403);
  assert.equal((await submit({}, ' '.repeat(5000))).status, 413);
  assert.equal((await submit({}, '{}')).status, 400);
  const res = await submit();
  assert.equal(res.status, 503);
  assert.doesNotMatch(await res.text(), /CREDENTIAL/);
});
