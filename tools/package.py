"""Build three independent previews from explicit file lists. Python 3.10+."""
import hashlib
import sys
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "marketplace/tlab-monitor-triage"
OUTPUT = Path(sys.argv[1]) if len(sys.argv) == 2 else ROOT / "dist"
OUTPUT.mkdir(parents=True, exist_ok=True)


def pack(filename, base, files):
    entries = {}
    for source, target in files.items():
        path = base / source
        if path.resolve() != path or path.is_symlink():
            raise ValueError(f"Unexpected link at {path}")
        data = path.read_bytes()
        if path.suffix != ".png":
            data = data.decode("utf-8").replace("\r\n", "\n").encode()
        entries[target] = data
    prefix = f"{SKILL.name}/" if base == SKILL.parent else ""
    for name in ("LICENSE", "NOTICE", "COMMERCIAL-LICENSE.md", "TRADEMARK.md"):
        source = ROOT / name
        if source.resolve() != source or prefix + name in entries:
            raise ValueError(name)
        entries[prefix + name] = source.read_text(encoding="utf-8").encode()
    out = OUTPUT / filename
    with ZipFile(out, "w") as package:
        for name, data in entries.items():
            entry = ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            package.writestr(entry, data, compress_type=ZIP_DEFLATED)
    with ZipFile(out) as package:
        if package.testzip() or package.namelist() != list(entries):
            raise ValueError("Invalid archive")
        for name, data in entries.items():
            if package.read(name) != data:
                raise ValueError(name)
    print(hashlib.sha256(out.read_bytes()).hexdigest(), out.name)


manifest = (SKILL / "SKILL.md").read_text(encoding="utf-8")
refs = ["references/monitoring.md", "references/runtime.md", "references/burn.md"]
if not manifest.startswith("---\nname: tlab-monitor-triage\ndescription: "):
    raise ValueError("Unexpected skill frontmatter")
if any(f"({ref})" not in manifest for ref in refs):
    raise ValueError("Missing skill reference")

skill_files = [f"{SKILL.name}/{name}" for name in ["SKILL.md", *refs]]
pack("TLab-Monitor-Community-Triage-RC7.zip", SKILL.parent,
     {**{path: path for path in skill_files}, "BUYER.md": f"{SKILL.name}/README.md"})
desk = ["desk/index.html", "desk/desk.css", "desk/app.mjs", "desk/tdev.png",
        "desk/server.mjs", "controller/evidence.mjs", "controller/advisory.mjs", "controller/guided.mjs"]
pack("TLab-Incident-Desk-RC6.zip", ROOT,
     {"desk/README.md": "README.md", **{name: name for name in desk}})

# Never glob a checkout. Operators keep live credentials and deployment data here.
stack = [
    ".env.example", ".gitignore", "README.md", "README_VN.md", "docker-compose.yml",
    "compose.docker.yml", "setup.mjs", "smoke.mjs", "targets.example.json",
    "controller/.dockerignore", "controller/Dockerfile", "controller/package.json",
    "controller/package-lock.json", "controller/adapters.mjs", "controller/engine.mjs",
    "controller/http.mjs", "controller/recovery.mjs", "controller/server.mjs",
    "database/init.sql", "database/002_approval.sql", "database/003_controller.sql",
    "prometheus/alertmanager.yml", "prometheus/blackbox.yml", "prometheus/host_alerts.yml",
    "prometheus/prometheus.yml", "prometheus/test/triage.test.yml", "desk/README.md", *desk,
    "docs/operations.md", "docs/triage.md", "docs/quick-tour.md", "marketplace/BUYER.md",
    "examples/shift.json", "tools/check-community.mjs", "controller/brief.mjs",
    "examples/brief.json", "tools/incident-brief.mjs", "docs/incident-brief.md",
    "tools/monitor-check.mjs", "tools/prepare-lab.cjs", "tools/package.py",
    *[f"controller/test/{name}.test.mjs" for name in ("advisory", "brief", "desk", "engine", "interfaces", "startup")],
    *[f"n8n-workflows/OC-{i}.json" for i in range(1, 5)],
    *[f"marketplace/tlab-monitor-triage/{name}" for name in ("SKILL.md", *refs)],
]
pack("TLab-Monitor-Self-Hosted-RC8.zip", ROOT, {name: name for name in stack})
