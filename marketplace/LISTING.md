# TLab Monitor SRE Incident Analyst

## Summary

Turn a sanitized alert group or incident timeline into a concise on-call handoff with evidence, competing explanations and recovery checks.

## What it does

- Group repeated notifications while keeping separate targets and alert cycles distinct.
- Compare scrape health, probe results and actual service impact to identify the next useful check.
- Draft a handoff or postmortem that separates confirmed facts from unanswered questions.
- Evaluate whether the available evidence supports incident closure.

## Who it helps

- On-call engineers deciding whether to escalate an alert.
- Homelab operators sorting out exporter failures, container health and guest availability.
- Incident leads reconstructing a timeline and preparing a shift handoff.

## About this skill

A missing alert can mean the service recovered. It can also mean the monitoring system stopped collecting data. TLab helps you decide which conclusion the evidence supports.

Paste an anonymized incident timeline, alert payload or short log excerpt. Include the observation time, expected monitoring cadence and one independent service signal where available. The agent compares what each measurement can establish, identifies conflicting evidence and names the observation most likely to distinguish competing explanations.

The included guides cover Prometheus, Alertmanager, Blackbox Exporter and common Linux, Docker and Proxmox diagnostic questions. They keep alert cycles, business impact and telemetry gaps separate across repeated incident reviews. Supplied deployment settings take precedence over example thresholds.

## Example session

**Request**

An HTTP alert fired at 12:02. The last two probe samples were both zero. We normally scrape every minute. It is now 12:14, no new results have appeared, the alert is gone, and order volume looks normal. I do not know the notification settings. Can I close the incident?

**Example response**

Keep the monitoring issue open. Normal order volume is reassuring, but the last available probes failed and there is no current measurement. A series that stops reporting can disappear from an alert expression without ever recording a successful result.

Compare the most recent raw probe samples with scrape health for the same target. If the scrape also failed, investigate collection and the exporter path. If scrapes continued but results are missing, compare target labels, module selection and recent monitoring changes.

Check order success and latency for the affected route during the gap. Escalate immediately if transactions are failing. Record the interval as unobserved unless independent evidence establishes impact. Confirm recovery with fresh successful probes and healthy transactions throughout your normal observation window. Verify alert delivery separately if it was affected.

## Compatibility and limits

Requires a compatible agent and sanitized text. No external account, API key, file access, installed service or paid tool call is required by the skill. Your agent's own terms apply. The skill cannot query infrastructure, execute changes, verify live recovery or guarantee a root cause. Have an operator review the guidance before acting.

## FAQ

**Can I paste a production log?** Remove credentials, identifiers, personal information and sensitive payloads first. Use stable aliases for the same target.

**Does the skill support custom alerts?** Include the expression, timing and relevant deployment context. The agent will identify which conclusions are still uncertain.

**Can it work in Vietnamese?** The skill asks your agent to reply in your language. Language quality depends on the agent.
