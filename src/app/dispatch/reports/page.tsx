import Link from "next/link";
import { forbidden } from "next/navigation";
import { dispatcher } from "../access";
import { localInput } from "@/lib/orders/validation";
import { failureReasons } from "@/lib/delivery/rules";
import { parseReportFilters, type ReportSearch } from "@/lib/reports/filters";
import { readShiftRiderReport } from "@/lib/reports/read";
import type { ShiftRiderReport } from "@/lib/reports/metrics";
import s from "./reports.module.css";

const route = "/dispatch/reports";
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const percent = (value: number | null) => value === null ? "—" : number.format(value) + "%";
const minutes = (value: number | null) => value === null ? "—" : number.format(value) + " min";
const reasonName = (code: string) => Object.hasOwn(failureReasons, code)
  ? failureReasons[code as keyof typeof failureReasons]
  : code;

function shiftLabel(shift: { id: string; startsAt: Date; rider: { name: string } }) {
  return [localInput(shift.startsAt), shift.rider.name, shift.id].join(" · ");
}

function ReportResults({ data }: { data: ShiftRiderReport }) {
  const { orders, attempts, riders, shifts } = data;
  const empty = !orders.total && !riders.length && !shifts.length;
  return (
    <>
      {empty && <p className={s.notice} role="status">No matching activity or published shifts in this scope.</p>}
      <div className={s.summary}>
        <section className={s.card} aria-labelledby="order-outcomes">
          <h2 id="order-outcomes">Order outcomes</h2>
          <dl className={s.metricList}>
            <div><dt>Orders started</dt><dd>{orders.total}</dd></div>
            <div><dt>Delivered</dt><dd>{orders.delivered}</dd></div>
            <div><dt>Terminal failure</dt><dd>{orders.closed}</dd></div>
            <div><dt>Open</dt><dd>{orders.open}</dd></div>
            <div><dt>Order success</dt><dd>{percent(orders.successRate)}</dd></div>
            <div><dt>Order closure</dt><dd>{percent(orders.closureRate)}</dd></div>
          </dl>
        </section>
        <section className={s.card} aria-labelledby="attempt-outcomes">
          <h2 id="attempt-outcomes">Delivery attempts</h2>
          <dl className={s.metricList}>
            <div><dt>Successful</dt><dd>{attempts.successful}</dd></div>
            <div><dt>Failed</dt><dd>{attempts.failed}</dd></div>
            <div><dt>Active at cutoff</dt><dd>{attempts.active}</dd></div>
            <div><dt>Aborted</dt><dd>{attempts.aborted}</dd></div>
            <div><dt>Attempt success</dt><dd>{percent(attempts.successRate)}</dd></div>
            <div><dt>Average duration</dt><dd>{minutes(attempts.averageMinutes)}</dd></div>
          </dl>
          <p className={s.note}>Duration samples: {attempts.validDurations} included, {attempts.invalidDuration} invalid.</p>
          {attempts.missingOutcome > 0 && <p className={s.notice}>{attempts.missingOutcome} recorded outcomes have no usable finish time.</p>}
        </section>
        <section className={s.card} aria-labelledby="failure-causes">
          <h2 id="failure-causes">Failure causes</h2>
          {attempts.failureReasons.length ? (
            <dl className={s.metricList}>
              {attempts.failureReasons.map(({ reason, count }) =>
                <div key={reason}><dt>{reasonName(reason)}</dt><dd>{count}</dd></div>)}
            </dl>
          ) : <p className={s.note}>{attempts.failed ? "No coded reasons for these failures." : "No failed attempts in this scope."}</p>}
          {attempts.missingReason > 0 && <p className={s.note}>Missing reason: {attempts.missingReason}.</p>}
        </section>
      </div>

      <section className={s.card} aria-labelledby="shift-progress">
        <h2 id="shift-progress">Shift progress</h2>
        {shifts.length ? (
          <div className={s.scroll} tabIndex={0} role="region" aria-label="Shift progress table">
            <table className={s.table}>
              <thead><tr><th scope="col">Shift</th><th scope="col">Rider</th><th scope="col">Worked</th><th scope="col">Assigned</th><th scope="col">Progress</th></tr></thead>
              <tbody>{shifts.map(shift => (
                <tr key={shift.id}>
                  <th scope="row"><time dateTime={shift.startsAt.toISOString()}>{localInput(shift.startsAt)}</time><small>{shift.id}</small></th>
                  <td>{shift.riderName}</td>
                  <td>{shift.worked}</td>
                  <td>{shift.assigned ?? "—"}{shift.unknown > 0 && <small>{shift.knownAssigned} known · {shift.unknown} uncertain</small>}</td>
                  <td>{percent(shift.rate)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className={s.note}>No overlapping published shifts.</p>}
        {shifts.some(shift => shift.unknown > 0) &&
          <p className={s.notice}>Historical progress is unavailable for shifts with unknown assignment times. Worked counts use recorded outcomes.</p>}
      </section>

      <section className={s.card} aria-labelledby="rider-performance">
        <h2 id="rider-performance">Rider performance</h2>
        {riders.length ? (
          <div className={s.scroll} tabIndex={0} role="region" aria-label="Rider performance table">
            <table className={s.table}>
              <thead><tr><th scope="col">Rider</th><th scope="col">Successful</th><th scope="col">Failed</th><th scope="col">Active</th><th scope="col">Aborted</th><th scope="col">Missing finish</th><th scope="col">Success rate</th><th scope="col">Avg. duration</th></tr></thead>
              <tbody>{riders.map(rider => (
                <tr key={rider.id}>
                  <th scope="row">{rider.name}</th>
                  <td>{rider.attempts.successful}</td><td>{rider.attempts.failed}</td>
                  <td>{rider.attempts.active}</td><td>{rider.attempts.aborted}</td>
                  <td>{rider.attempts.missingOutcome}</td>
                  <td>{percent(rider.attempts.successRate)}</td><td>{minutes(rider.attempts.averageMinutes)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className={s.note}>No Rider attempt activity in this scope.</p>}
      </section>

      <details className={s.card}>
        <summary>Metric definitions</summary>
        <ul className={s.definitions}>
          <li>Orders enter once, at their first valid Start. A delivery or terminal decision before cutoff counts for that first shift and rider, including a later in-hub retry.</li>
          <li>Order success is delivered ÷ orders started. Closure includes delivered orders and terminal failures.</li>
          <li>Attempt success is successful ÷ (successful + failed), grouped by finish time and executing rider and shift. Active and aborted attempts are counted separately.</li>
          <li>Duration is the average time from Start to finish for successful and failed attempts with valid timestamps. Failure causes are grouped by recorded code.</li>
          <li>Progress is distinct worked stops ÷ assigned stops. A failure counts as work. Stops withdrawn before Start are excluded. Shift rows use the recorded shift rider.</li>
          <li>A dash means the required count or sample was unavailable.</li>
        </ul>
      </details>
    </>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<ReportSearch> }) {
  const access = await dispatcher(route);
  const parsed = parseReportFilters(await searchParams);
  const result = await readShiftRiderReport(access, parsed.ok ? parsed.window : null).catch(() => null);
  if (result?.status === "forbidden") forbidden();

  const values = parsed.values;
  const options = result?.options;
  const selectedShift = options?.shifts.find(shift => shift.id === values.shift);
  const selectedRider = options?.riders.find(rider => rider.id === values.rider);
  const retry = new URLSearchParams(Object.entries(values).filter(([, value]) => value));
  return (
    <div className={s.report}>
      <Link className={s.back} href="/dispatch">← Delivery monitoring</Link>
      <h1>Shift and rider reports</h1>
      <p className={s.note}>{options?.hub && <>{options.hub} · </>}Hub time: Asia/Ho_Chi_Minh (UTC+07:00)</p>
      <form className={s.filters} method="get" action={route} aria-label="Report filters">
        <label>From<input type="date" name="from" defaultValue={values.from} required /></label>
        <label>Through<input type="date" name="to" defaultValue={values.to} required /></label>
        <label>Shift<select name="shift" defaultValue={values.shift}>
          <option value="">All shifts</option>
          {!options && values.shift && <option value={values.shift}>Shift {values.shift}</option>}
          {options?.shifts.map(shift => (
            <option key={shift.id} value={shift.id}>{shiftLabel(shift)}</option>
          ))}
        </select></label>
        <label>Rider<select name="rider" defaultValue={values.rider}>
          <option value="">All riders</option>
          {!options && values.rider && <option value={values.rider}>Rider {values.rider}</option>}
          {options?.riders.map(rider => <option key={rider.id} value={rider.id}>{rider.name}</option>)}
        </select></label>
        <button>Apply filters</button>
      </form>
      {!parsed.ok && <p className={s.notice} role="alert">{parsed.message}</p>}
      {!result && (
        <p className={s.notice} role="alert">
          The report could not load. <a href={route + "?" + retry.toString()}>Retry using the same filters</a>.
        </p>
      )}
      {result?.report && (
        <>
          <p className={s.scope}>Scope: {values.from} through {values.to} · {selectedShift ? shiftLabel(selectedShift) : "All shifts"} · {selectedRider?.name ?? "All riders"}</p>
          <ReportResults data={result.report} />
        </>
      )}
    </div>
  );
}