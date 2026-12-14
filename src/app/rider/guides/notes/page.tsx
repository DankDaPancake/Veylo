import { requireActiveRiderPage } from "@/lib/guides/auth";
import { sanitizeRiderReturnTo } from "@/lib/guides/validation";
import { NoteForm } from "./note-form";
import s from "@/app/delivery.module.css";

type PageProps = {
  searchParams: Promise<{
    address?: string | string[];
    guideId?: string | string[];
    returnTo?: string | string[];
  }>;
};

export default async function RiderSubmitNotePage({ searchParams }: PageProps) {
  const resolved = await searchParams;
  const initialAddress = (Array.isArray(resolved.address) ? resolved.address[0] : resolved.address) ?? "";
  const rawGuideId = (Array.isArray(resolved.guideId) ? resolved.guideId[0] : resolved.guideId) ?? "";
  const initialSourceGuideId = rawGuideId.trim() || null;
  const rawReturnTo = Array.isArray(resolved.returnTo) ? resolved.returnTo[0] : resolved.returnTo;
  const returnTo = sanitizeRiderReturnTo(rawReturnTo, "/rider/guides");

  const qs = new URLSearchParams();
  if (initialAddress) qs.set("address", initialAddress);
  if (initialSourceGuideId) qs.set("guideId", initialSourceGuideId);
  if (rawReturnTo) qs.set("returnTo", returnTo);
  const currentPath = qs.toString() ? `/rider/guides/notes?${qs.toString()}` : "/rider/guides/notes";

  const rider = await requireActiveRiderPage(currentPath);

  return (
    <>
      <p className={s.label}>UC16 · Field observation</p>
      <h1>Submit location note</h1>
      <p className={s.subtitle}>
        Save an informal observation for Dispatcher review. Your raw note is preserved before any AI drafting.
      </p>
      <NoteForm
        userId={rider.userId}
        initialAddress={initialAddress}
        initialSourceGuideId={initialSourceGuideId}
        returnTo={returnTo}
        currentPath={currentPath}
      />
    </>
  );
}
