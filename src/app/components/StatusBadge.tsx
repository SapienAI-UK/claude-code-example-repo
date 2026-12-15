import type { ReactNode } from "react";
import { categorise, type StatusCategory } from "@/lib/tfl/severity";
import styles from "./StatusBadge.module.css";

const TRIANGLE = "M8 1.5 15 14.5H1Z";

const ICONS: Record<StatusCategory, ReactNode> = {
  good: <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2" />,
  minor: (
    <>
      <path d={TRIANGLE} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8 6v4M8 11.5v1.5" stroke="currentColor" strokeWidth="1.5" />
    </>
  ),
  severe: (
    <>
      <path d={TRIANGLE} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M6.5 6v4M6.5 11.5v1.5M9.5 6v4M9.5 11.5v1.5" stroke="currentColor" strokeWidth="1.5" />
    </>
  ),
  suspended: (
    <>
      <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3.6 12.4 12.4 3.6" stroke="currentColor" strokeWidth="1.5" />
    </>
  ),
  closed: <path d="M10.5 2a6 6 0 1 0 3.5 9.5A5 5 0 0 1 10.5 2Z" fill="currentColor" />,
};

export function StatusBadge({ severity, label }: { severity: number; label: string }) {
  const category = categorise(severity);
  return (
    <span className={`${styles.badge} ${styles[category]}`} data-category={category}>
      <svg
        className={styles.icon}
        viewBox="0 0 16 16"
        width="16"
        height="16"
        aria-hidden="true"
        focusable="false"
      >
        {ICONS[category]}
      </svg>
      {label}
    </span>
  );
}
