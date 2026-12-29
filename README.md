# TLab Monitor Community

[Tiếng Việt](README_VN.md) · [Guided example](docs/quick-tour.md) · [Community skill](marketplace/tlab-monitor-triage/SKILL.md) · [Operations](docs/operations.md)

**Does a quiet alert mean the service recovered?** Import a sample shift, separate an old resolution from a new failure and see why checkout can need escalation even when a paging rule stays quiet.

| Start here | Run from the project root | What you get |
| --- | --- | --- |
| Verify the example | `node tools/check-community.mjs` | Offline checks on four synthetic alerts with Node.js 22.9+ |
| Explore the browser UI | `node desk/server.mjs` | A local incident queue, evidence timeline and Markdown handoff |
| Connect services | [Local preview](#local-preview) | Six authenticated webhooks, PostgreSQL audit history and simulated decisions |

**Existing installation?** Read [Upgrade from v1.1](#upgrade-from-v11) before replacing workflows or starting Compose. Approval URLs and credentials have changed.

TLab Monitor receives Prometheus alerts through n8n and records incident decisions in PostgreSQL. A private controller can restart a named Docker container or start a stopped Proxmox guest. **The preview starts in simulation with no managed targets.** The separate triage skill only interprets text you supply.

## Incident Desk

Run `node desk/server.mjs` with Node.js 22.9+ and open [the local desk](http://127.0.0.1:4788). No installation, Docker daemon or API key is needed for local triage. Choose **Shift handoff** to try a prioritized queue, compare checkpoints and export the shift. Check paired SLO burn rates locally. English is the default, with Vietnamese available from **VI**. Smaller Ollama models can select a diagnostic comparison in optional guided mode. [Desk setup and optional AI](desk/README.md) · [Evidence and validation](docs/triage.md).

## Local preview

Use a private directory on a trusted machine with Node.js 22+ and Docker Compose v2+. Keep the editor and webhooks local. Use an authenticated tunnel if necessary. For an existing installation, follow the migration section first.

1. Run `node setup.mjs`. It creates missing files only. Protect `.env`, `targets.json` and `secrets/` including backups. Restrict access to your user on Windows. On Linux the secrets directory must be private (0700), with individual files readable by their container users.
2. For the smoke test only, put `{"preview":{"type":"docker","name":"preview","alerts":["ContainerDown"],"auto":false}}` in `targets.json`. Keep `TLAB_LIVE=false` and integrations empty.
3. Run `docker compose config --quiet` and `docker compose up -d --build`. The database initializes on a new volume. Open [n8n](http://127.0.0.1:5678) and create the owner account.
4. Create three **Header Auth** credentials in n8n. For each of `ingest`, `approve` and `read`, set the header name to `Authorization` and the value to `Bearer ` followed by the contents of the matching file under `secrets/`. Keep `db_app` out of n8n.
5. Import the four [workflows](n8n-workflows). Assign the indicated credential to **both nodes of each pair**. Check the webhook authentication before publishing. Only trusted operators should have editor access. Keep execution data saving disabled.
6. Run `node smoke.mjs` against this fresh preview. It creates sample audit and metric records, checks all six paths and verifies replay rejection. Wait ten minutes before repeating. Remove the preview mapping and recreate the controller after testing.

## Webhooks

Use JSON for POST. An operator should review the target, issue, action and mode against local configuration before submitting a decision. Anyone holding the approval key can approve pending operations.

| OC | HTTP | /webhook/ | Key | JSON or query |
| --- | --- | --- | --- | --- |
| 1 | POST | tlab-propose | ingest | `{"target":"preview","issue":"ContainerDown"}` |
| 2 | POST | tlab-decision | approve | `{"id":"<uuid>","decision":"approve"}` / `reject` |
| 3 | POST | prometheus-alerts | ingest | `{"alerts":[{"status":"firing","labels":{"alertname":"HttpServiceDown","container":"metabase"}}]}` |
| 4 | POST | tlab-save-metrics | ingest | `{"metrics":{"preview":{"cpu":10,"memory":25}}}` |
| 4 | GET | tlab-get-history | read | 24 h · 50 |
| 4 | GET | tlab-get-memory | read | `?target=preview` · 10 |

A pending ID expires after ten minutes and can be claimed once. Unknown mappings and resource warnings are observation only. A running action blocks new work for its target. If execution is interrupted, reconcile the actual machine state and audit record manually before retrying. A failed check may follow a completed action.

## Configure a lab

- Configure [Prometheus](prometheus/prometheus.yml) with unique `container` labels and real exporter addresses. Only the self-scrape is populated initially. Supply Node Exporter and cAdvisor as needed. For HTTP or TCP, use `docker compose --profile blackbox up -d --build` to run the optional internal exporter, or configure both replacement addresses for an existing exporter. Only probe services you operate. The bundled HTTP module expects 2xx and does not follow redirects. Check [targets](http://127.0.0.1:9090/targets) and [Alertmanager](http://127.0.0.1:9093).
- Use [targets.example.json](targets.example.json) as a schema. Map each resource once. Recreate the controller after edits. Live mode requires explicit `TLAB_LIVE=true`. Test in an isolated lab first. Live approvals return `running` while verification continues. Check history before taking any further action. HTTP, TCP and host checks require one unambiguous series and sustained fresh samples. A failed host scrape can indicate an exporter problem.
- Proxmox requires `PVE_ORIGIN` such as `https://pve.example:8006` without a trailing slash and `PVE_TOKEN` in `user@realm!id=secret` format. Trust your CA and scope the token to power and status operations on the intended guests.
- Docker access is opt-in on Linux. Set `DOCKER_GID` to the numeric group of the Docker socket and use `docker compose -f docker-compose.yml -f compose.docker.yml up -d --build`. **Socket access grants host-level control.** ContainerDown requires human approval and a fresh exited or unhealthy state. A healthy, starting or paused container is skipped. Combine alert classes under one alias per Docker name or Proxmox VMID.
- Per-target `auto:true` requires a separate `tlab_service_sli_ok` metric measuring real transactions. Missing evidence blocks action. See [the recovery contract](docs/triage.md#recovery-contract) before enabling. Only a verified plan can be reused after cooldown. A failure or rejection requires fresh approval. Simulation and legacy lessons never authorize live execution. Use manual approval for critical services.
- Optional `NTFY_URL` (private HTTPS topic) and `NTFY_TOKEN` send incident metadata including target and decision ID. Keep `TLAB_AI_PROVIDER=off` unless you want **automatic** advice on unfamiliar pending plans, including simulations. See [Open WebUI, OpenRouter and Proxmox setup](docs/operations.md) before enabling. Advice appears in the response only. External model calls may incur charges.

## Upgrade from v1.1

Back up PostgreSQL, n8n data and configuration. Keep the same Compose project name, DB credentials and volumes. Disable old workflows, stop the old stack and retire the old Docker proxy. Rotate previously exposed tokens. Review the pinned n8n version for compatibility before upgrading. Run `node setup.mjs`, compare your existing environment with [.env.example](.env.example) and keep live mode disabled.

For an **existing initialized database only**, wait for database readiness after the first command. Run migration 002 followed by 003 once. Stop if the role already exists. Check its ownership before continuing.

```sh
docker compose up -d tlab-db
docker compose exec -T tlab-db sh -ec 'for file in /docker-entrypoint-initdb.d/0[23]-*.sql; do psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f "$file"; done'
docker compose up -d --build
```

Reimport and bind the workflows as above. Replace old GET approval links and clients. The preview uses explicit mappings and authenticated POST decisions. Roll back using the matched backup set with old public endpoints kept offline.

## Development

Run `cd controller`, `npm ci --ignore-scripts` and `npm test`. Tests use embedded PostgreSQL and stubbed external services. A full local smoke test requires the stack above.

## Prepare a handoff

Run `node tools/incident-brief.mjs --demo` for a reduced JSON report of a synthetic incident. [Use the offline exporter or read the alert response](docs/incident-brief.md). No paid account is required.

## Distribution

Run `python tools/package.py` with Python 3.10+ to build the community skill, standalone Desk and self-hosted preview into `dist/`.

[TLab Monitor Community License v1.0](LICENSE) permits free personal, educational and internal business use of covered versions, including private modifications. This is a source-available project. See [commercial permissions](COMMERCIAL-LICENSE.md), [branding](TRADEMARK.md) and [notices](NOTICE). Earlier grants and third-party terms are unaffected.
