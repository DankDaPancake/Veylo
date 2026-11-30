import Link from "next/link";
import { monitoring } from "@/lib/delivery/dispatch";
import { dispatcher } from "./access";
import { windowLabel } from "../rider/format";
import s from "@/app/delivery.module.css";

export default async function MonitoringPage() {
  const { hubId } = await dispatcher("/dispatch");
  const shifts = await monitoring(hubId);
  return (
    <>
      <p className={s.label}>Dispatcher workspace</p>
      <h1>Delivery monitoring</h1>
      {!shifts.length && <p>No published shifts in this hub.</p>}
      {shifts.map((shift) => (
        <section key={shift.id} className={s.card}>
          <h2>
            {shift.rider.name} · {shift.id}
          </h2>
          <p>{windowLabel(shift.startsAt, shift.endsAt)}</p>
          <p>
            {shift.stops.filter((s) => ["SUCCESSFUL", "FAILED"].includes(s.attempts[0]?.state)).length}{" "}
            of {shift.stops.length} stops have a recorded outcome
          </p>
          <ul className={s.list}>
            {shift.stops.map((stop) => (
              <li key={stop.id}>
                <Link className={s.row} href={"/dispatch/" + encodeURIComponent(stop.orderId)}>
                  <span>
                    <strong>{stop.order.order_code}</strong>
                    <small>
                      Order {stop.order.status} · {stop.attempts[0]?.state ?? "No attempt"}
                      {stop.releasedAt ? " · Released" : ""}
                    </small>
                  </span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
