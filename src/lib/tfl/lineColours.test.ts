import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { UNKNOWN_LINE_COLOUR, lineColour } from "./lineColours";

const KNOWN_IDS = [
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
];

const globalsCss = readFileSync(
  fileURLToPath(new URL("../../app/globals.css", import.meta.url)),
  "utf8",
);

describe("lineColour", () => {
  it("maps each known line id to its own token", () => {
    expect(lineColour("central")).toBe("var(--gw-line-central)");
    expect(lineColour("hammersmith-city")).toBe("var(--gw-line-hammersmith-city)");
    expect(lineColour("windrush")).toBe("var(--gw-line-windrush)");
  });

  it("falls back to the neutral token for an unknown line id", () => {
    expect(lineColour("not-a-line")).toBe("var(--gw-line-unknown)");
    expect(lineColour("")).toBe(UNKNOWN_LINE_COLOUR);
  });

  it("returns only var() references, never hex values", () => {
    for (const id of [...KNOWN_IDS, "unknown-line"]) {
      expect(lineColour(id)).toMatch(/^var\(--gw-line-[a-z-]+\)$/);
    }
  });

  it("references a token defined in globals.css for every known line and the fallback", () => {
    for (const id of [...KNOWN_IDS, "unknown"]) {
      expect(globalsCss).toMatch(new RegExp(`--gw-line-${id}:`));
    }
    expect(globalsCss).toMatch(/--gw-line-unknown:\s*var\(--gw-border\)/);
  });
});
