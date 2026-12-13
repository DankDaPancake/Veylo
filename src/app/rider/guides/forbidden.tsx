import Link from "next/link";

export default function RiderGuidesForbidden() {
  return (
    <section>
      <h1>Access denied</h1>
      <p>Location guides require an active Delivery Rider account assigned to a hub.</p>
      <Link href="/rider">My shifts</Link> · <Link href="/">Home</Link>
    </section>
  );
}
