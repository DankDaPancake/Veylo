import Link from "next/link";
import { shiftForPage } from "../../../../data";
import { windowLabel } from "../../../../format";
import { StartDelivery } from "../../../../start-delivery";
import { AttemptControls } from "../../../../attempt-controls";
import { requireActiveRiderPage } from "@/lib/guides/auth";
import { readMergedStopPreview } from "@/lib/guides/runtime";
import s from "@/app/delivery.module.css";

export default async function StopPage({ params }: PageProps<"/rider/shifts/[shiftId]/stops/[stopId]">) {
  const { shiftId, stopId } = await params;
  const stopPath = `/rider/shifts/${encodeURIComponent(shiftId)}/stops/${encodeURIComponent(stopId)}`;
  const rider = await requireActiveRiderPage(stopPath);
  const { shift, stops: [stop] } = await shiftForPage(shiftId, stopId);
  if (!stop) return <>
    <h1>Stop unavailable</h1>
    <p>This stop is no longer on your published route.</p>
    <a className={s.back} href={`/rider/shifts/${encodeURIComponent(shiftId)}`}>← Refresh assigned stops</a>
  </>;
  const { order, activeAttempt } = stop;
  const guide = await readMergedStopPreview(rider, order.deliveryAddress);
  const noteHref =
    `/rider/guides/notes?address=${encodeURIComponent(order.deliveryAddress)}` +
    (guide ? `&guideId=${encodeURIComponent(guide.id)}` : "") +
    `&returnTo=${encodeURIComponent(stopPath)}`;
  return <>
    <Link className={s.back} href={`/rider/shifts/${shiftId}`}>← Assigned stops</Link>
    <p className={s.label}>Stop {stop.sequence} · {order.orderCode}</p><h1>{order.deliveryAddress}</h1>
    <details className={s.card} open={!activeAttempt}><summary>Delivery details</summary><dl>
      <dt>Recipient</dt><dd>{order.recipientName}</dd>
      <dt>Phone</dt><dd><a href={`tel:${order.recipientPhone}`}>{order.recipientPhone}</a></dd>
      <dt>Window</dt><dd>{windowLabel(order.deliveryWindowStartsAt, order.deliveryWindowEndsAt)}</dd>
      {order.note && <><dt>Order note</dt><dd>{order.note}</dd></>}
    </dl></details>
    {guide && <details className={s.card} open={!activeAttempt}><summary>Published location guide</summary><p>{guide.guidance}</p><Link className={s.back} href={`/rider/guides/${encodeURIComponent(guide.id)}?returnTo=${encodeURIComponent(stopPath)}`}>Open full guide</Link></details>}
    <p><Link className={s.back} href={noteHref}>Submit location note</Link></p>
    {stop.lastOutcome && <section className={s.card} role="status"><h2>Last attempt</h2><p>{stop.lastOutcome === "SUCCESSFUL" ? "Delivered" : stop.lastOutcome === "FAILED" ? "Failed · awaiting Dispatcher resolution" : "Aborted"}</p></section>}
    <StartDelivery key={stop.id} shiftId={shiftId} stopId={stopId} shiftVersion={shift.version} stopVersion={stop.version}
      eligible={order.eligible} activeAttempt={activeAttempt && { id: activeAttempt.id, startedAt: activeAttempt.startedAt.toISOString(), arrivedAt: activeAttempt.arrivedAt?.toISOString() ?? null, state: activeAttempt.state }} />
    {activeAttempt && <AttemptControls key={activeAttempt.id} id={activeAttempt.id} arrived={activeAttempt.state === "ARRIVED"} />}
  </>;
}
