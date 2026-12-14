import type { ReactNode } from "react";
import { categorise, type StatusCategory } from "@/lib/tfl/severity";
import styles from "./StatusBadge.module.css";

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

// 16x16 shapes from the brand status palette: check, ! and !! in a triangle, no-entry, moon.
const ICON_SHAPES: Record<StatusCategory, ReactNode> = {
  good: <path d="M3 8.5l3 3 7-7" {...STROKE} strokeWidth={2} />,
  minor: (
    <>
      <path d="M8 1.5L15 14H1z" {...STROKE} />
      <path d="M8 6v3.5" {...STROKE} />
      <circle cx="8" cy="11.75" r="0.9" fill="currentColor" />
    </>
  ),
  severe: (
    <>
      <path d="M8 1.5L15 14H1z" {...STROKE} />
      <path d="M6.5 6.5v3M9.5 6.5v3" {...STROKE} />
      <circle cx="6.5" cy="11.75" r="0.9" fill="currentColor" />
      <circle cx="9.5" cy="11.75" r="0.9" fill="currentColor" />
    </>
  ),
  suspended: (
    <>
      <circle cx="8" cy="8" r="6.25" {...STROKE} />
      <path d="M3.6 12.4L12.4 3.6" {...STROKE} />
    </>
  ),
  closed: <path d="M13 10.5A6 6 0 0 1 5.5 3a6 6 0 1 0 7.5 7.5z" {...STROKE} />,
};

export function StatusBadge({ severity, label }: { severity: number; label: string }) {
  const category = categorise(severity);
  return (
    <span className={`${styles.badge} ${styles[category]}`} data-status={category}>
      <svg
        className={styles.icon}
        viewBox="0 0 16 16"
        width="16"
        height="16"
        aria-hidden="true"
        focusable="false"
      >
        {ICON_SHAPES[category]}
      </svg>
      {label}
    </span>
  );
}
