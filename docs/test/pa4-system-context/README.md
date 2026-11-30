# PA4 Technology and System Context Verification

## Scope and source revision

This record verifies the section B draft against repository source revision `1962674618e2a3fa300de96a02e8db27cb1130d9` (`docs/booyah-35-tech-stack-context`). The report describes the source at that revision; it does not attest to later integration work. The supplied PA4 assignment handout was reviewed; the sections and criteria checked are recorded below.

The planning design was factually consistent with the inspected checkout. The report narrows “authentication implemented” to email/password sign-in support and F02 Dispatcher enforcement; it does not imply that all three roles have completed workflows. The Prisma schema contains `Hub`, `User`, Better Auth support models and `Order`; it has no delivery-attempt, guide, or POD media model. The local Compose file declares PostgreSQL 18.7, which is configuration only and not evidence of a deployed database. CSV import parses request bytes and persists order records; no photo/object storage is implemented.

## Assignment handout review

The supplied PA4-2026 handout PDF was reviewed from the Google Drive file [1ncEG-lw87Ed5-Oo233pxlHNeiqjCuNuR](https://drive.google.com/file/d/1ncEG-lw87Ed5-Oo233pxlHNeiqjCuNuR/view) (SHA-256 `420b2c86d48bc18905d2ae4f3988fef82d56f4e764006ec5ca472d53310fa8b5`); the course folder is [linked here](https://drive.google.com/drive/folders/1iKH8a5MynEa-bWu6f3-w8_Ppbo5Qf211). The PDF is an external source and is intentionally not copied into the repository. Section B (p. 1) requires architecture documentation for the entire project from PA1 through PA4, a clear technology stack, and a C4 Level 1 context diagram with written explanation. Submission guidance (p. 4) requires English Markdown, Mermaid diagrams, performer/reviewer/editor attribution immediately after each section heading, and matching Markdown and PDF submissions. Grading criteria (p. 5) assess a correct C4 Level 1 context and its explanation. The report now explicitly covers F01–F08 at the recorded source revision, states the status distinction, uses Mermaid, and puts attribution immediately after all five headings. It addresses Section B; container/component and deployment diagrams belong to separate Sections C and D.

Handout source: https://drive.google.com/file/d/1ncEG-lw87Ed5-Oo233pxlHNeiqjCuNuR/view. The supplied local copy was `/tmp/veylo-PA4-2026.pdf`; extracted text was `/tmp/veylo-PA4-2026.txt`. Review was performed by AI for this correction; Nguyễn Thành Trung (Yelgsef) subsequently confirmed review and approval of the current document in chat on 30 November 2026.

## Source audit

| Claim | Evidence in the inspected checkout |
| --- | --- |
| Configured application and library versions | `src/package.json`, `src/package-lock.json` |
| App Router and CSS/Tailwind | `src/app/`, `src/app/globals.css`, `src/app/orders/workspace.module.css`, `src/package.json` |
| Sign-in endpoint and implementation | `src/app/api/auth/[...all]/route.ts`, `src/lib/auth/server.ts`, `src/lib/auth/password.mjs` |
| F02 Dispatcher-only hub authorization | `src/lib/auth/require-f02-dispatcher.ts`, `src/app/orders/page.tsx`, `src/lib/orders/http.ts` |
| Order screens and endpoints | `src/app/orders/page.tsx`, `src/app/orders/workspace.tsx`, `src/app/api/orders/**/route.ts`, `src/lib/orders/` |
| Database/ORM and present models | `src/prisma/schema.prisma`, `src/lib/db.ts`, `src/prisma/migrations/20261120000100_f02_shared/migration.sql` |
| Local PostgreSQL version declaration | `compose.yaml` (`postgres:18.7`) |
| Product role names and planned external dependencies | `docs/requirements/VisionDocument.md` §§3.2, 4.2, 5.1, 5.3; `constitution.md` §§1, 3 |
| F02 order/attempt and permission distinctions | `docs/analysis-and-design/use-cases/UC-F02-Orders.md` §§1, 2, 5, 8 |
| Existing Markdown-to-PDF export contract | `docs/management/pa3/export-pdf.py` |

An identifier such as `src/app/api/orders/**/route.ts` in this table denotes the concrete route files in that directory, not a literal source file. No route or storage provider is inferred from the report. Product descriptions in Vision are treated as plans where current implementation evidence is absent.

## Export and checks

The diagram was rendered from the report's single Mermaid block with Mermaid CLI `11.4.2` (Node.js `v24.22.2`). The first render attempt hit the host's Chromium sandbox restriction; the successful retry used a temporary Puppeteer config with `--no-sandbox`, kept outside the repository. No application dependency or lockfile changed.

During review, the diagram and PDF were regenerated after separating planned OSM tile requests from the unselected rider navigation link-out. The successful render used the cached Mermaid CLI binary and temporary config (`{"args": ["--no-sandbox"]}`):

```text
/home/yelgsef/.npm/_npx/e258c78485ce3160/node_modules/.bin/mmdc -i /tmp/veylo-pa4-system-context.mmd -o docs/analysis-and-design/assets/system-context.png -p /tmp/veylo-pa4-puppeteer.json -b white
```

The matching PDF was exported after the handout and feature-coverage corrections by the existing script with:

```text
/tmp/veylo-pa4-docs-venv/bin/python docs/management/pa3/export-pdf.py docs/analysis-and-design/Technology-System-Context.md
```

The isolated temporary Python environment used Python `3.13.11`, WeasyPrint `68.0` and markdown-it-py `4.0.0`. `pdfinfo` reports a four-page A4 PDF, and `pdftotext` confirms the section heading, inventory terms, roles, F01–F08 coverage and recorded reviewer attribution. All four pages of the current export were rendered with `pdftoppm -png -scale-to 1100` and visually inspected: page 1 contains the attributed heading, revision/scope and first inventory rows; page 2 contains the remaining inventory; page 3 contains the context diagram, feature coverage, legend and the Sources and verification heading with attribution; page 4 contains the Sources and verification paragraph. No diagram labels, table cells or attribution are clipped.

`python3 docs/test/pa4-system-context/check.py` is the stdlib-based local check. It verifies the six inventory areas, actor count/names, single system node/boundary, attribution after each report heading, F01–F08 coverage, local report links, output existence, recorded SHA-256 values and required PDF text. Result: `PASS: six inventory areas, three actors, one Veylo boundary, attributed headings, F01-F08 coverage, local links, outputs, recorded hashes and PDF text`. `src/node_modules/.bin/openspec validate pa4-architecture-documentation --strict` passed. `git diff --check` passed. These are local document checks only. Nguyễn Thành Trung (Yelgsef) confirmed review and approval in chat on 30 November 2026; all report headings now record that review. This does not assert independent review by Hải, integrated QA, Jira acceptance or submission approval.

### Output hashes

| File | SHA-256 |
| --- | --- |
| `docs/analysis-and-design/Technology-System-Context.md` | d52714a7316117d599acf7efd21f4f4cadfb38e0a1b5942323af57bad335b7e6 |
| `docs/analysis-and-design/assets/system-context.png` | e826d68092e98e78dfccea0b139fc9786f0fda5e46f054c15e8c32b00c0f3092 |
| `docs/analysis-and-design/Technology-System-Context.pdf` | ce89bf46059be9bfaeb49a86625c5bd0b4d71472170f0012639bf8fbb4603daf |

## User-confirmed document review — 30 November 2026

Nguyễn Thành Trung (Yelgsef) stated in chat that he had reviewed and agreed to the document. The attribution and status now record that confirmation; independent review by Hải and final verification against the BOOYAH-45 integrated SHA are not asserted. After this metadata update, the PDF was regenerated and all four pages were visually inspected with no clipping. The document checker was adjusted to accept a populated reviewer instead of requiring Pending.
