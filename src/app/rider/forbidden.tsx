import Link from "next/link";

export default function RiderForbidden() {
  return <section><h1>Access denied</h1><p>This work is available only to its assigned Rider.</p>
    <Link href="/rider">My shifts</Link> · <Link href="/">Home</Link></section>;
}
