import { readHub } from "@/lib/admin/hub";
import { adminWorkspace } from "../workspace";
import { HubForm } from "./hub-form";

export const metadata = { title: "Hub settings · Veylo" };

export default async function HubPage() {
  return adminWorkspace("hub", async () => <HubForm hub={await readHub()} />);
}
