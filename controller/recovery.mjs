import { isDeepStrictEqual } from 'node:util';

const sources = {
  HttpServiceDown: 'probe_success{job="blackbox",',
  TcpServiceDown: 'probe_success{job="blackbox-tcp",',
  HostDown: 'up{job="node-exporter",',
};

// Sample times come from the stored series, never from repeated evaluation steps.
export function verificationPolicy(target) {
  const interval = target.intervalSeconds ?? 15;
  const samples = target.recoverySamples ?? 3;
  const startup = target.startupSeconds === undefined ? 0 : target.startupSeconds;
  if (
    !Number.isInteger(startup) ||
    startup < 0 ||
    startup > 300 ||
    !Number.isInteger(interval) ||
    interval < 5 ||
    interval > 120 ||
    !Number.isInteger(samples) ||
    samples < 3 ||
    samples > 30 ||
    (target.serviceSli !== undefined && typeof target.serviceSli !== 'boolean')
  ) {
    throw Error('Invalid verification policy');
  }
  return {
    version: 2,
    interval,
    samples,
    ...(startup ? { startup } : {}),
    serviceSli: target.serviceSli === true || target.auto === true,
  };
}

function requireData(condition) {
  if (!condition) throw Error('Insufficient recovery evidence');
}

class DelayedSample extends Error {}

export async function recover(p, { call, run, wait, clock }) {
  let started = false;
  try {
    if (p.issue === 'ContainerDown') {
      requireData(p.type === 'docker');
      started = true;
      const result = await run(p);
      if (result === 'precheck_failed') return result;
      return result === true ? 'runtime_ready' : 'unconfirmed';
    }
    const { interval, samples, serviceSli, startup = 0 } = p.verification;
    requireData(Object.hasOwn(sources, p.issue));
    const tag = 'container="' + p.target + '"}';
    const signal = sources[p.issue] + tag;
    const sli = 'tlab_service_sli_ok{' + tag;
    const alert = 'ALERTS{alertname="' + p.issue + '",' + tag;
    const query = async (expr, time, type) => {
      const res = await call(
        'http://tlab-prometheus:9090/api/v1/query?query=' +
          encodeURIComponent(expr) +
          '&time=' +
          time,
        {},
      );
      const body = await res.json();
      requireData(
        body.status === 'success' &&
          !body.warnings?.length &&
          body.data?.resultType === type &&
          Array.isArray(body.data.result),
      );
      return body.data.result;
    };
    // The instant result rules out a series that went stale after its last stored value.
    async function read(selector, now, after, prior) {
      const range = after === undefined ? interval * 2 : Math.ceil(now - after) + 1;
      const [raw, current] = await Promise.all([
        query(selector + '[' + range + 's]', now, 'matrix'),
        query('timestamp(' + selector + ')', now, 'vector'),
      ]);
      requireData(raw.length === 1 && current.length === 1);
      const { __name__: name, ...labels } = raw[0].metric;
      const points = raw[0].values;
      requireData(
        name === selector.split('{')[0] &&
          labels.container === p.target &&
          isDeepStrictEqual(labels, current[0].metric) &&
          Array.isArray(points) &&
          points.length > 0,
      );
      const [last, value] = points.at(-1);
      requireData(Number.isFinite(last) && Number(current[0].value[1]) === last && last <= now);
      if (now - last >= interval * 1.5) throw new DelayedSample();
      if (after === undefined) {
        requireData(value === '0');
        return labels;
      }
      requireData(isDeepStrictEqual(prior, labels));
      const fresh = points.filter(([t]) => t > after);
      let prev = after;
      let healthy = 0;
      let first;
      for (const [t, v] of fresh) {
        requireData(Number.isFinite(t) && t > prev && t - prev <= interval * 1.5);
        prev = t;
        // A slow boot can explain initial zeros only. Never erase a relapse.
        if (!healthy && t <= after + startup && v === '0') continue;
        requireData(v === '1');
        first ??= t;
        healthy++;
      }
      requireData(healthy >= samples && last - first >= (samples - 1.25) * interval);
    }

    // Scrapes and recording rules can finish out of phase. Retry only evidence
    // reads, with a new common timestamp and the original freshness threshold.
    async function snapshot(after, prior) {
      for (let attempt = 0; ; attempt++) {
        const now = clock() / 1000;
        try {
          const identity = await read(signal, now, after, prior?.identity);
          const service = serviceSli ? await read(sli, now, after, prior?.service) : null;
          return { identity, service, now };
        } catch (err) {
          if (!(err instanceof DelayedSample) || attempt) throw err;
          await wait(interval * 500);
        }
      }
    }
    const prior = await snapshot();
    started = true;
    const result = await run(p);
    if (result === 'precheck_failed') return result;
    if (result !== true) return 'unconfirmed';
    const after = clock() / 1000;
    await wait((startup + (samples + 0.5) * interval) * 1000);
    const { now } = await snapshot(after, prior);
    requireData((await query(alert, now, 'vector')).length === 0);
    return serviceSli ? 'verified' : 'signal_recovered';
  } catch {
    // Never retry an action on an uncertain outcome.
    return started ? 'unconfirmed' : 'precheck_failed';
  }
}
