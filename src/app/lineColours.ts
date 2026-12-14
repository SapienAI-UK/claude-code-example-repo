/**
 * TfL line id -> `--gw-line-*` token defined in globals.css. Line colours
 * identify a line only; status colour comes from StatusBadge.
 */
export const LINE_COLOUR_TOKENS: Record<string, string> = {
  bakerloo: "--gw-line-bakerloo",
  central: "--gw-line-central",
  circle: "--gw-line-circle",
  district: "--gw-line-district",
  "hammersmith-city": "--gw-line-hammersmith-city",
  jubilee: "--gw-line-jubilee",
  metropolitan: "--gw-line-metropolitan",
  northern: "--gw-line-northern",
  piccadilly: "--gw-line-piccadilly",
  victoria: "--gw-line-victoria",
  "waterloo-city": "--gw-line-waterloo-city",
  dlr: "--gw-line-dlr",
  elizabeth: "--gw-line-elizabeth",
  liberty: "--gw-line-liberty",
  lioness: "--gw-line-lioness",
  mildmay: "--gw-line-mildmay",
  suffragette: "--gw-line-suffragette",
  weaver: "--gw-line-weaver",
  windrush: "--gw-line-windrush",
};

export const UNKNOWN_LINE_COLOUR_TOKEN = "--gw-line-unknown";

export function lineColourToken(lineId: string): string {
  return Object.hasOwn(LINE_COLOUR_TOKENS, lineId)
    ? LINE_COLOUR_TOKENS[lineId]
    : UNKNOWN_LINE_COLOUR_TOKEN;
}

export function lineColour(lineId: string): string {
  return `var(${lineColourToken(lineId)})`;
}
