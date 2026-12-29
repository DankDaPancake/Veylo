import Link from "next/link";
import { AccountControl } from "../account-control";
import styles from "@/app/delivery.module.css";

export default function RiderLayout({ children }: { children: React.ReactNode }) {
  return <div className={styles.shell}><div className={styles.frame}>
    <header className={styles.header}><Link className="min-w-[44px]" href="/rider" aria-label="Veylo rider home">Veylo</Link><AccountControl /></header>
    <main className={styles.main}>{children}</main>
  </div></div>;
}
