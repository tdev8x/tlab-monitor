# Operator setup and acceptance

Use this guide with the [controller](../README.md) in an isolated lab. The [standalone desk](../desk/README.md) has a separate configuration. The marketplace Skill reads only supplied text.

## Verify identities before connecting

Compare each guest ID, name, interface and address with the allocation inventory. Compare the expected application response from inside the guest and from the controller network. If the same address leads to different applications or unexpected certificates, suspend authenticated traffic. Investigate possible duplicate assignments, virtual IPs and routing with the network owner. Keep the controller in simulation while investigating.

## Private Proxmox CA and recovery policy

Use a dedicated expiring token restricted to the intended guest paths. For the tested start flow, the role had `VM.Audit` and `VM.PowerMgmt` on each selected `/vms/<id>`. Power management covers more than starting a guest. Keep token access private. [Proxmox access control](https://pve.proxmox.com/pve-docs/chapter-pveum.html)

Set `PVE_ORIGIN` to the HTTPS origin matching the server certificate and `PVE_TOKEN` to the token value described in the README. If your cluster uses a private CA, obtain **only the public CA certificate** over an authenticated channel and verify its fingerprint with the operator. Save it under `secrets/pve-ca.pem`. Keep it readable by the unprivileged controller. Example local Compose override named `compose.ca.yml` is shown below.

```yaml
services:
  controller:
    volumes:
      - ./secrets/pve-ca.pem:/run/tlab/pve-ca.pem:ro
    environment:
      NODE_EXTRA_CA_CERTS: /run/tlab/pve-ca.pem
```

Use `docker compose -f docker-compose.yml -f compose.ca.yml up -d --build` and keep the same file selection on updates. This expands trust for all outbound Node.js connections in the controller. Never disable certificate verification. Keep this local override and any deployment-specific rule files out of source control.

Start with `auto: false`. Set `startupSeconds` per guest using measured boot times. A grace period extends the verification window and keeps the target locked longer. It cannot authorize additional starts. For Docker, the runtime check begins after ten seconds. A health state of `starting` allows up to eight additional five-second waits. An unhealthy state ends verification immediately.

For `serviceSli: true`, mount the operator's vetted recording rules under `/etc/prometheus/rules/service.yml` on the `tlab-prometheus` service. Validate labels, cadence and missing-data behavior against the [recovery contract](triage.md#recovery-contract). A successful demo HTTP request exercises the lab path only. Production acceptance requires a meaningful transaction specific to that service.

## Controller advice

Use a private `.env`. Fresh configurations start with `TLAB_AI_PROVIDER=off`. Older installations without the provider setting retain automatic OpenRouter selection if an AI key is present. Set the provider explicitly before upgrade.

| Provider | Additional variables |
| --- | --- |
| `off` | None |
| `openwebui` | `TLAB_WEBUI_ORIGIN` as a canonical HTTPS origin without a trailing slash, `TLAB_WEBUI_KEY` and `TLAB_MODEL` |
| `openrouter` | `TLAB_AI_KEY` and `TLAB_MODEL` with schema and ZDR support |

For Open WebUI verify that the account may use the selected model through `/ollama/api/chat`. Use a dedicated key, a trusted gateway and a locally hosted model. Check upstream model routing and retention yourself. Redirects are refused. Plain HTTP lab mode is available only in Incident Desk. The controller sends categorical evidence automatically for unfamiliar pending plans, even during simulation. Its eight-second model timeout can expire on a cold model. The proposal remains available for a human decision if advice fails.

## Acceptance and rollback

1. Save the database, configuration and n8n state. Establish healthy exporter samples, representative requests and a working path to restore the test guest independently.
2. In simulation check the proposed target, action and issue, then reject the first proposal. Confirm the history and that no service changed.
3. In a disposable lab with one mapped guest, arrange a controlled graceful shutdown. Observe the exporter failure, independent service failure and actual firing rule. Check the guest identity again before approving once. A guest already running must receive no start command.
4. Inspect history using the decision ID. Verify there is one start, a repeated decision is unavailable, and only a verified plan produced a memory entry. Check the actual service separately. Treat a timeout or an uncertain result as requiring reconciliation.
5. Confirm the guest, HTTP service and monitoring return to baseline. Disable live mode, recreate the controller and revoke temporary access. If reverting a deployment, restore a matching set of volumes, workflows, configuration and controller version. Reconcile any in-flight operation before resuming.
