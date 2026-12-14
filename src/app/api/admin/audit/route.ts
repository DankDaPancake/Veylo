import { listAudit } from "@/lib/admin/audit";
import { handle, json } from "../handle";

export function GET(request: Request) {
  return handle(request, async () => {
    const { rows, next } = await listAudit(new URL(request.url).searchParams);
    return json(rows, 200, next ? { Link: `</api/admin/audit?${next}>; rel="next"` } : undefined);
  });
}
