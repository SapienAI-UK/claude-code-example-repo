import { categorise } from "@/lib/tfl/severity";
import { StatusIcon } from "./StatusIcon";
import styles from "./StatusBadge.module.css";

export function StatusBadge({ severity, label }: { severity: number; label: string }) {
  const category = categorise(severity);
  return (
    <span className={`${styles.badge} ${styles[category]}`}>
      <StatusIcon category={category} className={styles.icon} />
      {label}
    </span>
  );
}
