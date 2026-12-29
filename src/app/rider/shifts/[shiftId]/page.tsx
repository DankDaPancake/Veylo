import Link from "next/link";
import { shiftForPage } from "../../data";
import { clock, windowLabel } from "../../format";
import s from "@/app/delivery.module.css";

export default async function ShiftPage({ params }: PageProps<"/rider/shifts/[shiftId]">) {
  const { shiftId } = await params;
  const { shift, stops, recommendation } = await shiftForPage(shiftId);
  const rankedIds = new Set(recommendation?.ranked.map(item => item.stopId));
  const suggestion = recommendation?.ranked[0];
  const reason = recommendation?.reason;
  const compared = stops.find(stop => stop.id === reason?.comparedStopId);
  const label = reason ? ({
    ONLY_ELIGIBLE: "Only eligible stop",
    WINDOW_GROUP: suggestion?.windowGroup === "OVERDUE" ? "Earliest missed window" : "Window available before missing or overdue windows",
    WINDOW_END: suggestion?.windowGroup === "OVERDUE" ? "Earliest missed window" : "Earliest closing window",
    PRIORITY: "Higher priority among stops with tied windows",
    DISTANCE: "Closest estimated straight-line distance among tied windows and priority",
    DISTANCE_AVAILABLE: "Known distance before unavailable distance",
    SEQUENCE: "Earlier published sequence after tied ranking signals",
    STOP_ID: "Stable stop ID after tied ranking signals",
  } as const)[reason.code] : null;
  return <>
    <Link className={s.back} href="/rider">← My shifts</Link>
    <p className={s.label}>Published shift</p><h1>{shift.hub.name}</h1>
    <p className={s.subtitle}>{windowLabel(shift.startsAt, shift.endsAt)}</p>
    <h2>Assigned stops ({stops.length})</h2>
    {stops.length > 0 && recommendation !== null && !suggestion && <p>{stops.some(stop => stop.activeAttempt) ? "No eligible stops remain; in-progress work is still available below." : "No eligible stops remain on this shift."}</p>}
    {stops.length > 0 && recommendation === null && <p>Next-stop recommendation is unavailable. You can still open any assigned stop below.</p>}
    {stops.length ? <ol className={s.list}>{stops.map(stop => <li key={stop.id}>
      <Link className={s.row} href={`/rider/shifts/${shift.id}/stops/${stop.id}`}>
        <span className={s.sequence}>{stop.sequence}</span>
        <span className={s.grow}><strong>{stop.order.deliveryAddress}</strong><small>{stop.order.orderCode} · {stop.activeAttempt ? "In progress" : recommendation === null ? (stop.order.eligible ? "Open stop" : "Unavailable") : rankedIds.has(stop.id) ? "Ready to start" : "Unavailable"}{stop.id === suggestion?.stopId ? " · Suggested" : ""}</small></span>
        <span aria-hidden="true">→</span>
      </Link>{suggestion && stop.id === suggestion.stopId && reason && <details><summary className="min-h-[44px]">View reason</summary>
        <p>{label}{suggestion.windowEndMs !== null ? ` · Closes ${clock(new Date(suggestion.windowEndMs))}` : ""}{suggestion.distanceMeters !== null ? ` · Estimated ${Math.round(suggestion.distanceMeters)} m straight-line distance` : ""}.</p>
        {compared && <p>Compared with next-ranked stop #{compared.sequence} ({compared.order.orderCode}).</p>}
        {reason.missing.includes("WINDOW") && <p>Delivery window unavailable for this comparison.</p>}
        {reason.missing.includes("DISTANCE") && <p>Distance unavailable for this comparison.</p>}
        {recommendation.referenceSource === "COMPLETED_ATTEMPT" && <p>Distance estimate uses the last completed delivery attempt location, based on the delivery address; it is not live GPS.</p>}
        {recommendation.referenceSource === "UNAVAILABLE" && <p>No completed-attempt or configured hub reference location is available.</p>}
      </details>}</li>)}</ol> : <p>No assigned stops on this shift.</p>}
  </>;
}
