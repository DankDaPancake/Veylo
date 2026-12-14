import { readHub, saveHub } from "@/lib/admin/hub";
import { handle } from "../handle";

export function GET(request: Request) {
  return handle(request, readHub);
}
export function PATCH(request: Request) {
  return handle(request, saveHub);
}
