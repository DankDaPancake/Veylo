# PA4 Technology and System Context Verification

## Scope and source revision

This record verifies the refreshed Section B report against `origin/dev` revision `668292ec0cdbe7243a6e4e342839cf85916136fc`, including F03 (PR #25) and F04 (PR #26). On 1 December 2026, that revision was merged into task branch `docs/booyah-35-tech-stack-context` at merge commit `81894e053de53868007147624308029eb5d0806a` from previous task head `1bc6a2142275b4926bdca1499d06248674eb76cb`. `git diff origin/dev -- src compose.yaml` produced no differences. This is a source audit and document verification, not a runtime test or final T12 QA against the eventual BOOYAH-45 integrated revision.

The existing synced specification `openspec/specs/pa4-architecture-documentation/spec.md` governs these fixes. Its evidence, attribution and export requirements already cover source refreshes; no spec amendment or historical archive rewrite was necessary. No application, dependency, schema or migration was changed. The AI-log index merge retains PA4 links for DankDaPancake, kiettheis0702, Cee-Ka and Yelgsef; existing log entries were preserved and no new entry was added, as explicitly requested for this task.

## Assignment handout review

The supplied PA4-2026 handout PDF was reviewed from the Google Drive file [1ncEG-lw87Ed5-Oo233pxlHNeiqjCuNuR](https://drive.google.com/file/d/1ncEG-lw87Ed5-Oo233pxlHNeiqjCuNuR/view) (SHA-256 `420b2c86d48bc18905d2ae4f3988fef82d56f4e764006ec5ca472d53310fa8b5`); the course folder is [linked here](https://drive.google.com/drive/folders/1iKH8a5MynEa-bWu6f3-w8_Ppbo5Qf211). The PDF is an external source and is intentionally not copied into the repository. Section B (p. 1) requires architecture documentation for the entire project from PA1 through PA4, a clear technology stack, and a C4 Level 1 context diagram with written explanation. Submission guidance (p. 4) requires English Markdown, Mermaid diagrams, performer/reviewer/editor attribution immediately after each section heading, and matching Markdown and PDF submissions. Grading criteria (p. 5) assess a correct C4 Level 1 context and its explanation. The report now explicitly covers F01–F08 at the recorded source revision, states the status distinction, uses Mermaid, and puts attribution immediately after all five headings. It addresses Section B; container/component and deployment diagrams belong to separate Sections C and D.

Handout source: https://drive.google.com/file/d/1ncEG-lw87Ed5-Oo233pxlHNeiqjCuNuR/view. The supplied local copy was `/tmp/veylo-PA4-2026.pdf`; extracted text was `/tmp/veylo-PA4-2026.txt`. Review was performed by AI for this correction; Nguyễn Thành Trung (Yelgsef) subsequently confirmed review and approval of the earlier document in chat on 30 November 2026.


The current refresh was also checked against the same supplied handout. The earlier owner confirmation is historical; independent approval of this refreshed report remains pending.

## Source audit

| Claim | Evidence in the inspected checkout |
| --- | --- |
| Configured versions, including Leaflet 1.9.4 and Sharp 0.35.5 | `src/package.json`, `src/package-lock.json` |
| F02–F04 frontends | `src/app/orders/workspace.tsx`, `src/app/shifts/page.tsx`, `src/app/rider/page.tsx`, `src/app/dispatch/page.tsx` |
| Same-application HTTP APIs | `src/app/api/auth/[...all]/route.ts`, `src/app/api/orders/**/route.ts`, `src/app/api/shifts/**/route.ts`, `src/app/api/rider/**/route.ts`, `src/app/api/dispatch/**/route.ts` |
| Sign-in and exact hub/role guards | `src/lib/auth/server.ts`, `src/lib/auth/require-f02-dispatcher.ts`, `src/lib/auth/require-role.ts`, `src/lib/auth/require-hub-role.ts` |
| F03 planning, publication, rider assignment, ordered stops and reassignment | `src/lib/shifts/service.ts`, `src/app/shifts/workspace.tsx` |
| F04 rider shift visibility, start receipts, attempt events and Dispatcher resolution | `src/lib/rider/service.ts`, `src/lib/delivery/events.ts`, `src/lib/delivery/dispatch.ts` |
| Database/ORM and current models | `src/prisma/schema.prisma`, `src/lib/db.ts`; migrations `20261120000100_f02_shared`, `20261130000100_rider_start`, `20261130000200_delivery_resolution`, `20261130000300_f03_shift_planning` |
| JPEG/PNG decoding validation and PostgreSQL POD bytes; no external object store | `src/lib/delivery/photo.ts`, `src/lib/delivery/events.ts`, `src/prisma/schema.prisma` (`DeliveryProof.bytes`), `src/app/api/dispatch/proof/[id]/route.ts` |
| Existing published guidance can be read; full F06 workflow remains planned | `src/app/rider/shifts/[shiftId]/stops/[stopId]/page.tsx`, `src/prisma/schema.prisma` (`PublishedGuide`) |
| Actual OSM tile host and implemented Leaflet requests | `src/app/shifts/route-map.tsx`: `https://tile.openstreetmap.org/{z}/{x}/{y}.png` |
| Local PostgreSQL declaration, not deployment evidence | `compose.yaml` (`postgres:18.7`) |
| Whole-product roles, planned F05–F08, AI and navigation boundaries | `docs/requirements/VisionDocument.md` §§3.2, 4.2, 5.1, 5.3; `constitution.md` §§1, 3 |
| Existing Markdown-to-PDF export contract | `docs/tools/export-pdf.py` |

Paths containing `**` denote route families, not literal filenames. F04 monitoring and existing published-guide reads do not establish complete F08 reporting or F06 contribution/review/publication. An order remains distinct from an individual attempt. Raw notes, draft guidance and published guidance are not conflated. OSM availability was not tested live; AI provider and navigation destination remain unselected.

## Export and checks

Run from the repository root. The Mermaid CLI invocation pins version `11.4.2` and resolves through `npx`, without an author-specific npm cache path. Node.js was `v24.22.2`. A temporary Puppeteer config supplies `--no-sandbox` for this host; it is not an application setting. The following extraction and render commands were run successfully (the final render uses scale 2 for readable PDF labels):

```bash
python3 - <<'PYCODE'
from pathlib import Path
import json
import re
source = Path('docs/analysis-and-design/pa4/Technology-System-Context.md').read_text()
Path('/tmp/veylo-pa4-system-context.mmd').write_text(
    re.search(r'```mermaid\n(.*?)\n```', source, re.S).group(1) + '\n'
)
Path('/tmp/veylo-pa4-puppeteer.json').write_text(json.dumps({'args': ['--no-sandbox']}))
PYCODE
npx -y @mermaid-js/mermaid-cli@11.4.2 -i /tmp/veylo-pa4-system-context.mmd -o docs/analysis-and-design/pa4/assets/system-context.png -p /tmp/veylo-pa4-puppeteer.json -b white -s 2
/tmp/veylo-pa4-docs-venv/bin/python docs/tools/export-pdf.py docs/analysis-and-design/pa4/Technology-System-Context.md
pdfinfo docs/analysis-and-design/pa4/Technology-System-Context.pdf
pdftoppm -png -scale-to 1400 docs/analysis-and-design/pa4/Technology-System-Context.pdf /tmp/veylo-pa4-review
python3 docs/test/pa4-system-context/check.py
src/node_modules/.bin/openspec validate pa4-architecture-documentation --strict
git diff --check
git diff --cached --check
```

The existing isolated Python environment was reused: Python `3.13.11`, WeasyPrint `68.0`, markdown-it-py `4.0.0`. On a machine without it, provision an isolated environment with those packages and the `linkify-it-py` parser dependency, plus WeasyPrint system libraries; substitute that environment's Python in the export command. `pdfinfo`, `pdftoppm` and `pdftotext` require Poppler. No application dependency or lockfile changed.

`pdfinfo` reports four A4 pages. All four final pages were rendered and visually inspected with the image tool: page 1 contains the title, attribution, source/scope and frontend/backend rows; page 2 contains the remaining inventory and order/attempt/guide distinction; page 3 contains the context diagram, feature coverage and legend; page 4 contains Sources and verification with its attribution and full paragraph. The explicit page break keeps that final heading with its text. Diagram labels, table cells and attribution are readable and not clipped.

The stdlib document checker verifies the six inventory areas, three actors, single boundary, immediate member/AI attribution and pending independent review, F01–F08 coverage, implemented F03/F04 actor interactions and solid OSM dependency, local report links, output existence, fresh SHA-256 values and required PDF text. Result: `PASS: six inventory areas, three actors, one Veylo boundary, attributed headings, F01-F08 coverage, implemented F03/F04 and OSM, local links, outputs, recorded hashes and PDF text`. Targeted OpenSpec strict validation passed. Both staged and unstaged Git whitespace checks passed. Direct UTF-8/conflict-marker/trailing-whitespace inspection of changed text and local links in the documentation/AI-log indexes passed. These are local document checks; application tests and database checks were not run for this docs-only correction. No result for unrelated global OpenSpec warnings is claimed.

### Output hashes

| File | SHA-256 |
| --- | --- |
| `docs/analysis-and-design/pa4/Technology-System-Context.md` | 8590622ebb4063b7d5d9a0be1cc958f746c4b04cdce4ccd7cd4670dfed05b1eb |
| `docs/analysis-and-design/pa4/assets/system-context.png` | 2382e67fc7c3d88e932ceb4b2c25754a19a0ac6105c2010d63b4b8103ea65438 |
| `docs/analysis-and-design/pa4/Technology-System-Context.pdf` | 97464c1261baf528d447b2911d8484eee1a47c785e4459ad7804e9d93031b781 |

## Historical user-confirmed document review — 30 November 2026

The following records the earlier report and its checks, not approval of the 1 December refresh:


Nguyễn Thành Trung (Yelgsef) stated in chat that he had reviewed and agreed to the document. The attribution and status now record that confirmation; independent review by Hải and final verification against the BOOYAH-45 integrated SHA are not asserted. After this metadata update, the PDF was regenerated and all four pages were visually inspected with no clipping. The document checker was adjusted to accept a populated reviewer instead of requiring Pending.

## Current review status — 1 December 2026

PR #27 has changes requested by Cee-Ka on behalf of Trần Lê Hải. This correction addresses those requests locally; it does not assert their acceptance or resolve remote discussions. Every report heading credits Nguyễn Thành Trung / Codex (AI-assisted), separates the earlier owner's confirmation from independent peer review, and marks independent re-review approval pending. Final T12 integrated QA, Jira acceptance and submission approval remain pending.

## Documentation relocation verification — 17 December 2026
Performed by: AI-assisted file relocation and export verification for Phạm Công Khánh. Reviewed by: Pending for the layout change. Edited by: AI-assisted editing.

The historical execution records above retain their original results. The following hashes identify the relocated files and regenerated PDFs after relative-link maintenance; they do not claim a new application test or human review. The checker uses this latest hash table for the current layout.

| File | SHA-256 |
| --- | --- |
| `docs/analysis-and-design/pa4/Technology-System-Context.md` | c039ca67bfa6073f67af3b884e0c37b42bf26b705536e3d18cd8aa898d18659f |
| `docs/analysis-and-design/pa4/Technology-System-Context.pdf` | 3000a67159672d806850c64e61e2e1146dfdd438cdd69a5e3543efb1921f3a99 |
| `docs/analysis-and-design/pa4/assets/system-context.png` | 2382e67fc7c3d88e932ceb4b2c25754a19a0ac6105c2010d63b4b8103ea65438 |
