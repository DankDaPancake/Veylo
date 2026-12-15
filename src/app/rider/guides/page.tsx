import { requireActiveRiderPage } from "@/lib/guides/auth";
import { readMergedRiderGuides } from "@/lib/guides/runtime";
import { validateSearchQuery } from "@/lib/guides/validation";
import { GuidesSearch } from "./guides-search";
import s from "@/app/delivery.module.css";

type PageProps = {
  searchParams: Promise<{ q?: string | string[] }>;
};

export default async function RiderGuidesPage({ searchParams }: PageProps) {
  const rider = await requireActiveRiderPage("/rider/guides");
  const resolved = await searchParams;
  const rawQ = Array.isArray(resolved.q) ? resolved.q[0] ?? "" : resolved.q ?? "";
  let safeQuery = "";
  try {
    safeQuery = validateSearchQuery(rawQ);
  } catch {
    safeQuery = "";
  }
  const guides = await readMergedRiderGuides(rider, safeQuery);

  return (
    <>
      <p className={s.label}>Hub location library · Off-shift ready</p>
      <h1>Location guides</h1>
      <p className={s.subtitle}>
        Search approved building entrances, parking spots, and reception instructions for your hub.
      </p>
      <GuidesSearch initialQuery={safeQuery} initialGuides={guides} />
    </>
  );
}
