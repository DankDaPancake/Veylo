"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type { RiderPublishedGuideView } from "@/lib/guides/types";
import s from "@/app/delivery.module.css";

type Props = {
  initialQuery: string;
  initialGuides: RiderPublishedGuideView[];
};

export function GuidesSearch({ initialQuery, initialGuides }: Props) {
  const [query, setQuery] = useState(initialQuery);
  const [guides, setGuides] = useState<RiderPublishedGuideView[]>(initialGuides);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [unauthenticated, setUnauthenticated] = useState(false);

  async function runSearch(nextQuery: string) {
    setLoading(true);
    setError("");
    setUnauthenticated(false);
    try {
      const qs = nextQuery.trim() ? `?q=${encodeURIComponent(nextQuery.trim())}` : "";
      const response = await fetch(`/api/rider/guides${qs}`, { cache: "no-store" });
      const payload = (await response.json().catch(() => ({}))) as {
        guides?: RiderPublishedGuideView[];
        code?: string;
        errors?: Array<{ message?: string }>;
      };
      if (response.status === 401) {
        setUnauthenticated(true);
        setError("Your session expired. Sign in again to search published guides.");
        return;
      }
      if (!response.ok) {
        setError(payload.errors?.[0]?.message ?? "Unable to search published guides right now.");
        return;
      }
      setGuides(Array.isArray(payload.guides) ? payload.guides : []);
    } catch {
      setError("Network error while loading published guides. Retry your search.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void runSearch(query);
  }

  return (
    <div data-screen-id="S15-01">
      <form className={`${s.card} ${s.controls}`} onSubmit={handleSubmit} role="search" aria-label="Search location guides">
        <label>
          <span>Search location or access tip</span>
          <input
            type="search"
            name="q"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="e.g. Atrium A or cổng phía đông"
            maxLength={120}
          />
        </label>
        <button type="submit" className="primary" disabled={loading}>
          {loading ? "Searching…" : "Search guides"}
        </button>
      </form>

      <div className="my-2 flex flex-wrap gap-4">
        <Link className={s.back} href="/rider/guides/notes">
          Submit location note
        </Link>
        <Link className={s.back} href="/rider">
          ← My shifts
        </Link>
      </div>

      {error && (
        <section className={s.card} role="alert">
          <p>{error}</p>
          {unauthenticated && (
            <Link className={s.back} href="/sign-in?next=%2Frider%2Fguides">
              Sign in
            </Link>
          )}
        </section>
      )}

      {!error && guides.length === 0 && (
        <section className={s.card} role="status" data-screen-id="S15-03">
          <h2>No matching published guides</h2>
          <p>
            Only approved, published location guides in your hub appear here. Unpublished drafts and other hubs are
            excluded.
          </p>
        </section>
      )}

      {!error && guides.length > 0 && (
        <ul className={s.list} aria-label="Published hub guides">
          {guides.map((guide) => (
            <li key={guide.id}>
              <Link
                className={s.row}
                href={`/rider/guides/${encodeURIComponent(guide.id)}?returnTo=${encodeURIComponent("/rider/guides")}`}
              >
                <span className={s.grow}>
                  <strong>{guide.location}</strong>
                  <small>
                    v{guide.version} · {guide.guidance}
                  </small>
                </span>
                <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
