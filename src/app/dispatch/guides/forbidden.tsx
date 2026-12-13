import Link from "next/link";

export default function ForbiddenGuidesReview() {
  return (
    <section>
      <h1>Access denied</h1>
      <p>Location guide review and publication require an active Hub Dispatcher account assigned to this hub.</p>
      <Link href="/dispatch">Delivery monitoring</Link> · <Link href="/">Home</Link>
    </section>
  );
}
