import { categorise, type StatusCategory } from "@/lib/tfl/severity";
import styles from "./StatusBadge.module.css";

/** One 16x16 shape per category, drawn in currentColor so it takes the status colour. */
const ICON_PATHS: Record<StatusCategory, string> = {
  // check mark
  good: "M3 8.5l3 3 7-7",
  // triangle with one "!"
  minor: "M8 2l6.5 11.5h-13z M8 6.5v3.5 M8 12v0.01",
  // triangle with two "!"
  severe: "M8 2l6.5 11.5h-13z M6.5 6.5v3.5 M6.5 12v0.01 M9.5 6.5v3.5 M9.5 12v0.01",
  // no-entry circle
  suspended: "M8 1.75a6.25 6.25 0 1 0 0 12.5a6.25 6.25 0 1 0 0-12.5z M3.6 3.6l8.8 8.8",
  // crescent moon
  closed: "M10.5 2.2a6 6 0 1 0 3.3 8.3a5 5 0 0 1-3.3-8.3z",
};

export function StatusIcon({ category }: { category: StatusCategory }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={styles.icon}
      data-icon={category}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={ICON_PATHS[category]} />
    </svg>
  );
}

export function StatusBadge({ severity, label }: { severity: number; label: string }) {
  const category = categorise(severity);
  return (
    <span className={`${styles.badge} ${styles[category]}`}>
      <StatusIcon category={category} />
      {label}
    </span>
  );
}
