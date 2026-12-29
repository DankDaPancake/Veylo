# Veylo application foundation — BOOYAH-12

Node **24.20.0**, Next **16.4.6**, React **19.3.1**, TypeScript **5.9.3**, Tailwind **4.3.5**, Prisma **7.10.1**, OpenSpec **1.16.0**, PostgreSQL **18.7**. Exact dependencies are locked in package-lock.json. No global OpenSpec/Prisma install is needed. The [order workspace](app/orders/workspace.tsx) uses the F02 API. See the [PA5 technical overview](../docs/analysis-and-design/pa5/PA5-Architecture.md) for role-specific workspaces and external services.

For offline QA, follow the [isolated database setup and four seeds](../docs/test/pa5-fixtures/PA5-storage-verification.md#reproduction) and [Test Report §6.2](../docs/test/TestReport.md). Use PostgreSQL storage and `VEYLO_F07_MODE=fixture`. For the live PA5 demo, follow [DemoSetup.md in script v2](https://drive.google.com/drive/folders/13nlZtc6Ch5t0wzz9FfnhuAZjzJJTjrgi) instead. It selects `hub-a`, live OpenRouter inference and port 3151. Keep the provider key off screen. The basic startup below checks only that the application serves requests.

## First setup

For BOOYAH-40, open **My shifts** as a Rider or **Delivery monitoring** as a Dispatcher. The [full F04 handoff](../docs/test/booyah-40-resolution/README.md) covers delivery outcomes, proof, redispatch and terminal closure. The [Start handoff](../docs/test/booyah-40/README.md) records the original shift, stop and replay checkpoint.

From the repository root, with Node 24 installed:

```powershell
cd src
npm ci
Copy-Item .env.example .env
npm run dev
```

Open http://127.0.0.1:3000. The landing page and `GET /api/health` work without DATABASE_URL. The endpoint returns `{"status":"ok","service":"veylo","scope":"application"}` and does not check database readiness. `POST /api/health` is unsupported.

`.env.example` contains local-only example credentials. Keep actual credentials in ignored `.env`; never paste them into logs, issues or commits. Node loads `.env` for `db:check`; Next loads it for the app. To use raw Prisma commands with `.env`, invoke its CLI with Node's environment loader as below.

## Local database

If Docker Desktop works, run from the repository root:

```powershell
docker compose up -d postgres
docker compose ps
cd src
npm run db:check
node --env-file=.env node_modules/prisma/build/index.js validate
```

Compose uses project `veylo-local`, a dedicated volume and **127.0.0.1:54339**. The example password is local-only; `VEYLO_LOCAL_DB_PASSWORD` can override it when creating a new volume, and DATABASE_URL must match. Do not reuse the example in a shared environment. Changing the variable does not change a password already stored in an existing volume. `docker compose stop` preserves data; never delete a volume to diagnose a connection problem.

Docker Desktop was unavailable on the verification workstation. The real connection check therefore used the free Windows PostgreSQL binary archive linked by [postgresql.org](https://www.postgresql.org/download/windows/) via [EDB](https://productsdl.enterprisedb.com/download-postgresql-binaries). Compose execution remains unverified. A dedicated native cluster on the same localhost port is an alternative; do not run both simultaneously. On Windows, launch background helpers hidden. If starting `pg_ctl` with PowerShell, use `Start-Process -PassThru`, then the returned process's `.WaitForExit()`; `Start-Process -Wait` also waits for the long-running PostgreSQL descendants.

The Prisma probe runs **SELECT 1** only. Invalid/missing URL, unavailable DB and a 20-second subprocess timeout exit nonzero with no connection-string output. `npm run db:migrate` applies every pending migration. `npm run db:seed` initializes synthetic fixtures under the explicit restrictions below. Do not apply migrations to shared/production data without database-change authorization. Full N15 (independent clean machine plus synthetic seed in ≤30 minutes) remains pending a second member's verification.

For BOOYAH-47 use the [PA5 storage procedure](../docs/test/pa5-fixtures/PA5-storage-verification.md#reproduction) on isolated local databases only. Run `npm run db:seed:pa5` after the three baseline seeds. The integration test replays all four seeds and writes synthetic data.

## Verification

```powershell
npm test
npm run lint
npm run typecheck
npm run build
npm run start
```

Tests use one worker; Next build uses `experimental.cpus: 1`. Before heavy jobs, require ≥8 GiB free physical RAM. Do not raise heap limits or stop unrelated work. `npm run build` uses webpack explicitly for reproducibility. No remote font or paid service is required.

With the dedicated PostgreSQL running, this explicit integration probe also verifies missing/malformed URLs and a TCP server that accepts a connection but never answers the PostgreSQL handshake:

```powershell
node --env-file=.env scripts/probe-foundation.mjs
```

The probe opens only an ephemeral localhost test port, performs a read-only query, takes about 20 seconds and closes its test listener. It does not stop your real database.

## OpenSpec workflow and handoff

BOOYAH-50 retains the standalone note-normalization contract, source/context safeguards, independent scorer and frozen reference tests. Obsolete Qwen/OpenJev research runners/tests have been removed. Historical raw reports are archived outside Git; see the [normalization handoff](../docs/test/booyah-50/README.md) and [archive inventory](../docs/test/booyah-50/evidence/archive-index.md). OpenRouter Gemma 4 31B prepares private drafts. The pre-v6 prompt is active again. Recorded v4 fidelity and latency passed. Rescoring v5 with the approved N10 rule leaves one unsupported fact in A-18. Human validation and F06 integration remain pending.

To check private F07 captures, run `node --test tests/note-normalization-capture.test.mjs` from `src`. This uses synthetic responses without an API key. POSIX requires a 0700 directory and 0600 request and response files. On Windows, use Windows PowerShell and a temporary directory on an ACL-capable filesystem such as NTFS. Before writing payloads the evaluator sets and checks a protected directory ACL for the current user. The test checks the inherited rules on both files. A Windows mode value such as 0666 cannot establish who can read a file. If ACL setup fails, the evaluator stops before recording payloads.

Kiệt confirmed instructor/TA approval for OpenSpec instead of GitHub Spec Kit on 17 November 2026. The application foundation and the root OpenSpec setup were merged into `dev` in PRs #6 and #7. The `app-foundation` change was created by the pinned CLI; its artifacts were AI-authored under the approved design, not fabricated CLI-generated content or five-person training.

Open the repository root as the coding-agent workspace. OpenSpec artifacts are in [../openspec/](../openspec/), governance is in [../constitution.md](../constitution.md), and agent skills/commands are at the repository root. The pinned CLI dependency stays in `src`; the following commands run from `src` after `npm ci` and discover the parent OpenSpec directory. A globally installed `openspec` CLI can also run directly from the repository root. PA2's submitted-artifact placement under `src` remains a separate requirement.

```powershell
$env:OPENSPEC_TELEMETRY='0'
npx --no-install openspec show app-foundation --type spec
npm run spec:validate
npx --no-install openspec new change <your-change-name>
```

Write the proposal, specs with WHEN/THEN scenarios, design and owner tasks before implementation. New requirements/business schema still need concrete approval. The [foundation change](../openspec/changes/archive/2026-11-21-app-foundation/proposal.md) is archived at the requester's direction; [main spec](../openspec/specs/app-foundation/spec.md) and [current-code verification](../docs/test/app-foundation-archive/README.md) distinguish the original model-free stage from later approved integrations. Independent N15 evidence is not inferred from archival. The Figma kit belongs to BOOYAH-25; it is not an implemented order UI.
## BOOYAH-18 local demo accounts

Generate Prisma Client with `npx --no-install prisma generate` after configuring a local `DATABASE_URL`. Set `BETTER_AUTH_URL` to the browser origin and supply a generated `BETTER_AUTH_SECRET` in local environment configuration. Use `/sign-in` to sign in and the home page to sign out.

The BOOYAH-19 seed calls `seedDemoAccounts` after resolving the two synthetic hubs. Use the same Prisma connection as the validated local URL. The seed requires `VEYLO_ENABLE_DEMO_SEED=1`, a localhost URL, non-production mode and disposable database `veylo_demo`; it verifies the connected database name before writing. It creates 50 synthetic orders across two hubs and preserves existing rows on replay.

| Demo login | Role |
| --- | --- |
| `admin@example.test` | Admin |
| `dispatcher-a@example.test` | Dispatcher, hub A |
| `dispatcher-b@example.test` | Dispatcher, hub B |
| `rider@example.test` | Hubless Rider for the UC01 denial case. Use a hub-assigned Rider from the PA4 seed for positive sign-in. |

The local demo password for these accounts is `Veylo-PA3-demo-only!`. Each credential account receives an independently salted scrypt hash.

## BOOYAH-48 · Staff accounts on synthetic data

Use the PA5 storage procedure above on a disposable loopback `veylo_demo` database. Set `VEYLO_OPERATING_HUB_CODE=pa4-a` for both the server and tests with all four seeds. Use the same loopback origin for the app and test client. From Home, sign in as the demo Administrator to open **Staff accounts**, **Hub settings** or **Audit log**. Use synthetic data only. Leave the baseline seed accounts unchanged so seed replay remains reproducible.

An active Administrator may operate without a hub. Dispatchers and Riders need a hub. The account form creates a credential with an initial password. Edit changes the role and hub. Deactivation requires confirmation and revokes all target sessions. An Administrator cannot change their own role or deactivate themselves. Resolve a Rider's draft and published shifts before changing their assignment or deactivating them.

`/admin/hub` edits only the configured hub's name and optional service area. `/admin/audit` shows that hub's events and hubless staff operations. Filter by exact actor ID, action and inclusive ICT dates. The UI links to **Older events** after 100 results when another page exists; the API returns a JSON array and a `Link: rel="next"` header when more results are available. Missing or unknown hub codes block both views and hub writes. Staff and hub changes commit with their audit records. The tests below temporarily change a fixture code and install a test-only failing constraint for rollback verification; use a fresh, disposable cluster with no concurrent users. Discard it after testing.

From `src`, start the local app using the setup below. In another terminal set `VEYLO_ENABLE_DEMO_SEED=1`, `VEYLO_TEST_URL` and the same local database URL. The integration tests create synthetic rows, including shifts for assignment and history checks. Use a disposable database. The browser test requires local Chrome.

```powershell
node --test tests/admin-policy.test.mjs
node --env-file=.env --test --test-concurrency=1 tests/admin.integration.mjs tests/admin.browser.mjs
node --env-file=.env --conditions=react-server --test tests/publication-audit.integration.ts
```

See the [UC02 case sheet](../docs/test/PA5-UC02-cases.md) and [supplemental UC03–UC04 cases](../docs/test/PA5-UC03-UC04-cases.md) for the manual QA handoff.

To verify the live N18 F03/F04 producers, use the same production server and four-seed setup, and run the suites below against a disposable database. Run the F03 suite last: it resets the synthetic shift and attempt tables. These suites deliberately make audit inserts fail to verify rollback; discard the database after verification.

```powershell
node --env-file=.env --test --test-concurrency=1 tests/rider-start.integration.mjs tests/delivery-resolution.integration.mjs
node --env-file=.env --test tests/shifts.integration.mjs
```

## BOOYAH-19 F02 API and database verification

Use a fresh, dedicated PostgreSQL database named `veylo_demo` with database timezone set to UTC before migrating or seeding. On an isolated local cluster, set it with `ALTER DATABASE veylo_demo SET timezone TO 'UTC';` and reconnect. This setting preserves UTC instants in the Prisma PostgreSQL adapter. The application still accepts delivery windows in Ho Chi Minh City local time. The foundation Compose database named `veylo` is not a demo seed target. Configure `DATABASE_URL` in ignored local `.env`, then run from `src`:

```powershell
node --env-file=.env node_modules/prisma/build/index.js generate
node --env-file=.env node_modules/prisma/build/index.js validate
npm run db:migrate
$env:VEYLO_ENABLE_DEMO_SEED='1'
npm run db:seed
npm run db:seed:pa4
npm run db:check
npm run build
npm run start
```

Keep `BETTER_AUTH_URL` equal to the server's browser origin and configure `BETTER_AUTH_SECRET` before starting. In another terminal with the same local database environment and explicit seed opt-in, run:

```powershell
$env:VEYLO_ENABLE_DEMO_SEED='1'
node --env-file=.env --test --test-concurrency=1 tests/orders.integration.mjs
```

`VEYLO_TEST_URL` defaults to `http://127.0.0.1:3000`; set it to the running test server origin when using another port. The integration suite uses real Better Auth sign-ins and writes synthetic test orders. It checks seed replay, authorization on every F02 route, filtering/pagination, persisted edits/cancellation, 20-row CSV import, atomic failures and concurrent duplicate writes. It also expires Dispatcher A's sessions and briefly clears/restores its hub association. Use only an isolated demo database/server without other users; synthetic test orders remain for inspection. The script verifies database name and local target before writing. Normal `npm test` runs pure validation/parser and existing foundation/password tests without a database.

| Method | Endpoint | Request / result |
| --- | --- | --- |
| GET | `/api/orders` | `q`, `status`, inclusive hub-local `from`/`to`, `page`; returns `{ orders, total, page, pageSize: 20 }` |
| POST | `/api/orders` | Approved snake_case create fields; returns saved order, 201 |
| GET | `/api/orders/[id]` | Saved order, including current version |
| PATCH | `/api/orders/[id]` | Changed editable fields plus numeric `version`; returns saved order |
| POST | `/api/orders/[id]/cancel` | `{ reason, version }`; returns retained CANCELLED order |
| POST | `/api/orders/import/preview` | Multipart `file`; authorized read-only check returning `{ orders, total, valid, saved: 0 }` |
| POST | `/api/orders/import` | Multipart `file`; returns `{ imported }`, 201 |
| GET | `/api/orders/template` | Guarded UTF-8 CSV download with a synthetic example |

Every endpoint uses the existing Dispatcher/session/hub guard. Administrator and Rider are denied. JSON validation errors contain `{ code, errors: [{ field, message, row? }] }`; CSV `row` counts records with header as record 1. Statuses are 400 for validation, 401/403 for access denial, 404 for unavailable or other-hub orders, and 409 for duplicates/stale or ineligible writes. The database enforces hub/code uniqueness. CSV writes are atomic, including duplicate races. Timestamps in responses are UTC instants; input windows use `YYYY-MM-DD HH:mm` in `Asia/Ho_Chi_Minh`. Decimal weight is returned as a JSON string to preserve precision. Edits reject identity, hub, state and audit fields; omitted editable fields retain their values.

The CSV screen checks a file through the read-only preview route, then requires explicit confirmation before calling the atomic import route. Preview validates records and current same-hub codes without reserving codes or saving orders. Confirmation rechecks the original file and current authorization/uniqueness; another request can claim a code after preview and cause an atomic 409 rejection. Preview shares the existing file/record rules, reports record/column/reason diagnostics and is denied to anonymous, expired, Administrator, Rider and hub-less sessions.
