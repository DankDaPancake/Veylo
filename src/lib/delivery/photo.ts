import sharp from "sharp";
import { createHash } from "node:crypto";
import { DeliveryError } from "./error.ts";
import { maxPhotoBytes } from "./rules.ts";

export async function readProof(file: FormDataEntryValue | null) {
  if (!file || typeof file === "string" || !file.size)
    throw new DeliveryError(400, "Select a delivery photo.");
  if (file.size > maxPhotoBytes) throw new DeliveryError(413, "The photo exceeds 5 MB.");
  if (!["image/jpeg", "image/png"].includes(file.type))
    throw new DeliveryError(400, "Select a JPEG or PNG photo.");
  const bytes = Buffer.from(await file.arrayBuffer());
  try {
    const decoder = sharp(bytes, { failOn: "warning" });
    const metadata = await decoder.metadata();
    if (metadata.format !== (file.type === "image/png" ? "png" : "jpeg"))
      throw new Error("Format mismatch");
    // Force a full pixel decode. A valid header alone does not establish readability.
    await decoder.stats();
  } catch {
    throw new DeliveryError(400, "The photo is unreadable or does not match its JPEG/PNG type.");
  }
  return {
    bytes: new Uint8Array(bytes),
    mediaType: file.type,
    digest: createHash("sha256").update(bytes).digest("hex"),
  };
}
