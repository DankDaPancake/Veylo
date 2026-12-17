import assert from "node:assert/strict";
import test from "node:test";
import { parseStartInput } from "../lib/rider/start-input.ts";
import t05 from "../../docs/test/pa4-fixtures/f03-f04-contract-v0.1.json" with { type: "json" };

test("Start accepts T05 observed versions and operation key", () => {
  const { stopId, ...input } = t05.start.request;
  assert.ok(stopId);
  assert.deepEqual(parseStartInput(t05.start.request), input);
});

test("Start rejects invalid versions, missing keys and unbounded keys", () => {
  for (const body of [null, {}, [], ...[
    { expectedStopVersion: -1 }, { expectedShiftVersion: "3" }, { expectedShiftVersion: 1.5 },
    { clientRequestId: "" }, { clientRequestId: "a".repeat(129) }, { clientRequestId: "\u0000bad" },
  ].map(change => ({ ...t05.start.request, ...change }))]) {
    assert.throws(() => parseStartInput(body), { message: "INVALID_START" });
  }
});
