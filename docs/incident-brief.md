# Share a reduced incident brief

Run `node tools/incident-brief.mjs --demo` with Node.js 22.9+ from the
self-hosted archive. No accounts or live systems are involved. In the
[synthetic input](../examples/brief.json), two notifications about the same
HTTP failure appear ahead of a CPU alert with a gap in sampling. The
service is degraded and both burn windows exceed the supplied limit.
The previous simulation does not establish that a repair works.

## Two inputs

- The authenticated alerts webhook returns an extra `brief` beside
  `results`. It uses only the submitted alerts. It does not read the audit
  database, accept enrichment from the webhook or call an AI service.
  Ordinary Alertmanager delivery does not consume the response as a new
  workflow. The existing controller and its recovery policy still run.
  Never replay an incident to the webhook just to get a brief.
- For offline review, pipe one JSON object containing `alerts` to the CLI.
  In PowerShell use `Get-Content -Raw examples/brief.json | node tools/incident-brief.mjs`.
  In a POSIX shell use `node tools/incident-brief.mjs < examples/brief.json`.
  The CLI does not submit proposals. It accepts up to 512000 bytes, 1–100
  alerts, optional observations and up to 50 optional audit rows.

For enrichment, set `observations[].row` to the first **one-based input
row** of each alert group. Copy only categorical values defined in
[the evidence module](../controller/evidence.mjs). Use aligned one-hour
and nested five-minute event counts for the same service, policy and
end time. Provide goal as a percentage, limit as a multiplier and all
six count settings as strings. Incomplete inputs cannot clear an alert.

An authorized operator can locally add the history endpoint's `history`
array with unique audit IDs. Only exact container and known issue matches
count. Use one environment with stable, unique target names. Omit history
if targets were reused. Counts can include this incident and the same
rows can match multiple cycles. The endpoint covers at most 50 recent
proposals in 24 hours. It does not measure incident frequency or indicate
that the same plan was used.

## Output contract

Share only the reviewed `tlab.brief.v1` object. Never forward the response
envelope, raw input or credentials. A null webhook brief means no usable
batch. Stop on null, unknown schema or CLI error. An unsupported alert
becomes ManualReview. Cases use batch-local aliases, not persistent IDs.
Notifications can repeat. A resolved notification is not a health check.
Sample, rule and impact fields default to unknown. Burn values are ratios
to allowed error rate. A breach requires both windows strictly above the
configured limit. History is null when unavailable. Zero means no matches
in the supplied sample. Only live verified and live failed records count
in their respective categories. Simulations are separate. All other results
are inconclusive for this summary.

The brief drops identifiers, labels, annotations, notes and timestamps.
Categories and aggregate counts may still be sensitive. Review local policy
before sharing. Any subsequent routing to an assistant requires a separate
operator decision or an authorized integration. Do not connect suggested
actions to the approval endpoint.
