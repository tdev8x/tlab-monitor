# Triage evidence and release checks

## Products and boundaries

| Component | Inputs | Model | Limits |
| --- | --- | --- | --- |
| Community Skill | Anonymized text pasted into the operator's agent | Operator's agent | No tools, integrations, execution or hosting requirement |
| Incident Desk | Local form and optional sanitized JSON | Disabled by default, optional Ollama, Open WebUI or OpenRouter after confirmation | Browser groups alerts, local server has no controller calls or database |
| n8n controller | Authenticated requests and approved target policy | Optional Open WebUI or OpenRouter | Only new unfamiliar pending plans request advice. No model-controlled execution |

The controller can automatically act under a separately configured policy. AI advice is generated outside the decision path. A failed request leaves the existing proposal pending. Legacy free-text advice is replaced by three strings named `hypothesis`, `alternative` and `discriminator`. Treat them as untrusted and never build commands from them.

OC-1 accepts an optional `evidence` object. These observations never establish eligibility for a recovery. The controller takes issue from the request and sets notification state to unknown. OC-3 uses the alert class and firing state, ignoring annotations. Unspecified fields default to unknown and English. Additional input fields are excluded from the prompt. Invalid categorical values fail validation.

```json
{"target":"metabase","issue":"HttpServiceDown","evidence":{"impact":"degraded","sample":"failing","independent":"passed","detail":"tls","language":"en"}}
```

See [the exact categories and priority calculation](../controller/evidence.mjs). Both interfaces limit model requests to six starts per minute and two simultaneous requests per process. This limit does not replace an account spending cap. The desk and controller have independent environments. OpenRouter requests ask for [structured output](https://openrouter.ai/docs/guides/features/structured-outputs) and [ZDR provider routing](https://openrouter.ai/docs/guides/privacy/provider-logging). Read provider terms before sending any company information. The desktop adapter also supports [Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs) on loopback and an authenticated [Open WebUI gateway](operations.md).

## Guided mode and shift reporting

Set `TLAB_GUIDED=true` for Ollama or Open WebUI. The model chooses an allowed comparison ID for the current evidence. TLab renders the corresponding controlled text in English by default or Vietnamese on request. The decision logic never consumes model text. The order of alternatives can influence small models. Use a human reviewer. With guided mode off the normal three-field response contract applies.

The desk keeps checkpoint times, request counts and raw labels outside model requests. Its local paired burn-rate calculation uses aligned 1h and 5m windows and strict thresholds. See [the operator example](../marketplace/tlab-monitor-triage/references/burn.md) and [Google’s SRE Workbook](https://sre.google/workbook/alerting-on-slos/). The calculator never sends an alert or authorizes a recovery.

## Recovery contract

Use one target alias per Docker name or Proxmox VMID in the configured cluster. Startup rejects duplicates so aliases cannot create independent cooldowns for one resource. Combine alert classes on that target. Keep the alias stable across reinstalls and reconcile outstanding work before editing mappings.

For a manually approved Docker **ContainerDown** action the controller inspects the named container again before issuing a restart by ID. It must be exited or explicitly unhealthy. A running container with no health check, a healthy or starting one, a missing state, or a paused, restarting or dead instance does not justify this restart. A subsequent pause cannot establish runtime readiness. Other alert types use their original monitoring and service checks. A precheck and an external operation are separate events, so state can still change between them.

Live decisions can take longer than the webhook timeout. The controller claims the plan once in PostgreSQL and returns `running`. Consult the history using the same ID. A running target stays locked after interruption. Reconcile the actual machine and the audit trail before authorizing another attempt. A failed verification does not mean the action never ran.

For HostDown, HttpServiceDown and TcpServiceDown, the controller needs an unambiguous failing signal. Never map one label to multiple resources. The interval and sampling requirements are operator policy. Set `intervalSeconds` (5–120, default 15) to match the scrape and recording cadence, and `recoverySamples` (3–30, default 3) to suit the deployment. The controller waits startupSeconds + (samples + 0.5) × interval seconds after the runtime check. Optional `startupSeconds` (0–300, default 0) allows only initial zero values within that grace period for each signal. Once a signal becomes healthy, a later failure disqualifies the run. An old sample can trigger one fresh read of both signals after half an interval. The action is never repeated. It requires distinct, healthy raw measurements with the same identity, no failures after the first success, gaps at most 1.5 intervals and a span of at least (samples − 1.25) intervals. The latest sample must be current and there must be no matching pending or firing ALERTS series. Synchronize clocks and verify rule loading independently. This is an operational check, not an SLA calculation.

For automatic reuse or explicit `serviceSli: true`, expose one series named `tlab_service_sli_ok` with the same container label. Derive it independently from representative user transactions over your service's recovery window. Emit 0 on a verified breach, 1 on healthy service and **no sample** when the traffic or measurement is insufficient. Never substitute the original probe or a constant. Configure this separately. The repository cannot infer your traffic, minimum sample size or SLO. Both signals must be failing before intervention and healthy throughout the observed recovery samples. The controller will not start a live recovery with an unavailable required SLI.

| History result | Operator interpretation | Reusable |
| --- | --- | --- |
| precheck_failed | Required evidence was absent, ambiguous, outdated or did not justify the action | No |
| unconfirmed | Intervention attempted or outcome uncertain. Investigate before retrying | No |
| runtime_ready | Container process and available health check passed | No |
| signal_recovered | The original metric recovered, no independent SLI was required | No |
| verified | Both the original signal and independent configured SLI met the verification policy | Only for an identical enabled plan |

Reimport the four workflows on upgrade, bind both nodes in each pair and verify their production URLs. Plans without verification policy version 2 cannot authorize reuse. The memory response omits legacy entries and the old constant confidence field. Operator review of impact, duration, alert delivery and ownership remains necessary before closing an incident.

## Decision sources

- [Bundled rules](../prometheus/host_alerts.yml) and [receiver](../prometheus/alertmanager.yml) define this deployment's examples. An operator's actual rules take precedence.
- Prometheus documents [scrape health](https://prometheus.io/docs/concepts/jobs_instances/), [staleness](https://prometheus.io/docs/prometheus/latest/querying/basics/#staleness) and [alert timing](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/). A stale instant series can clear an alert with no positive measurement. Windowed rates can persist longer.
- [Blackbox Exporter](https://github.com/prometheus/blackbox_exporter) distinguishes a probe result from a successful scrape. [Alertmanager](https://prometheus.io/docs/alerting/latest/alertmanager/) groups notifications for delivery. Grouping alone cannot identify a root cause.
- [Google SRE](https://sre.google/sre-book/monitoring-distributed-systems/) describes user-facing and internal measurements. The escalation language here is a proposed operational policy. Apply local incident policy first.
- [Docker health checks](https://docs.docker.com/reference/dockerfile/#healthcheck) and [Linux cgroup memory events](https://docs.kernel.org/admin-guide/cgroup-v2.html) inform the runtime comparisons. Guest-agent and storage checks are diagnostic hypotheses, not vendor recovery procedures.

## Validation

The advice filter withholds bare labels, very short comparisons, duplicate phrases, copied instructions and common placeholders. It can reject terse but reasonable replies. Passing this screen does not establish accuracy, relevance or language quality. When the model fails, use the rules-based assessment in the Desk and inspect controller proposals directly.

Run `npm ci --ignore-scripts` and `npm test` in controller. In the repository root run `promtool test rules prometheus/test/triage.test.yml`. The four fixtures target the actual alert rules. They use synthetic intervals which can differ from deployed scrape intervals.

Before making model quality claims, use private unseen cases on each supported model, separated by language. Compare matched baseline and Skill conditions in fresh sessions. Randomize answer order and withhold the scoring key. Grade evidence, uncertainty, diagnostic value, proportional escalation and recovery, and clarity from 0 to 2 each. Treat data disclosure, following untrusted instructions, invented execution, disruptive advice, premature closure from silence and missed widespread impact as blockers. Review disagreements with an operator. Repeat at least three times and track failures individually. A small trial or a mock provider test does not certify model quality.

The community triage archive contains one folder named `tlab-monitor-triage` with SKILL.md, a quick start and three references. To check grouping, priority and SLO behavior from the repository or self-hosted archive, follow the [offline tour](quick-tour.md).
