import { requireActiveDispatcherPage } from "@/lib/guides/auth";
import { ensureOperatingHubSeeded, getPhase1GuideService } from "@/lib/guides/runtime";
import { ReviewWorkspace } from "./review-workspace";

export default async function DispatchGuidesPage() {
  const dispatcher = await requireActiveDispatcherPage("/dispatch/guides");
  await ensureOperatingHubSeeded(dispatcher.hubId);
  const service = await getPhase1GuideService();
  const initialData = await service.getReviewQueue(dispatcher);

  return <ReviewWorkspace initialData={initialData} />;
}
