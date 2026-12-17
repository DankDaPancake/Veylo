import Link from "next/link";
import { shiftForPage } from "../../data";
import { windowLabel } from "../../format";
import s from "@/app/delivery.module.css";

export default async function ShiftPage({ params }: PageProps<"/rider/shifts/[shiftId]">) {
  const { shiftId } = await params;
  const { shift, stops } = await shiftForPage(shiftId);
  return <>
    <Link className={s.back} href="/rider">← My shifts</Link>
    <p className={s.label}>Published shift</p><h1>{shift.hub.name}</h1>
    <p className={s.subtitle}>{windowLabel(shift.startsAt, shift.endsAt)}</p>
    <h2>Assigned stops ({stops.length})</h2>
    {stops.length > 0 && stops.every(stop => !stop.order.eligible && !stop.activeAttempt) &&
      <p>No eligible stops remain on this shift.</p>}
    {stops.length ? <ol className={s.list}>{stops.map(stop => <li key={stop.id}>
      <Link className={s.row} href={`/rider/shifts/${shift.id}/stops/${stop.id}`}>
        <span className={s.sequence}>{stop.sequence}</span>
        <span className={s.grow}><strong>{stop.order.deliveryAddress}</strong><small>{stop.order.orderCode} · {stop.activeAttempt ? "In progress" : stop.order.eligible ? "Ready to start" : "Unavailable"}</small></span>
        <span aria-hidden="true">→</span>
      </Link></li>)}</ol> : <p>No assigned stops on this shift.</p>}
  </>;
}
