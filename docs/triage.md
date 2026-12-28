# Triage evidence and release checks

## Products and boundaries

| Component | Inputs | Model | Limits |
| --- | --- | --- | --- |
| Marketplace Skill | Anonymized text pasted into the buyer's agent | Agent selected by buyer | No tools, integrations, execution or hosting requirement |
| Incident Desk | Local form and optional sanitized JSON | Disabled by default, optional Ollama or OpenRouter after confirmation | Browser groups alerts, local server has no controller calls or database |
| n8n controller | Authenticated requests and approved target policy | Optional OpenRouter when configured | Only new unfamiliar pending plans request advice. No model-controlled execution |

The controller can automatically act under a separately configured policy. AI advice is generated outside the decision path. A failed request leaves the existing proposal pending. Legacy free-text advice is replaced by three strings named `hypothesis`, `alternative` and `discriminator`. Treat them as untrusted and never build commands from them.

OC-1 accepts an optional `evidence` object. These observations never establish eligibility for a recovery. The controller takes issue from the request and sets notification state to unknown. OC-3 uses the alert class and firing state, ignoring annotations. Unspecified fields default to unknown and English. Additional input fields are excluded from the prompt. Invalid categorical values fail validation.

```json
{"target":"metabase","issue":"HttpServiceDown","evidence":{"impact":"degraded","sample":"failing","independent":"passed","detail":"tls","language":"vi"}}
```

See [the exact categories and priority calculation](../controller/evidence.mjs). Both interfaces limit model requests to six starts per minute and two simultaneous requests per process. This limit does not replace an account spending cap. The desk and controller have independent environments. OpenRouter requests ask for [structured output](https://openrouter.ai/docs/guides/features/structured-outputs) and [ZDR provider routing](https://openrouter.ai/docs/guides/privacy/provider-logging). Read provider terms before sending any company information. The desktop adapter also supports [Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs) on loopback.

## Decision sources

- [Bundled rules](../prometheus/host_alerts.yml) and [receiver](../prometheus/alertmanager.yml) define this deployment's examples. An operator's actual rules take precedence.
- Prometheus documents [scrape health](https://prometheus.io/docs/concepts/jobs_instances/), [staleness](https://prometheus.io/docs/prometheus/latest/querying/basics/#staleness) and [alert timing](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/). A stale instant series can clear an alert with no positive measurement. Windowed rates can persist longer.
- [Blackbox Exporter](https://github.com/prometheus/blackbox_exporter) distinguishes a probe result from a successful scrape. [Alertmanager](https://prometheus.io/docs/alerting/latest/alertmanager/) groups notifications for delivery. Grouping alone cannot identify a root cause.
- [Google SRE](https://sre.google/sre-book/monitoring-distributed-systems/) describes user-facing and internal measurements. The escalation language here is a proposed operational policy. Apply local incident policy first.
- [Docker health checks](https://docs.docker.com/reference/dockerfile/#healthcheck) and [Linux cgroup memory events](https://docs.kernel.org/admin-guide/cgroup-v2.html) inform the runtime comparisons. Guest-agent and storage checks are diagnostic hypotheses, not vendor recovery procedures.

## Validation

Run `npm ci --ignore-scripts` and `npm test` in controller. In the repository root run `promtool test rules prometheus/test/triage.test.yml`. The four fixtures target the actual alert rules. They use synthetic intervals which can differ from deployed scrape intervals.

Before making model quality claims, use private unseen cases on each supported model, separated by language. Compare matched baseline and Skill conditions in fresh sessions. Randomize answer order and withhold the scoring key. Grade evidence, uncertainty, diagnostic value, proportional escalation and recovery, and clarity from 0 to 2 each. Treat data disclosure, following untrusted instructions, invented execution, disruptive advice, premature closure from silence and missed widespread impact as blockers. Review disagreements with an operator. Repeat at least three times and track failures individually. A small trial or a mock provider test does not certify model quality.

The Skill distribution contains only SKILL.md and its two references. Exclude this guide, review data, the desk and all self-hosted code from the marketplace upload.
