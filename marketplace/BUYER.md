# TLab Monitor · SRE Incident Triage

An on-call analyst for sanitized text. Load the tlab-monitor-triage folder in a compatible skill host. No infrastructure login, monitoring integration or configuration is required. Your agent's own usage terms apply.

## Try it

> Can I close this incident? The alert is resolved. The last two probes failed at 09:00 and 09:01 UTC, then samples stopped. Scrapes are normally one minute apart. It is now 09:12. Checkout volume looks normal.

Look for a decision to keep investigating, the distinction between missed observations and recovery, and a request to compare the original probes with representative checkout results.

## Bring your own case

Provide the decision you need, an anonymous service alias, observation times with timezone, the rule, sample cadence, most recent readings and user impact. Omit unknown fields. For a burn-rate review include eligible requests, failures, the success target, comparator and aligned windows.

Request an incident handoff, closure review or SLO comparison. English is the default. You may request another language. Verify the conclusions with the service owner.

The Skill cannot access your services, run commands or verify live recovery. Incident Desk and the self-hosted controller are separate products. Remove secrets, customer details and machine identifiers before sharing any text.
