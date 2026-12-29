import Link from "next/link";
import { forbidden } from "next/navigation";
import { orderHistory } from "@/lib/delivery/dispatch";
import { DeliveryError } from "@/lib/delivery/error";
import { dispatcher } from "../access";
import { ResolutionForm } from "../resolution-form";
import { clock, day } from "../../rider/format";
import s from "@/app/delivery.module.css";

function timestamp(value: Date) {
  return day(value) + " · " + clock(value);
}
export default async function HistoryPage({ params }: PageProps<"/dispatch/[orderId]">) {
  const { orderId } = await params;
  const { hubId } = await dispatcher("/dispatch/" + encodeURIComponent(orderId));
  const { order, attempts, unresolved, failures, destinations } = await orderHistory(
    hubId,
    orderId,
  ).catch((e) => {
    if (e instanceof DeliveryError && e.status === 403) forbidden();
    throw e;
  });
  return (
    <>
      <Link className={s.back} href="/dispatch">
        ← Delivery monitoring
      </Link>
      <h1>{order.order_code}</h1>
      <p>
        Order {order.status} · {failures} failed attempts
      </p>
      {unresolved && (
        <ResolutionForm
          key={unresolved.id}
          attemptId={unresolved.id}
          destinations={destinations}
          failures={failures}
        />
      )}
      <h2>Attempt history</h2>
      {!attempts.length && <p>No attempts yet.</p>}
      <ol>
        {attempts.map((a, index) => (
          <li className={s.card} key={a.id}>
            <h2>
              Attempt {index + 1} · {a.state}
            </h2>
            <p>
              {a.rider.name} · {a.shiftId}
            </p>
            <p>Started {timestamp(a.startedAt)}</p>
            {a.arrivedAt && <p>Arrived {timestamp(a.arrivedAt)}</p>}
            {a.finishedAt && <p>Finished {timestamp(a.finishedAt)}</p>}
            {a.failureReason && (
              <p>
                Reason: {a.failureReason.replaceAll("_", " ").toLowerCase()}
                {a.failureComment && " · " + a.failureComment}
              </p>
            )}
            {a.proof && <a href={"/api/dispatch/proof/" + a.id}>View delivery photo</a>}
            {a.resolution && (
              <p>
                {a.resolution.decision === "REDISPATCH"
                  ? "Redispatched to " + a.resolution.destinationStop?.shiftId
                  : "Closed: " + a.resolution.reason}
                {" · " + a.resolution.dispatcher.name + " · " + timestamp(a.resolution.decidedAt)}
              </p>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}
