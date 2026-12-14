import Link from "next/link";
import { listShifts } from "@/lib/rider/service";
import { riderForPage } from "./data";
import { clock, day } from "./format";
import s from "@/app/delivery.module.css";

export default async function RiderPage() {
  const shifts = await listShifts(await riderForPage("/rider"));
  return <>
    <p className={s.label}>Rider workspace</p><h1>My shifts</h1>
    <nav aria-label="Rider location guides" className="flex flex-wrap gap-4">
      <Link className={s.back} href="/rider/guides">Location guides</Link>
      <Link className={s.back} href="/rider/guides/notes">Submit location note</Link>
    </nav>
    {shifts.length ? <ul className={s.list}>{shifts.map(shift => <li key={shift.id}>
      <Link className={s.row} href={`/rider/shifts/${shift.id}`}>
        <span><strong>{day(shift.startsAt)}</strong><small>{shift.hub.name} · {clock(shift.startsAt)}–{clock(shift.endsAt)}</small></span>
        <span aria-hidden="true">→</span>
      </Link>
    </li>)}</ul> : <section className={s.card}><h2>No published shifts</h2><p>Your shifts will appear here when published.</p>
      <a className={s.back} href="/rider">Refresh shifts</a></section>}
  </>;
}
