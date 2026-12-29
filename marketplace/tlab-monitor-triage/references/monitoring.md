# Distinguishing outages from lost telemetry

## Read samples before interpreting an alert

- Pin the job, target, module and timestamps. Compare the last raw sample to the configured scrape cadence. A query evaluation timestamp can be newer than the measurement. Range windows and lookback can preserve older observations. A graph ending in zero several intervals ago gives a last known failure and an unknown current state.
- For the Blackbox probe job, up=1 and probe_success=0 mean that Prometheus scraped a failed probe result. With up=0 the scrape itself failed. A missing probe series can also mean relabeling, target removal or a query mismatch. Compare target inventory, scrape error and other targets on the same exporter before claiming a monitoring outage.
- A stale series can drop out of an instant expression and clear an alert without a successful sample. A short range-based rate may continue to evaluate on earlier samples. A rule's for duration measures continued truth at evaluations, not a fixed number of independent scrapes. A faster evaluator can reuse one bad sample. A short excerpt does not establish when a pending period began.
- For a signal gap, ask for matching raw samples, the corresponding scrape up series and the exact target's recent transaction results. If samples resume healthy, name the first observed success and last observed success. Do not backdate recovery, convert a gap into downtime, or close solely on a healthy synthetic path.

## Choose the next observation

| Evidence | First discriminator | Decision |
| --- | --- | --- |
| Scrape refused, direct readiness passes | Confirm target address, port, exporter listener and scrape path | Investigate collection first. A healthy endpoint does not establish every business function is healthy |
| Scrape and direct readiness fail | Compare a real transaction or independent synthetic from another network now | Escalate potential service impact while checking shared routing, host and process state |
| One HTTP probe fails | Compare DNS result, TLS hostname, chain, clock, HTTP status and expected module policy at the failed stage | A successful request to another address or path is weak counterevidence |
| TCP refused or timed out | Compare listener binding and reachability from an independent route | A refusal can come from filtering or a listener. A timeout alone cannot locate the failure |
| Many alerts in the same minute | Compare sites, collectors, failure domains and an external user signal | A shared monitoring path is a hypothesis. Do not dismiss confirmed customer errors |

## Notifications and closure

Check any claim about grouping against the actual route. If alertname is a grouping key, different alert names would normally be delivered in separate groups. Ask whether the route differs, a downstream system rebundled messages, or the paste combines several notifications. Never infer shared causation from this mismatch.

If the source is still firing without a page, compare group wait, inhibition, silences and receiver delivery. Escalate a delivery gap to the monitoring owner. A rule may stay firing under keep_firing_for after its expression clears. One good probe only describes one path at one point. If raw evidence and controller status disagree, keep the discrepancy explicit.

Group labels pick delivery batches. They do not establish root cause. TLab groups by alert name, instance and container. Delivery can also be delayed, inhibited, silenced or retried. Distinguish missing mail from a missing rule instance, and both from a missing time series. If the incident only concerns monitoring coverage, explicitly close that narrower scope once collection and alert delivery are verified. For business impact, verify the affected transaction and relevant error or latency indicators over the stated window. Track unresolved observability work separately.
