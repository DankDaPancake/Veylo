import Link from "next/link";
import { requireActiveRiderPage } from "@/lib/guides/auth";
import { readMergedRiderGuideById } from "@/lib/guides/runtime";
import { decodeGuideIdRouteParam, GuideError, sanitizeRiderReturnTo } from "@/lib/guides/validation";
import type { RiderPublishedGuideView } from "@/lib/guides/types";
import s from "@/app/delivery.module.css";

type PageProps = {
  params: Promise<{ guideId: string }>;
  searchParams: Promise<{ returnTo?: string | string[] }>;
};

export default async function RiderGuideDetailPage({ params, searchParams }: PageProps) {
  const { guideId: rawGuideId } = await params;
  const guideId = decodeGuideIdRouteParam(rawGuideId);
  const resolvedSearch = await searchParams;
  const rawReturnTo = Array.isArray(resolvedSearch.returnTo)
    ? resolvedSearch.returnTo[0]
    : resolvedSearch.returnTo;
  const returnTo = sanitizeRiderReturnTo(rawReturnTo, "/rider/guides");

  const detailPath = `/rider/guides/${encodeURIComponent(guideId)}`;
  const authNextPath = rawReturnTo ? `${detailPath}?returnTo=${encodeURIComponent(returnTo)}` : detailPath;
  const rider = await requireActiveRiderPage(authNextPath);

  let guide: RiderPublishedGuideView | null = null;
  try {
    guide = await readMergedRiderGuideById(rider, guideId);
  } catch (error) {
    if (!(error instanceof GuideError && (error.status === 404 || error.status === 400))) {
      throw error;
    }
  }

  if (!guide) {
    return (
      <section data-screen-id="S15-05">
        <Link className={s.back} href={returnTo}>
          ← Back
        </Link>
        <p className={s.label}>Location guide</p>
        <h1>Guide unavailable</h1>
        <section className={s.card} role="status">
          <p>This location guide is not published for your hub.</p>
          <Link className={s.back} href="/rider/guides">
            Browse hub location guides
          </Link>
        </section>
      </section>
    );
  }

  return (
    <section data-screen-id={guide.superseded ? "S15-04" : "S15-02"}>
      <Link className={s.back} href={returnTo}>
        ← Back
      </Link>
      <p className={s.label}>Published location guide · v{guide.version}</p>
      <h1>{guide.location}</h1>

      {guide.superseded && (
        <section className={s.started} role="status">
          <p className={s.label}>Updated guide</p>
          <p>
            Version {guide.supersededFromVersion} has been superseded. Showing current published version v{guide.version}.
          </p>
        </section>
      )}

      <section className={s.card}>
        <h2>{guide.title}</h2>
        <p className="mt-2 whitespace-pre-wrap">{guide.guidance}</p>
        <dl>
          <dt>Address key</dt>
          <dd>{guide.addressKey}</dd>
          <dt>Version</dt>
          <dd>v{guide.version}</dd>
          <dt>Published</dt>
          <dd>{guide.publishedAt.slice(0, 10)}</dd>
        </dl>
      </section>

      <div className="flex flex-wrap gap-4">
        <Link
          className={s.back}
          href={`/rider/guides/notes?address=${encodeURIComponent(guide.location)}&guideId=${encodeURIComponent(guide.id)}&returnTo=${encodeURIComponent(returnTo)}`}
        >
          Submit location note
        </Link>
        <Link className={s.back} href="/rider/guides">
          All hub guides
        </Link>
      </div>
    </section>
  );
}
