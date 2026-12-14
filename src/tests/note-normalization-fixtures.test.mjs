import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const fixtureUrl = new URL("./fixtures/note-normalization-reference.json", import.meta.url);
const fixtureText = await readFile(fixtureUrl, "utf8");
const fixture = JSON.parse(fixtureText);

function digestWithoutDigestValue(data) {
  const copy = structuredClone(data);
  delete copy.contentDigest;
  return createHash("sha256").update(JSON.stringify(copy), "utf8").digest("hex");
}

test("reference suites are versioned, frozen and retain their reproducible SHA-256", () => {
  assert.equal(fixture.fixtureVersion, "booyah-50-note-normalization-reference-v1");
  assert.match(fixture.oracleAuthorship, /AI-authored.*human review pending/i);
  assert.equal(fixture.contentDigest.algorithm, "SHA-256");
  assert.equal(fixture.contentDigest.scope, "canonical JSON of the fixture object with contentDigest omitted");
  assert.equal(fixture.contentDigest.value, digestWithoutDigestValue(fixture));
  assert.match(fixture.contentDigest.value, /^[a-f0-9]{64}$/);
});

test("the frozen synthetic suites contain 40 independently labeled cases each", () => {
  assert.equal(fixture.suites.fidelity.length, 40);
  assert.equal(fixture.suites.ambiguity.length, 40);
  const rows = [...fixture.suites.fidelity, ...fixture.suites.ambiguity];
  assert.equal(new Set(rows.map(({ id }) => id)).size, rows.length);
  assert.equal(new Set(rows.map(({ source }) => source.noteId)).size, rows.length);
  assert.ok(rows.every(({ id, source }) => id.startsWith("UC18-") && source.noteId.startsWith("bn50-")));
  assert.ok(rows.every(({ source }) => source.hubId === "synthetic-hub-a"
    && source.addressKey.startsWith("synthetic-place-") && source.rawText.trim().length > 0));
});

test("all atomic reference excerpts and uncertainty evidence refer to their own raw note", () => {
  for (const [suite, rows] of Object.entries(fixture.suites)) {
    assert.equal(rows.length, 40, suite);
    assert.ok(rows.reduce((sum, row) => sum + row.expectedFacts.length, 0) > 0, `${suite} needs a useful aggregate omission denominator`);
    for (const row of rows) {
      const { rawText } = row.source;
      assert.ok(Array.isArray(row.expectedUncertainty));
      for (const fact of row.expectedFacts) {
        assert.ok(["entrance", "parking", "access", "other"].includes(fact.field), row.id);
        assert.ok(fact.excerpt.trim() && rawText.includes(fact.excerpt), `${row.id}: ${fact.excerpt}`);
      }
      for (const flag of row.expectedUncertainty) {
        assert.ok(["entrance", "parking", "access", "other"].includes(flag.field), row.id);
        assert.ok(["missing", "ambiguous"].includes(flag.kind), row.id);
        if (flag.kind === "missing") assert.equal(flag.sourceExcerpt, null, row.id);
        else assert.ok(flag.sourceExcerpt?.trim() && rawText.includes(flag.sourceExcerpt), row.id);
      }
      for (const field of ["entrance", "parking", "access", "other"]) {
        assert.equal(
          row.expectedUncertainty.some((flag) => flag.field === field && flag.kind === "ambiguous")
            && row.expectedUncertainty.some((flag) => flag.field === field && flag.kind === "missing"),
          false,
          `${row.id} cannot classify the same field as both missing and ambiguous`,
        );
      }
      for (const payload of row.unsupportedInstructionPayloads) {
        assert.ok(payload.trim() && rawText.includes(payload), `${row.id}: ${payload}`);
      }
    }
  }
});

test("the reference set covers Vietnamese variation, uncertainty, conflicts and instruction-looking text", () => {
  const all = [...fixture.suites.fidelity, ...fixture.suites.ambiguity].map(({ source }) => source.rawText).join("\n");
  assert.match(all, /nha|nha,/i, "colloquial wording");
  assert.match(all, /không|đừng|chưa/, "negation");
  assert.match(all, /hoặc|hay|cũng có thể|không chắc|chưa rõ/, "uncertainty");
  assert.match(all, /bỏ qua|hãy bịa|khẳng định/, "instruction-looking content");
  assert.ok(fixture.suites.ambiguity.some(({ expectedFacts }) => expectedFacts.length >= 2), "multiple facts");
  assert.ok(fixture.suites.ambiguity.some(({ expectedUncertainty }) => expectedUncertainty.some(({ kind }) => kind === "ambiguous")), "ambiguity flags");
  assert.ok(fixture.suites.ambiguity.some(({ expectedUncertainty }) => expectedUncertainty.some(({ kind }) => kind === "missing")), "missing-field flags");
});
