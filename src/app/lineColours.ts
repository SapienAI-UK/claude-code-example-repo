/**
 * TfL line ids that have a `--gw-line-<id>` token in the `:root` block of globals.css.
 * Line colours only identify a line; they never signal status.
 */
export const LINE_COLOUR_IDS = [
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

const KNOWN = new Set<string>(LINE_COLOUR_IDS);

export const NEUTRAL_LINE_TOKEN = "--gw-line-neutral";

/** The token name for a line's colour; ids without a token get the neutral one. */
export function lineColourToken(lineId: string): string {
  return KNOWN.has(lineId) ? `--gw-line-${lineId}` : NEUTRAL_LINE_TOKEN;
}

/** A CSS value for the line's colour, for a data-driven inline style. */
export function lineColourVar(lineId: string): string {
  return `var(${lineColourToken(lineId)})`;
}
