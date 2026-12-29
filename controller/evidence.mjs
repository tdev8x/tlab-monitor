// This file is shared by the browser, the desk server and the controller.
// Only bounded categorical evidence may cross the model boundary.
export const fields = {
  issue: [
    'HostDown',
    'HttpServiceDown',
    'TcpServiceDown',
    'HostHighCPU',
    'HostLowMemory',
    'HostDiskAlmostFull',
    'ContainerDown',
    'ManualReview',
  ],
  state: ['unknown', 'firing', 'resolved'],
  impact: ['unknown', 'passing', 'degraded', 'outage'],
  sample: ['unknown', 'failing', 'gap', 'ambiguous', 'single', 'healthy'],
  rule: ['unknown', 'pending', 'firing', 'inactive'],
  independent: ['unknown', 'failed', 'passed'],
  detail: [
    'unknown',
    'refused',
    'timeout',
    'tls',
    'dns',
    'status',
    'oom',
    'exit137',
    'unhealthy',
    'storage',
    'guestAgent',
  ],
  language: ['en', 'vi'],
};
export function normalize(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !Object.hasOwn(raw, 'issue'))
    throw Error('Invalid evidence');
  const result = {};
  for (const [name, values] of Object.entries(fields)) {
    const value = Object.hasOwn(raw, name) ? raw[name] : values[0];
    if (!values.includes(value)) throw Error('Invalid ' + name);
    result[name] = value;
  }
  return result;
}
export function priority(e) {
  if (e.impact === 'outage' || e.impact === 'degraded') return 'impact';
  if (e.independent === 'failed') return 'urgent';
  if (e.sample === 'ambiguous') return 'ambiguous';
  if (e.sample === 'gap') return 'gap';
  if (e.sample === 'single') return 'single';
  if (
    e.rule === 'inactive' &&
    e.sample === 'healthy' &&
    e.independent !== 'failed' &&
    e.impact === 'passing'
  )
    return 'review';
  if (e.sample === 'healthy') return 'signal';
  return 'investigate';
}

// A saved observation records entry time, not scrape time. Repeated clicks
// never become extra evidence for recovery.
export function recordPoint(item, at = new Date()) {
  const evidence = normalize({ ...item, language: 'en' });
  const history = item.history || [];
  if (history.length && JSON.stringify(history.at(-1).evidence) === JSON.stringify(evidence))
    return 'unchanged';
  if (history.length >= 50) return 'full';
  history.push({ at: at.toISOString(), evidence });
  item.history = history;
  return 'saved';
}

export function differences(before, after) {
  const previous = normalize(before),
    current = normalize(after);
  return Object.keys(fields)
    .filter((k) => k !== 'language' && previous[k] !== current[k])
    .map((k) => [k, previous[k], current[k]]);
}

// Compare using scaled integers. A rate equal to the threshold does not exceed it.
export function burnPair(input) {
  if (!input) return null;
  const decimal = (text) => {
    if (typeof text !== 'string' || !/^\d{1,6}([.,]\d{1,6})?$/.test(text)) return null;
    const [a, b = ''] = text.split(/[.,]/);
    return BigInt(a + b.padEnd(6, '0'));
  };
  const count = (text) =>
    typeof text === 'string' && /^\d{1,15}$/.test(text) ? BigInt(text) : null;
  const objective = decimal(input.goal),
    limit = decimal(input.limit);
  const [n, b, m, c] = ['total1', 'bad1', 'total5', 'bad5'].map((k) => count(input[k]));
  if (
    !objective ||
    objective >= 100000000n ||
    !limit ||
    !n ||
    !m ||
    b === null ||
    c === null ||
    b > n ||
    c > m ||
    m > n ||
    c > b ||
    m - c > n - b
  )
    return { status: 'incomplete' };
  const rate = (bad, total) => {
    const numerator = bad * 100000000n,
      denominator = total * (100000000n - objective);
    return {
      burn: Number(numerator) / Number(denominator),
      above: numerator * 1000000n > denominator * limit,
    };
  };
  const hour = rate(b, n),
    short = rate(c, m);
  return { hour, short, status: hour.above && short.above ? 'breach' : 'below' };
}

export function assessment(item) {
  const result = priority(item);
  if (['impact', 'urgent'].includes(result)) return result;
  return burnPair(item.counts)?.status === 'breach' ? 'conflict' : result;
}

export function triageOrder(rows) {
  const levels = [
    'impact',
    'urgent',
    'conflict',
    'ambiguous',
    'gap',
    'investigate',
    'single',
    'signal',
    'review',
  ];
  return rows
    .map((_, i) => i)
    .sort((a, b) => levels.indexOf(assessment(rows[a])) - levels.indexOf(assessment(rows[b])));
}

// Never collapse different label sets or alert cycles merely because a notification grouped them.
export function parseBatch(text) {
  if (typeof text !== 'string' || text.length > 512000) throw Error('Size');
  const payload = JSON.parse(text);
  const alerts = Array.isArray(payload) ? payload : payload?.alerts;
  if (!Array.isArray(alerts) || !alerts.length || alerts.length > 100) throw Error('Batch');
  const groups = new Map();
  for (const [i, a] of alerts.entries()) {
    if (
      !a ||
      !['firing', 'resolved'].includes(a.status) ||
      typeof a.labels?.alertname !== 'string' ||
      !a.labels.alertname.trim()
    )
      throw Error('Alert');
    const labelSet = Object.entries(a.labels).sort(([a], [b]) => a.localeCompare(b));
    if (labelSet.some(([, v]) => typeof v !== 'string')) throw Error('Label');
    if (a.fingerprint != null && typeof a.fingerprint !== 'string') throw Error('Fingerprint');
    const identified = Boolean(
      a.labels.instance?.trim() || a.labels.container?.trim() || a.fingerprint?.trim(),
    );
    const key =
      identified && typeof a.startsAt === 'string' && Number.isFinite(Date.parse(a.startsAt))
        ? JSON.stringify([labelSet, a.fingerprint || '', a.startsAt])
        : i;
    const issue = fields.issue.includes(a.labels.alertname) ? a.labels.alertname : 'ManualReview';
    const current = groups.get(key) || {
      ...normalize({ issue }),
      notifications: 0,
      firstIndex: i + 1,
    };
    current.notifications++;
    if (current.state !== 'resolved') current.state = a.status;
    groups.set(key, current);
  }
  return [...groups.values()];
}
