# BOOYAH-40 · Delivery execution and resolution

Use the [local application setup](../../../src/README.md) with a disposable local PostgreSQL database named `veylo_demo`. Configure the private PA4 demo password and the Better Auth URL/secret as described in the [Start handoff](../booyah-40/README.md). From `src`, run:

```powershell
npm ci
node --env-file=.env node_modules/prisma/build/index.js generate
npm run db:migrate
npm run db:seed
npm run db:seed:rider
npm run build
npm run start
```

## Rider and Dispatcher demo

1. Open My shifts as `rider-pa4-a@example.test`. The initial assignment is `shift-pa4-a01`, with stops `stop-pa4-a01` and `stop-pa4-a02`. Stop 1 has a synthetic published location guide. Start and mark arrived, preview a JPEG/PNG, then confirm successful delivery.
2. On another assigned stop, Start and choose Report failure. Before arrival, use an address or safety reason with a comment. After arrival, Other also requires a comment. Abort has a separate confirmation.
3. Open Delivery monitoring as `dispatcher-pa4-a@example.test`. Choose the order, inspect the chronological attempts and review the destination shift or closure reason before confirming. The same order can be sent to the later published `shift-pa4-return`. Aborts and retries do not add to the failure count. After three failures, explicit closure is required.
4. An order with any delivery history is read-only in order intake. Successful delivery sets DELIVERED; confirmed terminal closure sets CLOSED. Redispatch keeps the order NEW and preserves its ID and old assignments.

## Verification commands

```powershell
npm test
npm run lint
npm run typecheck
npx --no-install openspec validate booyah-40-delivery-resolution --strict
node --env-file=.env --test --test-concurrency=1 tests/orders.integration.mjs tests/rider-start.integration.mjs tests/delivery-resolution.integration.mjs
```

Use an isolated test instance for the combined integration suites. The F02 suite changes its synthetic Dispatcher session. The F04 suite creates its own orders and shifts and removes those records after checking persistence. The 5 MB proof limit is 5,000,000 bytes, matching the UC12 prototype. A proof is decoded server-side and stored in the transaction accepting success. Dispatcher proof access is hub-scoped.

## Local verification · 30 November 2026

The fresh database installed all three migrations. Upgrading a PA3 fixture preserved all fields of 50 existing orders, including two cancelled orders. The previous local Start checkpoint also migrated in place. Strict OpenSpec validation, lint, typecheck, the production build and 36 unit tests passed. The combined HTTP/database suite covers F02 and F04, including retry, invalid proof, guarded access to stored photos, capacity, three failures and explicit closure.

Chrome exercised the actual Rider UI at 360 × 800 and the Dispatcher UI in a separate signed-in session. The success run previewed a photo and reloaded DELIVERED. The failure run recorded two attempts on one order, with a confirmed redispatch in between and confirmed closure at the end. The API suite separately exercises the three-failure limit.

[Rider success with photo preview](rider-proof-360x800.png) · [Rider pre-arrival failure](rider-failure-360x800.png) · [Dispatcher history after closure](dispatcher-history.png)

### PR #26 review regressions

The HTTP/PostgreSQL suite now includes two tests that hold the destination shift lock and queue a real weight edit and redispatch in each order. The first request succeeds. The other receives a field validation error for excess weight or a conflict for a stale destination. Persisted loads were 8 kg and 7 kg respectively in the 10 kg test shift.

On the 360 × 800 Rider screen, Start, confirm Abort, then press Start once on the same page. The new attempt has a different ID. On Delivery monitoring, an empty published shift has its own message. After redispatch or closure of the last outstanding failure, the pending count clears and the old row remains. Chrome also exercised Retry after a monitoring read was interrupted on an isolated database. Attempt and resolution counts were identical before and after recovery.

The feature is ready for review by Lý Huỳnh Minh Đăng. Integration into dev and the T11/T12 handoff follow team review.
