import Link from "next/link";
export default function Forbidden() {
  return (
    <section>
      <h1>Access denied</h1>
      <p>Delivery monitoring requires Dispatcher access to this hub.</p>
      <Link href="/">Home</Link>
    </section>
  );
}
