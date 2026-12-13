# 🦖 TLab Monitor (Homelab Auto-Healing System)

**TLab Monitor** is an advanced, AI-driven infrastructure monitoring and auto-healing system tailored for self-hosted environments and homelabs, built entirely on top of **n8n**.

*Read this in other languages: [English](README.md), [Tiếng Việt](README_VN.md).*

---

## 🚀 Core Features / Các Tính Năng Cốt Lõi
* **Zero-Token RAG Bypass:** Automatically retrieves successful remediation lessons from the past to fix recurring issues (0ms delay, zero AI API costs).
* **Dynamic Multi-Executor:** Eliminates hardcoded IPs. Automatically injects `asset_type` metadata and securely routes commands via Proxmox API (QEMU/LXC) or Docker Engine API.
* **Smart Guardrails (Circuit Breaker):** Prevents catastrophic crash loops. Automatically locks the execution pipeline and escalates if a target fails >1 time within a 10-minute window.
* **Human-in-the-Loop:** Integrates Ntfy Push Notifications with interactive Action Buttons, allowing engineers to manually approve or reject high-risk recovery tasks right from their phones.

## 🏗️ System Architecture / Kiến Trúc Hệ Thống
* **Automation Engine:** n8n
* **Database & AI Memory:** PostgreSQL (Audit Trail & RAG Memory)
* **Observability Stack:** Prometheus, Alertmanager, cAdvisor
* **AI Model Gateway:** OpenRouter API (e.g., `ling-3.0-flash`)
* **Compute Targets:** Docker Engine, Proxmox VE (QEMU/LXC)

---

## Quick start

[Hướng dẫn bằng tiếng Việt](README_VN.md#cai-dat)

### 1. Configure the environment

With Git and Docker Compose installed, run the following commands on your server.

```bash
git clone https://github.com/tdev8x/tlab-monitor.git
cd tlab-monitor
cp .env.example .env
```

Edit `.env` to set the database password and the credentials for your integrations. Keep this file private.

Before starting Compose, edit [prometheus/prometheus.yml](prometheus/prometheus.yml). Replace `<SERVER_IP>` and `<APP_SERVER_IP>` with addresses reachable from the Prometheus container. Remove any example targets you do not monitor.

The sample jobs expect Node Exporter on port `9100`, cAdvisor on `8080` and a Blackbox Exporter at `blackbox-exporter:9115`. Compose does not start these exporters. If you use a different Blackbox Exporter address, update `replacement` in both `blackbox` and `blackbox-tcp`.

### 2. Start the services

```bash
docker compose up -d
docker compose ps
```

On the first start with an empty PostgreSQL data volume, the database container runs [init.sql](database/init.sql) automatically.

### 3. Connect n8n and import the workflows

1. Open `http://<SERVER_IP>:5678` on your local network and create your n8n owner account.
2. In n8n, create a PostgreSQL credential named `PostgreSQL Homelab`. For the bundled database, use host `tlab-db`, port `5432`, and the values of `DB_NAME`, `DB_USER` and `DB_PASSWORD` from `.env`.
3. Import [OC-1](n8n-workflows/OC-1.json), [OC-2](n8n-workflows/OC-2.json), [OC-3](n8n-workflows/OC-3.json) and [OC-4](n8n-workflows/OC-4.json). Check each workflow's credentials and target hosts before activating it.

## 📚 Technical documentation

Open the HTML files from your local copy in a browser.

[English](docs/TLabMonitor_EN.html) · [Tiếng Việt](docs/TLabMonitor_VN.html)

## 📜 License

This project is open-sourced for the Homelab and DevOps community.
