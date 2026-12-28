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
    const identified = Boolean(a.labels.instance || a.labels.container || a.fingerprint);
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
