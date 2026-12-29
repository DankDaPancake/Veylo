# PA4 Containers, Components, and Deployment Verification

## Baseline and Provenance

- **Inspected source baseline:** `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3` (`HEAD` = `dev` = local `origin/dev` = live remote `origin/dev`; `git diff origin/dev -- src compose.yaml` empty).
- **QA status distinction:** [PA4-F03-F04-verification.md](../PA4-F03-F04-verification.md) records earlier Run 1/2 evidence against `951c996ccf0c6ebfec40658bbc664908d5510385` with Final/retest still pending. Commit `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3` incorporates subsequent fixes (PRs #32–#35). These architecture deliverables reflect `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3` without claiming unverified integrated QA on that commit.
- **Section B alignment:** BOOYAH-35 ([Technology-System-Context.md](../../analysis-and-design/pa4/Technology-System-Context.md)) was audited earlier at `668292ec0cdbe7243a6e4e342839cf85916136fc` before F05 merged. Sections C and D accurately reflect F05 (`src/lib/rider/recommendation.ts`) as implemented at `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3`.
- **Source audit notes:** Verified client/server runtime boundaries in `src/app/**` and `src/lib/**`:
  - Browser Client Components live inside `Web Application`, calling one `Application Server` container; server-side `page.tsx`, `data.ts`, and `access.ts` files execute inside `Application Server` (`SSR Route Entry & Data-Loading Pages`).
  - `src/lib/db.ts` provides only the pooled `PrismaClient` (`@prisma/adapter-pg`) singleton; domain services (`orders/service.ts`, `shifts/service.ts`, `rider/service.ts`, `delivery/events.ts`, `delivery/dispatch.ts`) own `$transaction`, `SAVEPOINT rider_recommendation`, and `FOR UPDATE` locking policies.
  - `src/app/api/rider/stops/[stopId]/route.ts` routes to `getRiderStop` in `src/lib/shifts/service.ts` (F03 Shift Planning Component), not `rider/service.ts`.
  - `src/app/api/dispatch/proof/[id]/route.ts` checks `requireHubRole` and queries `DeliveryProof` bytes directly via `getPrisma()`.
  - `compose.yaml` configures `postgres:18.7` (`127.0.0.1:54339:5432`), though `src/README.md` marks Compose execution unverified; runtime verification used an isolated local PostgreSQL 18 instance (`veylo_demo`, `timezone = 'UTC'`). The `54339 → 5432` port mapping applies only to Docker Compose, and exclusive `Application Server` DB connectivity applies during application runtime (Prisma migrations, seed scripts, and DB inspection tools connect separately).
  - `experimental.cpus: 1` in `src/next.config.ts` caps Next.js build workers only, and Rider mobile layouts (`360×800`) are verified locally via browser mobile-viewport emulation on `127.0.0.1:3000`.
  - Standardized API route labels across both Level 3 diagrams and component tables (full `/api/...` route prefixes matching `src/app/api/**/route.ts`) and separated DB interactions per model into explicit **Reads**, **writes**, and **locks (`FOR UPDATE`)** verified directly against `src/lib/**` and `src/app/**`.

## Acceptance Criteria Checklist

- **BOOYAH-36 AC1 (Container-to-Node Mapping & Protocols):** Verified 1:1 nested mapping (`Web Application` inside `Client Device`, `Application Server` inside `Application Server Node`, `Relational Database` inside `Database Server Node`, all strictly contained within `Local Workstation`) with services, runtime-only DB access scoping, and protocols documented.
- **BOOYAH-36 AC2 (Local Logical Nodes vs Startup Config):** Verified against `compose.yaml` (`postgres:18.7`, Compose-only `127.0.0.1:54339:5432`, volume `veylo_local_pg`, execution unverified), isolated local PostgreSQL 18 (`veylo_demo`, `timezone = 'UTC'`), `src/package.json`, `src/next.config.ts` (`experimental.cpus: 1` build-only, `authInterrupts: true`), `src/.env.example`, and `src/README.md`. Reviewer check by Lý Huỳnh Minh Đăng remains pending.
- **BOOYAH-36 AC3 (English Markdown, PDF, Attribution, Visual Inspection):** Verified via `check.py`, `pdfinfo` (6 A4 portrait pages), and `pdftoppm` visual inspection of all 6 pages for boundary containment, margin safety, and diagram legibility.
- **BOOYAH-37 AC1 (Component Responsibilities & Relationships):** Verified all 3 Frontend roles (`Admin` sign-in only, `Hub Dispatcher`, `Delivery Rider`), 7 Frontend components inside `Web Application` (calling one external `Application Server`), and 9 Backend components inside `Application Server` (including `SSR Route Entry & Data-Loading Pages`, grouped `Authentication & Authorization`, standardized full API routes, and Read / Write / `FOR UPDATE` Lock distinctions per model).
- **BOOYAH-37 AC2 (Representative Action Path):** Verified end-to-end path `attempt-controls.tsx` → `POST /api/rider/attempts/[id]` → `requireHubRole` → `events.ts` + `photo.ts` (Sharp) → `db.ts` → `DeliveryAttempt`, `DeliveryProof`, `Order` (detailed below). Reviewer walkthrough by Phạm Công Khánh remains pending.
- **BOOYAH-37 AC3 (English Markdown, PDF, Attribution, Visual Inspection):** Verified via `check.py`, `pdfinfo` (8 A4 portrait pages), and `pdftoppm` visual inspection of all 8 pages for margin safety, zero label overlaps, and real diagram text readability at A4 portrait scale.

## BOOYAH-37 AC2 — Representative Action Walkthrough

This source-grounded walkthrough satisfies BOOYAH-37 AC2 ("trace one representative action from UI to logic and database") without adding an extra walkthrough section to the deliverable design report:

1. **UI Action (`Web Application`):** In [attempt-controls.tsx](../../../src/app/rider/attempt-controls.tsx), the Rider taps **Confirm Success** (with JPEG/PNG photo file ≤ 5 MB), submitting `POST /api/rider/attempts/[id]` (`multipart/form-data`).
2. **Route Entry & Auth Guard (`Application Server`):** [attempts/[id]/route.ts](../../../src/app/api/rider/attempts/%5Bid%5D/route.ts) enforces multipart body size (≤ `5 MB + 65536`) and invokes `withRider` → `requireHubRole` in [require-hub-role.ts](../../../src/lib/auth/require-hub-role.ts) to authenticate the 8-hour Better Auth session and verify `RIDER` role plus `hubId`.
3. **Photo Validation & Transactional Logic (`Application Server`):** `recordEvent` in [events.ts](../../../src/lib/delivery/events.ts) calls `readProof` in [photo.ts](../../../src/lib/delivery/photo.ts), running Sharp (`sharp(bytes, { failOn: "warning" })`) format validation and `decoder.stats()` full pixel decode while computing a SHA-256 `digest`. Inside `getPrisma().$transaction` from [db.ts](../../../src/lib/db.ts), `recordEvent` locks rows in canonical `Order` → `User` → `Shift` → `ShiftStop` → `DeliveryAttempt` `FOR UPDATE` order.
4. **Database Writes (`Relational Database`):** Through **Data Access Layer (Prisma Client)** over TCP / PostgreSQL Wire Protocol, PostgreSQL stores the `DeliveryProof` (`bytes` `BYTEA`, `mediaType`, `digest`), updates `Order.status` to `DELIVERED` (incrementing `version`), and marks `DeliveryAttempt.state` `SUCCESSFUL` with `finishedAt`.

## Export Tooling and Commands

- **Mermaid rendering:** `npx -y @mermaid-js/mermaid-cli@11.4.2 -i <mmd> -o <png> -p /tmp/veylo-pa4-puppeteer.json -b white -s 2` (with `--no-sandbox` Puppeteer flag).
- **PDF export:** `/tmp/veylo-pa4-docs-venv/bin/python docs/tools/export-pdf.py <report.md>` using isolated `/tmp/veylo-pa4-docs-venv` (`WeasyPrint 70.0`, `markdown-it-py 4.3.0`, `linkify-it-py 2.2.0`).
- **Page inspection:** `pdfinfo` and `pdftoppm -png -r 150` confirmed 6 A4 portrait pages for [Containers-and-Deployment.pdf](../../analysis-and-design/pa4/Containers-and-Deployment.pdf) and 8 A4 portrait pages for [Frontend-Backend-Components.pdf](../../analysis-and-design/pa4/Frontend-Backend-Components.pdf), with all pages visually inspected for clipping, boundary containment, zero overlapping labels, and actual diagram readability.
- **Automated check:** `python3 docs/test/pa4-architecture/check.py` (stdlib Python + `pdftotext`).

## Output SHA-256 Hashes

| File | SHA-256 |
| --- | --- |
| `docs/analysis-and-design/pa4/Containers-and-Deployment.md` | f2494fe1a3e92be4236e5996960508155d5efeedeb0a27805751d619acc68a0f |
| `docs/analysis-and-design/pa4/Containers-and-Deployment.pdf` | b25b90ce06433844dd7fc425e6e29f00bec917b129c8310ae7f5b05331e6f765 |
| `docs/analysis-and-design/pa4/assets/c4-container.png` | c78b52d7f46683216695e8334db245c0b8409d81fc30522bf72b631bff0175b3 |
| `docs/analysis-and-design/pa4/assets/deployment.png` | 011504dc39ebdea06b7f7a4c5835e4831eb96c9214ef047f01d94977141ad1df |
| `docs/analysis-and-design/pa4/Frontend-Backend-Components.md` | 41d16a376a5836ce54880651cda5f0e56a2e3482e3c35e821c0c719ddf416c49 |
| `docs/analysis-and-design/pa4/Frontend-Backend-Components.pdf` | ac10a3983378f01d8fec9fdc494cfbb9098be7579c3ae70c1e81afcdf83bff4a |
| `docs/analysis-and-design/pa4/assets/c4-component-frontend.png` | 4b27229e03bc9d514af97237dc9506036e1bad45927d6474b1dee36dcb0c9b2b |
| `docs/analysis-and-design/pa4/assets/c4-component-backend.png` | d05a1531c75ef416d86c0739c437bb073e189b58a2f22cab794408689853c636 |

## Pending Human Reviews

- Independent peer review of BOOYAH-36 by **Lý Huỳnh Minh Đăng**: Pending.
- Independent peer review of BOOYAH-37 by **Phạm Công Khánh**: Pending.
- Final integrated QA verification on `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3` (BOOYAH-45): Pending.

## Documentation relocation verification — 17 December 2026
Performed by: AI-assisted file relocation and export verification for Phạm Công Khánh. Reviewed by: Pending for the layout change. Edited by: AI-assisted editing.

The historical execution records above retain their original results. The following hashes identify the relocated files and regenerated PDFs after relative-link maintenance; they do not claim a new application test or human review. The checker uses this latest hash table for the current layout.

| File | SHA-256 |
| --- | --- |
| `docs/analysis-and-design/pa4/Containers-and-Deployment.md` | a11bc24afaef08b360a0cab41dfb85ae24ff5a3582e9c20ee078fa44aaf32b21 |
| `docs/analysis-and-design/pa4/Containers-and-Deployment.pdf` | a4ac97ac3a6936d9d7c04d045eb752fd67afdab415dbcd60a24fc586c79b322f |
| `docs/analysis-and-design/pa4/Frontend-Backend-Components.md` | 50e0b3d190125d640daaf35144c18bf796c704ea147469285a7a778cfc60998c |
| `docs/analysis-and-design/pa4/Frontend-Backend-Components.pdf` | 87e75b5de4129548606b6988aaada4cc35b8352d0ce8fa20e6d1353089372b0c |
| `docs/analysis-and-design/pa4/assets/c4-container.png` | c78b52d7f46683216695e8334db245c0b8409d81fc30522bf72b631bff0175b3 |
| `docs/analysis-and-design/pa4/assets/deployment.png` | 011504dc39ebdea06b7f7a4c5835e4831eb96c9214ef047f01d94977141ad1df |
| `docs/analysis-and-design/pa4/assets/c4-component-frontend.png` | 4b27229e03bc9d514af97237dc9506036e1bad45927d6474b1dee36dcb0c9b2b |
| `docs/analysis-and-design/pa4/assets/c4-component-backend.png` | d05a1531c75ef416d86c0739c437bb073e189b58a2f22cab794408689853c636 |
