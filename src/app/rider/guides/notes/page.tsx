import { requireActiveRiderPage } from "@/lib/guides/auth";
import { sanitizeRiderReturnTo } from "@/lib/guides/validation";
import { NoteForm } from "./note-form";
import s from "@/app/delivery.module.css";

type PageProps = {
  searchParams: Promise<{ address?: string | string[]; returnTo?: string | string[] }>;
};

export default async function RiderSubmitNotePage({ searchParams }: PageProps) {
  await requireActiveRiderPage("/rider/guides/notes");
  const resolved = await searchParams;
  const initialAddress = (Array.isArray(resolved.address) ? resolved.address[0] : resolved.address) ?? "";
  const rawReturnTo = Array.isArray(resolved.returnTo) ? resolved.returnTo[0] : resolved.returnTo;
  const returnTo = sanitizeRiderReturnTo(rawReturnTo, "/rider/guides");

  return (
    <>
      <p className={s.label}>UC16 · Field observation</p>
      <h1>Submit location note</h1>
      <p className={s.subtitle}>
        Save an informal observation for Dispatcher review. Your raw note is preserved before any AI drafting.
      </p>
      <NoteForm initialAddress={initialAddress} returnTo={returnTo} />
    </>
  );
}
