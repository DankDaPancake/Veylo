import { listAccounts } from "@/lib/admin/accounts";
import { adminWorkspace } from "../workspace";
import { StaffDirectory } from "./staff-directory";

export const metadata = { title: "Staff accounts · Veylo" };

export default function AccountsPage() {
  return adminWorkspace("accounts", async actorId => <StaffDirectory directory={await listAccounts(actorId)} />);
}
