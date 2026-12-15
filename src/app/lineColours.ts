// TfL line ids with a `--gw-line-<id>` token in globals.css. Identification only, never status.
export const LINE_IDS = [
  "bakerloo",
  "central",
  "circle",
  "district",
  "hammersmith-city",
  "jubilee",
  "metropolitan",
  "northern",
  "piccadilly",
  "victoria",
  "waterloo-city",
  "dlr",
  "elizabeth",
  "liberty",
  "lioness",
  "mildmay",
  "suffragette",
  "weaver",
  "windrush",
] as const;

const KNOWN_LINES: ReadonlySet<string> = new Set(LINE_IDS);

export function lineColourVar(lineId: string): string {
  return KNOWN_LINES.has(lineId) ? `var(--gw-line-${lineId})` : "var(--gw-line-unknown)";
}
