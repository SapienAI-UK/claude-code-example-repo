// Line colours identify a line only; they never signal status. The hex values live
// once in the token block of src/app/globals.css, so this maps ids to those tokens.
const LINE_IDS = new Set([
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
]);

export const UNKNOWN_LINE_COLOUR = "var(--gw-line-unknown)";

export function lineColour(lineId: string): string {
  return LINE_IDS.has(lineId) ? `var(--gw-line-${lineId})` : UNKNOWN_LINE_COLOUR;
}
