import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { failureIssue, maxPhotoBytes } from "../lib/delivery/rules.ts";
import { readProof } from "../lib/delivery/photo.ts";

test("failure reason and comment depend on arrival", () => {
  assert.ok(failureIssue(true, "OTHER", "  "));
  assert.ok(failureIssue(false, "OTHER", "details"));
  assert.ok(failureIssue(false, "UNSAFE_ACCESS", ""));
  assert.equal(failureIssue(false, "WRONG_OR_UNLOCATABLE_ADDRESS", "No such number"), null);
  assert.equal(failureIssue(true, "REFUSED", ""), null);
});
test("proof validation checks byte limit, media type and readable image data", async () => {
  for (const format of ["jpeg", "png"]) {
    const buffer = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#008877" } })
      [format]()
      .toBuffer();
    const file = new File([buffer], "pod", { type: "image/" + format });
    assert.deepEqual(Buffer.from((await readProof(file)).bytes), buffer);
    await assert.rejects(
      readProof(new File([buffer.subarray(0, 24)], "broken", { type: file.type })),
      /unreadable/,
    );
    await assert.rejects(
      readProof(new File([buffer], "wrong", { type: format === "jpeg" ? "image/png" : "image/jpeg" })),
      /unreadable/,
    );
  }
  await assert.rejects(
    readProof(new File([new Uint8Array(maxPhotoBytes + 1)], "big", { type: "image/png" })),
    /5 MB/,
  );
  const jpeg = await sharp({ create: { width: 8, height: 8, channels: 3, background: "white" } })
    .jpeg()
    .toBuffer();
  const exact = new File([jpeg, new Uint8Array(maxPhotoBytes - jpeg.byteLength)], "boundary.jpg", {
    type: "image/jpeg",
  });
  assert.equal((await readProof(exact)).bytes.length, maxPhotoBytes);
  await assert.rejects(readProof(null), /Select/);
});
