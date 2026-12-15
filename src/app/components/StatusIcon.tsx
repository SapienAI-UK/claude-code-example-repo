import type { ReactNode } from "react";
import type { StatusCategory } from "@/lib/tfl/severity";

const TRIANGLE = "M8 1.75L15 14.25H1z";

const SHAPES: Record<StatusCategory, ReactNode> = {
  // check
  good: <path d="M3 8.5l3.25 3.25L13 5" strokeWidth="2" />,
  // ! in a triangle
  minor: (
    <>
      <path d={TRIANGLE} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8 6.5v3.5M8 12v.25" strokeWidth="1.75" />
    </>
  ),
  // !! in a triangle
  severe: (
    <>
      <path d={TRIANGLE} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M6.75 7v3M6.75 12v.25M9.25 7v3M9.25 12v.25" strokeWidth="1.5" />
    </>
  ),
  // no-entry
  suspended: (
    <>
      <circle cx="8" cy="8" r="6.25" strokeWidth="1.5" />
      <path d="M3.6 12.4L12.4 3.6" strokeWidth="1.5" />
    </>
  ),
  // moon
  closed: (
    <path
      d="M13 10.25A5.75 5.75 0 0 1 5.75 3a5.75 5.75 0 1 0 7.25 7.25z"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  ),
};

// Decorative: the badge label carries the meaning, so the icon is hidden from assistive
// technology. currentColor makes it follow the badge's status colour.
export function StatusIcon({ category, className }: { category: StatusCategory; className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      data-icon={category}
    >
      {SHAPES[category]}
    </svg>
  );
}
