import { changeAccount, createAccount, listAccounts } from "@/lib/admin/accounts";
import { parseAccount } from "@/lib/admin/policy";
import { handle } from "../handle";

export function GET(request: Request) {
  return handle(request, listAccounts);
}
export function POST(request: Request) {
  return handle(request, (actor, body) => createAccount(actor, parseAccount(body, "create")));
}
export function PATCH(request: Request) {
  return handle(request, (actor, body) => changeAccount(actor, parseAccount(body, "change")));
}
