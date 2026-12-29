import { withRider } from "@/lib/rider/http";
import { recordEvent } from "@/lib/delivery/events";
import { maxPhotoBytes } from "@/lib/delivery/rules";
import { DeliveryError } from "@/lib/delivery/error";

async function eventForm(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (!type.startsWith("multipart/form-data;") || !request.body)
    throw new DeliveryError(415, "Submit a multipart delivery action.");
  const limit = maxPhotoBytes + 65536;
  const reader = request.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new DeliveryError(413, "The photo exceeds 5 MB.");
    }
    chunks.push(new Uint8Array(value));
  }
  try {
    return await new Response(new Blob(chunks), { headers: { "Content-Type": type } }).formData();
  } catch {
    throw new DeliveryError(400, "Invalid form data.");
  }
}

export function POST(request: Request, context: RouteContext<"/api/rider/attempts/[id]">) {
  return withRider(request, async (rider) => {
    const attempt = await recordEvent(rider, (await context.params).id, await eventForm(request));
    return Response.json({ attempt });
  });
}
