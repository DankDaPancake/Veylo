"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export default function DispatchError({ reset }: { reset: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function retry() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }
  return (
    <section>
      <h1>Couldn’t load delivery monitoring</h1>
      <p>Check your connection and try again.</p>
      <button type="button" disabled={pending} onClick={retry}>Retry</button>
    </section>
  );
}
