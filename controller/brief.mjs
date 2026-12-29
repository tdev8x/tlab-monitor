import { assessment, burnPair, normalize, parseBatch, triageOrder } from './evidence.mjs';

// Only copy enumerated values and locally computed numbers. No outbound I/O.
function historySummary(rows, alert, issue) {
  const target = alert.labels.container;
  if (
    rows === undefined ||
    issue === 'ManualReview' ||
    typeof target !== 'string' ||
    !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,98}$/.test(target)
  )
    return null;
  const counts = { verified: 0, failed: 0, simulated: 0, other: 0 };
  for (const row of rows) {
    if (row.target !== target || row.issue !== issue) continue;
    if (row.mode === 'live' && ['verified', 'failed'].includes(row.result)) counts[row.result]++;
    else if (row.mode === 'simulate' && row.result === 'simulated') counts.simulated++;
    else counts.other++;
  }
  return counts;
}

export function incidentBrief({ alerts, observations = [], history }) {
  const groups = parseBatch(JSON.stringify({ alerts }));
  if (!Array.isArray(observations) || observations.length > groups.length)
    throw Error('Observations');
  if (history !== undefined) {
    if (!Array.isArray(history) || history.length > 50) throw Error('History');
    const ids = new Set();
    for (const row of history) {
      if (
        !row ||
        typeof row.id !== 'string' ||
        !row.id.trim() ||
        ids.has(row.id) ||
        typeof row.target !== 'string' ||
        typeof row.issue !== 'string' ||
        typeof row.result !== 'string'
      )
        throw Error('History row');
      ids.add(row.id);
    }
  }
  const seen = new Set();
  for (const observation of observations) {
    const group = groups.find((g) => g.firstIndex === observation?.row);
    if (!group || seen.has(group.firstIndex)) throw Error('Observation row');
    seen.add(group.firstIndex);
    const { impact, sample, rule, independent, detail } = normalize({
      ...observation,
      issue: group.issue,
      state: group.state,
      language: 'en',
    });
    Object.assign(group, {
      impact,
      sample,
      rule,
      independent,
      detail,
      counts: observation.counts ?? null,
    });
    if (group.counts !== null && !burnPair(group.counts)) throw Error('Invalid counts');
  }
  return {
    schema: 'tlab.brief.v1',
    cases: triageOrder(groups).map((index) => {
      const g = groups[index];
      const pair = burnPair(g.counts);
      return {
        ref: 'case-' + g.firstIndex,
        issue: g.issue,
        state: g.state,
        notifications: g.notifications,
        impact: g.impact,
        sample: g.sample,
        rule: g.rule,
        independent: g.independent,
        detail: g.detail,
        priority: assessment(g),
        burn: pair
          ? {
              status: pair.status,
              hour: pair.hour?.burn ?? null,
              fiveMinutes: pair.short?.burn ?? null,
            }
          : null,
        history: historySummary(history, alerts[g.firstIndex - 1], g.issue),
      };
    }),
  };
}

// Ingest is not a read credential. Never trust enrichment supplied to a webhook.
export function webhookBrief(alerts) {
  try {
    return incidentBrief({ alerts });
  } catch {
    return null;
  }
}
