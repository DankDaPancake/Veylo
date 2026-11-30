import Link from "next/link";
import { AccountControl } from "../account-control";
import s from "@/app/delivery.module.css";

export default function DispatchLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={s.shell}>
      <div className={s.frame}>
        <header className={s.header}>
          <Link href="/">Veylo</Link>
          <AccountControl />
        </header>
        <main className={s.main}>{children}</main>
      </div>
    </div>
  );
}
