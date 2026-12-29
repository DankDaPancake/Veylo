"use client";

export default function RiderErrorPage({ reset }: { reset: () => void }) {
  return <section><h1>Couldn’t load your work</h1><p>Check your connection and try again.</p>
    <button type="button" onClick={reset}>Retry</button></section>;
}
