"""Build only the standalone desk and the marketplace skill. Python 3.10+."""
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
refs = ["references/monitoring.md", "references/runtime.md"]
if not manifest.startswith("---\nname: tlab-monitor-triage\ndescription: "):
    raise ValueError("Unexpected skill frontmatter")
if any(f"({ref})" not in manifest for ref in refs):
    raise ValueError("Missing skill reference")

pack("TLab-Monitor-Agensi-RC1.zip", SKILL,
     {name: name for name in ["SKILL.md", *refs]})
desk = ["desk/index.html", "desk/desk.css", "desk/app.mjs", "desk/tdev.png",
        "desk/server.mjs", "controller/evidence.mjs", "controller/advisory.mjs"]
pack("TLab-Incident-Desk-RC1.zip", ROOT,
     {"desk/README.md": "README.md", **{name: name for name in desk}})
