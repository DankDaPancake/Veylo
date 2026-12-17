#!/usr/bin/env python3
"""Check BOOYAH-34 document links and minimum revision facts (stdlib only)."""

from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[3]
FILES = [
    "docs/README.md",
    "docs/ai-log/README.md",
    "docs/ai-log/PA4/Yelgsef.md",
    "docs/requirements/VisionDocument.md",
    "docs/analysis-and-design/use-cases/UseCaseModel.md",
    "docs/analysis-and-design/use-cases/UC-F02-Orders.md",
    "docs/analysis-and-design/use-cases/UC-F03-F05-Shifts.md",
    "docs/analysis-and-design/use-cases/UC-F04-F08-Delivery-Reporting.md",
    "docs/management/pa4/Changes.md",
    "docs/test/booyah-34/README.md",
]
REQUIRED = {
    "docs/analysis-and-design/use-cases/UseCaseModel.md": (
        "`NEW`, `CANCELLED`, `DELIVERED`, `CLOSED`",
        "`STARTED`, `ARRIVED`, `SUCCESSFUL`, `FAILED`, `ABORTED`",
        "full F06 guide search and edit/publication",
    ),
    "docs/analysis-and-design/use-cases/UC-F02-Orders.md": (
        "including an `ABORTED` attempt",
        "matching version",
        "remaining capacity",
        "`DELIVERED`, or `CLOSED`",
    ),
    "docs/analysis-and-design/use-cases/UC-F03-F05-Shifts.md": (
        "dispatcher-only until publication",
        "completed shifts are read-only",
        "The implementation does not substitute hub coordinates",
    ),
    "docs/analysis-and-design/use-cases/UC-F04-F08-Delivery-Reporting.md": (
        "5,000,000 bytes",
        "without waiting for the rider's other assigned stops",
        "latest `FAILED` attempt",
        "no attempt on the Order is active",
        "Re-dispatch additionally requires fewer than three failed attempts",
        "matching saved decision is returned without duplication",
        "UC19 is not implemented",
    ),
    "docs/requirements/VisionDocument.md": (
        "Dispatcher monitoring and eligible failed-Order resolution run separately.",
        "Resolution does not wait for the Rider to finish other assigned stops.",
        "fewer than three `FAILED` attempts",
        "eligible destination shift in the same hub",
        "conflicting decision returns `409`",
        "Before arrival, failure is allowed only for an incorrect or unlocatable address or unsafe access.",
        "Full guide search and direct repository access in UC15 remain planned.",
        "F08 reporting is planned/design-only",
    ),
    "docs/management/pa4/Changes.md": (
        "## 1. Use-Case Model",
        "## 2. F02 Order Intake",
        "## 3. F03/F05 Shift Planning and Recommendation",
        "## 4. F04/F08 Delivery and Reporting",
        "## 5. Vision Document",
        "requester-reported group decision",
    ),
    "docs/ai-log/PA4/Yelgsef.md": ("BOOYAH-34 PA4 Section A documentation",),
    "docs/ai-log/README.md": ("[PA4 — Yelgsef](PA4/Yelgsef.md)",),
}

errors = []
contents = {}
for relative in FILES:
    path = ROOT / relative
    try:
        raw = path.read_bytes()
        content = raw.decode("utf-8")
    except (OSError, UnicodeError) as error:
        errors.append(f"{relative}: {error}")
        continue
    if raw.startswith(b"\xef\xbb\xbf") or not raw.endswith(b"\n") or b"\r" in raw:
        errors.append(f"{relative}: expected UTF-8 without BOM, LF endings, and final newline")
    if relative.startswith("docs/analysis-and-design/use-cases/") or relative == "docs/management/pa4/Changes.md":
        if "Revision in progress" in content or "has not been reviewed by Trần Lê Hải" in content:
            errors.append(f"{relative}: stale PA4 documentation status")
    folded = content.casefold()
    contents[relative] = content
    for required in REQUIRED.get(relative, ()):
        if required.casefold() not in folded:
            errors.append(f"{relative}: missing required statement {required!r}")
    for match in re.finditer(r"!?\[[^\]]*\]\(([^)]+)\)", content):
        target = match.group(1).strip().split()[0].strip("<>")
        parsed = urlsplit(target)
        if parsed.scheme or parsed.netloc or not parsed.path:
            continue
        # ponytail: check file targets only; upgrade to a Markdown parser if link syntax grows complex.
        local = (path.parent / unquote(parsed.path)).resolve()
        if not local.is_file():
            errors.append(f"{relative}: missing local link target {parsed.path!r}")

vision = contents.get("docs/requirements/VisionDocument.md", "")
workflow = re.search(r"#### Workflow 1:.*?```mermaid\s*(.*?)```", vision, re.S)
if not workflow:
    errors.append("Vision Workflow 1: missing Mermaid block")
else:
    graph = workflow.group(1)
    required_edges = ("S7 --> S10", "S8 --> S10", "S8 -.-> D6")
    for edge in required_edges:
        if edge not in graph:
            errors.append(f"Vision Workflow 1: missing direct branch {edge!r}")
    rider_gate_sources = {
        match.group(1)
        for line in graph.splitlines()
        if (match := re.match(r"\s*(\w+)\s+-->\s*(?:\|[^|]*\|\s*)?S10\b", line))
    }
    if rider_gate_sources != {"S7", "S8"}:
        errors.append("Vision Workflow 1: saved outcomes must lead directly to Rider progress without a Dispatcher gate")
    report_edges = [
        line.strip() for line in graph.splitlines()
        if re.search(r"-->\s*(?:\|[^|]*\|\s*)?D5\b", line)
    ]
    if len(report_edges) != 1 or not re.match(r"S10\s+-->\|No\|\s*D5\b", report_edges[0] if report_edges else ""):
        errors.append("Vision Workflow 1: only the no-eligible-stops Rider branch may lead to F08 reporting")
    if not re.search(r"D5\[[^\]]*PLANNED / DESIGN-ONLY", graph, re.I):
        errors.append("Vision Workflow 1: F08 reporting must be labeled planned/design-only")
    if any(re.match(r"\s*D[78]\s*(?:-->|-\.->)", line) for line in graph.splitlines()):
        errors.append("Vision Workflow 1: re-dispatch and closure must end at the Order")
    if "fewer than 3 FAILED attempts" not in graph or "Order remains NEW" not in graph:
        errors.append("Vision Workflow 1: re-dispatch must show its retry limit and resulting Order status")

svg_path = ROOT / "docs/requirements/diagrams/workflow-1.svg"
try:
    svg_root = ET.parse(svg_path).getroot()
    svg_nodes = {
        node.get("id"): node
        for node in svg_root.iter()
        if node.get("id")
    }
    svg_edges = [node for node in svg_nodes.values() if node.get("id", "").startswith("edge-")]
    edge_pairs = {(edge.get("data-from"), edge.get("data-to")) for edge in svg_edges}
    for pair in (
        ("node-success", "node-rider-remaining"),
        ("node-failure", "node-rider-remaining"),
        ("node-failure", "node-resolution"),
        ("node-rider-remaining", "node-f08-planned"),
        ("node-resolution", "node-order-redispatch"),
        ("node-resolution", "node-order-close"),
    ):
        if pair not in edge_pairs:
            errors.append(f"Workflow SVG: missing graph branch {pair[0]} -> {pair[1]}")
    report_sources = [source for source, target in edge_pairs if target == "node-f08-planned"]
    if report_sources != ["node-rider-remaining"]:
        errors.append("Workflow SVG: only the no-eligible-stops Rider branch may lead to F08 reporting")
    rider_sources = {source for source, target in edge_pairs if target == "node-rider-remaining"}
    if rider_sources != {"node-success", "node-failure"}:
        errors.append("Workflow SVG: Dispatcher monitoring must not gate Rider progress")
    resolution_targets = {target for source, target in edge_pairs if source == "node-resolution"}
    if resolution_targets != {"node-order-redispatch", "node-order-close"}:
        errors.append("Workflow SVG: failed-Order resolution must end in re-dispatch or terminal closure")
    outgoing = [edge.get("data-from") for edge in svg_edges]
    if any(node in outgoing for node in ("node-order-redispatch", "node-order-close")):
        errors.append("Workflow SVG: re-dispatch and closure must end at the Order")
    redispatch = " ".join(svg_nodes.get("node-order-redispatch", ET.Element("g")).itertext())
    required_redispatch = (
        "other eligible same-hub",
        "draft/published",
        "fewer than 3 failed attempts",
        "same order assigned atomically",
        "remains new",
        "all attempts retained",
        "no forced publication",
    )
    redispatch_text = redispatch.casefold()
    if any(statement not in redispatch_text for statement in required_redispatch):
        errors.append("Workflow SVG: re-dispatch must end at eligible same-hub reassignment below the retry limit, leaving the Order NEW without forced publication")
    if "terminal outcome for this order" in redispatch_text:
        errors.append("Workflow SVG: re-dispatch must not label the Order terminal")
    success = " ".join(svg_nodes.get("node-success", ET.Element("g")).itertext())
    if "Arrival recorded" not in success or "Valid, readable JPEG/PNG POD" not in success:
        errors.append("Workflow SVG: saved success must require arrival and valid readable JPEG/PNG proof")
    failure = " ".join(svg_nodes.get("node-failure", ET.Element("g")).itertext())
    if "Before arrival: incorrect or unlocatable" not in failure or "unsafe access only" not in failure:
        errors.append("Workflow SVG: pre-arrival failure must be limited to address or safety reasons")
    resolution = " ".join(svg_nodes.get("node-resolution", ET.Element("g")).itertext())
    if (
        "Order NEW" not in resolution
        or "latest assigned attempt FAILED" not in resolution
        or "same hub" not in resolution
        or "stop still assigned" not in resolution
        or "no saved decision" not in resolution
        or "no active attempt" not in resolution
    ):
        errors.append("Workflow SVG: Dispatcher resolution eligibility must retain Order and attempt guards")
    reports = " ".join(svg_nodes.get("node-f08-planned", ET.Element("g")).itertext())
    if "PLANNED / DESIGN-ONLY" not in reports:
        errors.append("Workflow SVG: F08 reports must be labeled planned/design-only")
except (OSError, ET.ParseError) as error:
    errors.append(f"Workflow SVG: {error}")

if errors:
    print("BOOYAH-34 document check failed:")
    print("\n".join(f"- {error}" for error in errors))
    sys.exit(1)

print(f"BOOYAH-34 document check passed ({len(FILES)} files, links, required statements, and Workflow 1 graph branches).")
