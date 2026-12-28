# TLab Monitor Triage

**Suggested price** Free

Turn a noisy alert group into an incident note you can hand to the next operator. Paste a small, anonymized Alertmanager payload or log excerpt into your agent.

- Group duplicates and separate active alerts from resolved ones.
- Distinguish exporter or probe failures from evidence of an application outage.
- Get a short list of diagnostic checks, recovery criteria and an escalation condition.

**Example input**

HostDown fired twice for host-A. Its HTTP probe still succeeds. The last scrape timed out.

**Example result**

One active scrape incident with two notifications. The HTTP probe still succeeds, so a host outage is unconfirmed. Compare the exporter scrape error with other targets on the same network. Confirm recovery when fresh scrapes succeed and HostDown resolves. Escalate if independent service checks also fail.

**Requirements and limits**

Use a compatible agent with a redacted text sample. This skill needs no integration, API key or paid tool call. Your agent's own usage terms still apply. It cannot monitor continuously, contact a server, approve requests or change infrastructure. The full self-hosted TLab Monitor stack is separate.
