# BOOYAH-40 · Rider shift, stop and Start

Open **My shifts** on the home page, sign in as the assigned Rider, open **PA4 Hub A**, select a stop and press **Start delivery**. Reload the stop URL to see the persisted attempt. All times in the UI use the hub's Ho Chi Minh City time zone.

## Reproduce locally

Use the [application setup](../../../src/README.md) with a disposable localhost PostgreSQL database named `veylo_demo`. Keep `BETTER_AUTH_URL` and `VEYLO_TEST_URL` equal to the server origin. Set `VEYLO_ENABLE_DEMO_SEED=1` and a private `VEYLO_PA4_DEMO_PASSWORD` (at least 12 characters) in the local environment. Run the following from `src` after `npm ci`.

```powershell
node --env-file=.env node_modules/prisma/build/index.js generate
npm run db:migrate
npm run db:seed
npm run db:seed:rider
npm run build
npm run start
```

The Rider seed uses the team's [T05 v0.1 fixture](../pa4-fixtures/f03-f04-contract-v0.1.json). It creates hub `hub-pa4-a`, published shift `shift-pa4-a01`, stops `stop-pa4-a01` and `stop-pa4-a02`, and their two orders. Use `rider-pa4-a@example.test` for assigned work, `rider-pa4-b@example.test` for the same-hub Rider with no assignments, and `dispatcher-pa4-a@example.test` for the Dispatcher. All three use the local PA4 seed password. Rerunning the seed preserves saved attempts and existing credentials.

In another terminal, from `src`, run:

```powershell
node --env-file=.env --test --test-concurrency=1 tests/orders.integration.mjs tests/rider-start.integration.mjs
npm test
npm run lint
npm run typecheck
npx --no-install openspec validate booyah-40-rider-start --strict
```

## Integration points

| Method | Endpoint | Response |
| --- | --- | --- |
| GET | `/api/rider/shifts` | Assigned published shifts, or an empty list |
| GET | `/api/rider/shifts/{shiftId}` | Shift and live stops in published order |
| GET | `/api/rider/shifts/{shiftId}/stops/{stopId}` | Stop detail and current active attempt |
| POST | `/api/rider/shifts/{shiftId}/stops/{stopId}/start` | JSON containing `expectedShiftVersion`, `expectedStopVersion`, `clientRequestId` and optional matching `stopId`. Returns 201 on first acceptance or 200 on replay/resume. |

The authorized shift detail is the insertion point for T08's optional next-stop suggestion. F03 should read/write the same Shift and ShiftStop tables. Its assignment mutations must coordinate with Start and check for an active attempt. This checkpoint covers Start and reload. The [full F04 handoff](../booyah-40-resolution/README.md) covers the published guide preview, arrival, proof, outcomes and Dispatcher resolution.

## Local verification · 30 November 2026

Base `1962674` on `dev`; feature changes are in the local worktree. A new database applied both migrations. A separate PA3 database with 48 NEW and 2 CANCELLED orders applied the additive migration and retained all fields of all 50 rows. The PA4 seed ran twice. The API tests used real Better Auth sessions and PostgreSQL. They checked denied reads/writes, scope and stop order, draft/released/cancelled work, stale versions, concurrent Start, operation replay, and the stored ID/time after reload.

At 360 × 800, Chrome opened the shift and selected the second stop. The server committed Start (201) and the browser test dropped that response. Pressing Start again recovered the identical attempt (200), and a full reload showed the same ID/start time with arrival unset. A different Rider saw no published work and no target details on a direct visit.

[Assigned stops](01-assigned-stops.png) · [Stop before Start](02-stop-start.png) · [Same stop after reload](03-started-after-reload.png)

[OpenSpec change](../../../openspec/changes/archive/2026-12-15-booyah-40-rider-start/proposal.md) · [Scenario-derived integration test](../../../src/tests/rider-start.integration.mjs) · [Start input tests](../../../src/tests/rider-start.test.mjs)
