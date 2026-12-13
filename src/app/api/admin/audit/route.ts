import { listAudit } from "@/lib/admin/audit";
import { handle } from "../handle";

export function GET(request: Request) {
  return handle(request, () => listAudit(new URL(request.url).searchParams));
}
