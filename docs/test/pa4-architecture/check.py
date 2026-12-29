#!/usr/bin/env python3
"""Verify BOOYAH-36 & BOOYAH-37 architecture reports, Mermaid diagrams, PDFs, links, and SHA-256 hashes."""

from hashlib import sha256
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[3]
BASELINE_SHA = "2f0f6883a179c2d8b056a7f63f61eae80e11a8d3"

BOOYAH36_MD = ROOT / "docs/analysis-and-design/pa4/Containers-and-Deployment.md"
BOOYAH36_PDF = ROOT / "docs/analysis-and-design/pa4/Containers-and-Deployment.pdf"
BOOYAH37_MD = ROOT / "docs/analysis-and-design/pa4/Frontend-Backend-Components.md"
BOOYAH37_PDF = ROOT / "docs/analysis-and-design/pa4/Frontend-Backend-Components.pdf"

ASSETS = (
    ROOT / "docs/analysis-and-design/pa4/assets/c4-container.png",
    ROOT / "docs/analysis-and-design/pa4/assets/deployment.png",
    ROOT / "docs/analysis-and-design/pa4/assets/c4-component-frontend.png",
    ROOT / "docs/analysis-and-design/pa4/assets/c4-component-backend.png",
)
README = ROOT / "docs/test/pa4-architecture/README.md"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit(f"FAIL: {message}")


def norm(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<br\s*/?>", " ", text)).strip()


def check_links(doc_path: Path, text: str) -> None:
    no_code = re.sub(r"`[^`]+`", "", text)
    for target in re.findall(r"\[[^\]]*\]\(([^)]+)\)", no_code):
        if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", target) or target.startswith("#"):
            continue
        rel = unquote(target.split("#", 1)[0])
        require((doc_path.parent / rel).exists(), f"{doc_path.relative_to(ROOT)}: broken link {target}")


def check_attributions(doc_path: Path, text: str, reviewer: str) -> None:
    expected = (
        rf"\nPerformed by: Trần Lê Hải \(thepenguinguy123\) / Antigravity \(AI-assisted\)\. "
        rf"Reviewed by: Pending \({re.escape(reviewer)}\)\. "
        rf"Edited by: Antigravity \(AI-assisted\)\."
    )
    for heading in re.findall(r"^#{1,6} .+$", text, re.MULTILINE):
        require(
            re.search(re.escape(heading) + expected, text) is not None,
            f"{doc_path.relative_to(ROOT)}: missing immediate attribution after '{heading}'",
        )


for path in (BOOYAH36_MD, BOOYAH36_PDF, BOOYAH37_MD, BOOYAH37_PDF, *ASSETS, README):
    require(path.is_file(), f"missing file: {path.relative_to(ROOT)}")

b36 = BOOYAH36_MD.read_text(encoding="utf-8")
b37 = BOOYAH37_MD.read_text(encoding="utf-8")
readme_text = README.read_text(encoding="utf-8")

check_attributions(BOOYAH36_MD, b36, "Lý Huỳnh Minh Đăng")
check_attributions(BOOYAH37_MD, b37, "Phạm Công Khánh")

b36_blocks = re.findall(r"^```mermaid\s*\n(.*?)^```\s*$", b36, re.MULTILINE | re.DOTALL)
b37_blocks = re.findall(r"^```mermaid\s*\n(.*?)^```\s*$", b37, re.MULTILINE | re.DOTALL)
require(len(b36_blocks) == 2, f"expected 2 Mermaid blocks in {BOOYAH36_MD.name}, got {len(b36_blocks)}")
require(len(b37_blocks) == 2, f"expected 2 Mermaid blocks in {BOOYAH37_MD.name}, got {len(b37_blocks)}")

l2_diag, deploy_diag = b36_blocks
fe_diag, be_diag = b37_blocks
l2_norm = norm(l2_diag)
deploy_norm = norm(deploy_diag)
fe_norm = norm(fe_diag)
be_norm = norm(be_diag)

for container in ("Web Application", "Application Server", "Relational Database"):
    require(container in l2_norm, f"L2 diagram missing container: {container}")
    require(container in deploy_norm, f"Deployment diagram missing container: {container}")
    require(container in be_norm, f"Backend L3 diagram missing container: {container}")

for container in ("Web Application", "Application Server"):
    require(container in fe_norm, f"Frontend L3 diagram missing container: {container}")

require(fe_norm.count("Application Server [Container:") == 1, "Frontend L3 must show one external Application Server box")
require("subgraph app[" in be_diag and "SSR Route Entry & Data-Loading Pages" in be_norm, "Backend L3 must place SSR Route Entry & Data-Loading Pages inside Application Server")

for node_sg, node_label, hosted_id in (
    ("subgraph node_client", "Client Device", "c_web["),
    ("subgraph node_app", "Application Server Node", "c_app["),
    ("subgraph node_db", "Database Server Node", "c_db["),
):
    require(node_sg in deploy_diag and hosted_id in deploy_diag, f"Deployment diagram missing nested node {node_sg} / {hosted_id}")
    require(node_label in deploy_norm, f"Deployment diagram missing logical node: {node_label}")

require("cpus: 1" not in deploy_diag and "cpus:" not in deploy_diag, "Deployment diagram must not label node hardware with cpus: 1")
require("Build-only `experimental.cpus: 1`" in b36 or "Build-only" in b36, "BOOYAH-36 must clarify experimental.cpus: 1 as build-only")
require("During application runtime" in b36, "BOOYAH-36 must scope exclusive Application Server DB access to application runtime")
require("applies only to Docker Compose" in b36, "BOOYAH-36 must clarify 54339 -> 5432 applies only to Docker Compose")

for actor in ("Admin", "Hub Dispatcher", "Delivery Rider"):
    require(actor in l2_norm, f"L2 diagram missing actor: {actor}")
    require(actor in fe_norm, f"Frontend L3 diagram missing actor: {actor}")

fe_components = (
    "App Shell & Auth Client",
    "Order Intake Workspace (F02)",
    "Shift Planning Workspace (F03)",
    "Route Preview Map (F03)",
    "Delivery Monitoring & Resolution UI (F04)",
    "Rider Assigned Shift Reader (F03)",
    "Rider Delivery Execution & Next-Stop UI (F04/F05)",
)
for comp in fe_components:
    require(comp in fe_norm and comp in b37, f"Frontend L3 missing component: {comp}")

be_components = (
    "SSR Route Entry & Data-Loading Pages",
    "Health Endpoint",
    "Authentication & Authorization",
    "Order Intake Component (F02)",
    "Shift Planning Component (F03)",
    "Rider Execution Component (F04)",
    "Next-Stop Recommendation Engine (F05)",
    "Delivery Outcome, Proof & Resolution (F04)",
    "Data Access Layer (Prisma Client)",
)
for comp in be_components:
    require(comp in be_norm and comp in b37, f"Backend L3 missing component: {comp}")

require("without owning business transaction or locking policies" in b37, "DAL must disclaim owning business transaction/locking policies")
require("Internal Calls & DB Reads/Writes/Locks" in b37, "Backend table must use DB Reads/Writes/Locks column")
require("**locks (`FOR UPDATE`)**" in b37, "Backend table must explicitly distinguish FOR UPDATE locks")
require("/api/rider/attempts/[id]" in fe_norm and "/api/rider/attempts/[id]" in be_norm, "L3 diagrams must use canonical /api/rider/attempts/[id] path")
require("/api/rider/stops/[stopId]" in be_norm, "Backend L3 diagram must use full /api/rider/stops/[stopId] path")
require(re.search(r"(?<!/api/rider)/attempts/\[id\]", fe_norm + "\n" + be_norm) is None, "L3 diagrams must not use unprefixed /attempts/[id]")
f03_row_match = re.search(r"\| \*\*Shift Planning Component \(F03\)\*\* \|([^\n]+)\|", b37)
require(f03_row_match is not None and "/api/rider/stops/[stopId]" in f03_row_match.group(1), "Shift Planning Component (F03) must own /api/rider/stops/[stopId]")
require("/api/shifts/[id]/replace-rider" in b37 and "/api/shifts/[id]/stops/[stopId]/transfer" in b37 and "/api/shifts/[id]/stops/[stopId]/remove" in b37, "Tables must list full /api/shifts/** route paths without abbreviations")
require("### BOOYAH-37 AC2" not in b37, "Frontend-Backend-Components.md must not include a standalone BOOYAH-37 AC2 walkthrough section")

for guard_file in ("require-f02-dispatcher.ts", "require-role.ts", "require-hub-role.ts"):
    require(guard_file in b37, f"missing grouped auth guard reference: {guard_file}")
    require((ROOT / "src/lib/auth" / guard_file).is_file(), f"missing auth file on disk: {guard_file}")

ac2_hops = (
    ("attempt-controls.tsx", ROOT / "src/app/rider/attempt-controls.tsx"),
    ("/api/rider/attempts/[id]", ROOT / "src/app/api/rider/attempts/[id]/route.ts"),
    ("requireHubRole", ROOT / "src/lib/auth/require-hub-role.ts"),
    ("events.ts", ROOT / "src/lib/delivery/events.ts"),
    ("photo.ts", ROOT / "src/lib/delivery/photo.ts"),
    ("db.ts", ROOT / "src/lib/db.ts"),
)
require("## BOOYAH-37 AC2" in readme_text, "verification README missing BOOYAH-37 AC2 walkthrough section")
for token, file_path in ac2_hops:
    require(token in readme_text, f"verification README missing BOOYAH-37 AC2 walkthrough token: {token}")
    require(file_path.is_file(), f"missing AC2 source file on disk: {file_path.relative_to(ROOT)}")

for table_name in ("DeliveryAttempt", "DeliveryProof", "Order"):
    require(table_name in readme_text, f"verification README missing AC2 DB table reference: {table_name}")

check_links(BOOYAH36_MD, b36)
check_links(BOOYAH37_MD, b37)
check_links(README, readme_text)

recorded_hashes = dict(re.findall(r"\| `([^`]+)` \| ([0-9a-f]{64}) \|", readme_text))
for path in (BOOYAH36_MD, BOOYAH36_PDF, BOOYAH37_MD, BOOYAH37_PDF, *ASSETS):
    rel = path.relative_to(ROOT).as_posix()
    actual = sha256(path.read_bytes()).hexdigest()
    require(recorded_hashes.get(rel) == actual, f"recorded SHA-256 mismatch for {rel}")

pdf36_text = " ".join(subprocess.run(["pdftotext", str(BOOYAH36_PDF), "-"], check=True, capture_output=True, text=True).stdout.split())
for phrase in (
    "C & D. Containers and Deployment Architecture",
    "C. C4 Level 2",
    "D. Deployment Architecture",
    "Web Application",
    "Application Server",
    "Relational Database",
    "Client Device",
    "Application Server Node",
    "Database Server Node",
    BASELINE_SHA,
    "Reviewed by: Pending (Lý Huỳnh Minh Đăng).",
):
    require(phrase in pdf36_text, f"BOOYAH-36 PDF missing text: {phrase}")

pdf37_text = " ".join(subprocess.run(["pdftotext", str(BOOYAH37_PDF), "-"], check=True, capture_output=True, text=True).stdout.split())
for phrase in (
    "C. Frontend and Backend Component Architecture",
    "C.1. C4 Level 3",
    "C.2. C4 Level 3",
    "Web Application",
    "Application Server",
    "SSR Route Entry & Data-Loading Pages",
    "Authentication & Authorization",
    "Rider Assigned Shift Reader (F03)",
    "Rider Delivery Execution & Next-Stop UI (F04/F05)",
    "Next-Stop Recommendation Engine (F05)",
    BASELINE_SHA,
    "Reviewed by: Pending (Phạm Công Khánh).",
):
    require(phrase in pdf37_text, f"BOOYAH-37 PDF missing text: {phrase}")

require("BOOYAH-37 AC2 — Representative Action Walkthrough" not in pdf37_text, "BOOYAH-37 PDF must not include standalone AC2 walkthrough section")

print(
    "PASS: BOOYAH-36 & BOOYAH-37 reports, 4 Mermaid diagrams, nested 1:1 node mapping, "
    "3 Frontend roles, 7 Frontend & 9 Backend components, AC2 walkthrough in README, immediate attributions, links, SHA-256 hashes, and PDF text verified."
)
