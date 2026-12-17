#!/usr/bin/env python3
"""Check the PA4 technology and system-context report and its recorded exports."""

from hashlib import sha256
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[3]
REPORT = ROOT / "docs/analysis-and-design/pa4/Technology-System-Context.md"
IMAGE = ROOT / "docs/analysis-and-design/pa4/assets/system-context.png"
PDF = ROOT / "docs/analysis-and-design/pa4/Technology-System-Context.pdf"
README = ROOT / "docs/test/pa4-system-context/README.md"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit(f"FAIL: {message}")


report = REPORT.read_text(encoding="utf-8")
record = README.read_text(encoding="utf-8")
blocks = re.findall(r"^```mermaid\s*\n(.*?)^```\s*$", report, re.MULTILINE | re.DOTALL)
require(len(blocks) == 1, "expected exactly one embedded Mermaid diagram")
diagram = blocks[0]
require(diagram.count("[Person]") == 3, "diagram must contain exactly three human actors")
for role in ("Admin", "Hub Dispatcher", "Delivery Rider"):
    require(role in diagram, f"missing actor label: {role}")
require(diagram.count('[Software System]') == 1 and 'Veylo system boundary' in diagram,
        "expected one Veylo software system and boundary")
for area in ("Frontend", "Backend", "Database and ORM", "Authentication and authorization", "Storage", "External integrations"):
    require(f"| {area} |" in report, f"missing inventory area: {area}")
require("Planned" in diagram and "provider unspecified" in diagram,
        "planned integrations need explicit status and unspecified providers")
require("does not grant Administrator any Dispatcher permission" in report,
        "report must preserve the Administrator/Dispatcher permission distinction")
for heading in re.findall(r"^#{1,6} .+$", report, re.MULTILINE):
    require(re.search(re.escape(heading) + r"\nPerformed by: Nguyễn Thành Trung / Codex \(AI-assisted\)\. Reviewed by: Pending independent re-review approval\. Edited by: .+", report),
            f"missing immediate performer/reviewer/editor attribution after {heading}")
coverage = re.search(r"^## PA1–PA4 feature coverage\n(.*?)(?=^## |\Z)", report, re.MULTILINE | re.DOTALL)
require(coverage is not None, "missing PA1–PA4 feature coverage section")
for feature in range(1, 9):
    require(re.search(rf"\bF0{feature}\b", coverage.group(1)), f"missing F0{feature} coverage")
for feature, name in (("F03", "shift planning"), ("F04", "delivery execution")):
    require(f"{feature} {name} is implemented" in coverage.group(1),
            f"coverage must reflect implemented {feature}")
require('veylo -->|"HTTPS map tile requests: implemented"| maps' in diagram
        and "tile.openstreetmap.org" in diagram,
        "OSM must be an implemented external dependency")
for actor in ("dispatcher", "rider"):
    require(re.search(rf'{actor} -->\|"[^"\n]*F03[^"\n]*F04[^"\n]*implemented"\| veylo', diagram),
            f"missing implemented F03/F04 interactions for {actor}")
require("PA4-2026 handout" in report and "whole-project PA1–PA4" in report,
        "report must address the supplied handout's whole-project scope")

for target in re.findall(r"\[[^\]]*\]\(([^)]+)\)", report):
    if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", target) or target.startswith("#"):
        continue
    path = unquote(target.split("#", 1)[0])
    require((REPORT.parent / path).exists(), f"broken report link: {target}")

for path in (REPORT, IMAGE, PDF):
    require(path.is_file(), f"missing output: {path.relative_to(ROOT)}")

hashes = dict(re.findall(r"\| `([^`]+)` \| ([0-9a-f]{64}) \|", record))
for path in (REPORT, IMAGE, PDF):
    key = path.relative_to(ROOT).as_posix()
    actual = sha256(path.read_bytes()).hexdigest()
    require(hashes.get(key) == actual, f"recorded SHA-256 is stale for {key}")

pdf_text = " ".join(subprocess.run(["pdftotext", str(PDF), "-"], check=True, capture_output=True, text=True).stdout.split())
for phrase in ("B. Technology Stack and System Context", "Frontend", "Backend", "Database and ORM",
               "Authentication and authorization", "Storage", "External integrations", "Admin",
               "Dispatcher", "Rider", "Performed by: Nguyễn Thành Trung / Codex (AI-assisted).",
               "Reviewed by: Pending independent re-review approval.", "PA1–PA4 feature coverage",
               "F01", "F02", "F03", "F04", "F05", "F06", "F07", "F08"):
    require(phrase in pdf_text, f"PDF text is missing: {phrase}")

print("PASS: six inventory areas, three actors, one Veylo boundary, attributed headings, F01-F08 coverage, implemented F03/F04 and OSM, local links, outputs, recorded hashes and PDF text")
