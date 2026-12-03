import { categorise } from "@/lib/tfl/severity";
import styles from "./StatusBadge.module.css";

export function StatusBadge({ severity, label }: { severity: number; label: string }) {
  return <span className={`${styles.badge} ${styles[categorise(severity)]}`}>{label}</span>;
}
