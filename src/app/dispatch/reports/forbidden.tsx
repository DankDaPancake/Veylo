import Link from "next/link";

export default function ForbiddenReport() {
  return (
    <section>
      <h1>Access denied</h1>
      <p>Reports require an active Dispatcher account and a shift or rider within your hub.</p>
      <Link href="/dispatch">Delivery monitoring</Link>
    </section>
  );
}