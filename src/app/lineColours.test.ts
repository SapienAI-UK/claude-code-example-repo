import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LINE_COLOUR_IDS, lineColourToken, lineColourVar, NEUTRAL_LINE_TOKEN } from "./lineColours";

const APP_DIR = __dirname;
const globals = readFileSync(join(APP_DIR, "globals.css"), "utf8");
const rootBlock = globals.slice(globals.indexOf(":root {"), globals.indexOf("}") + 1);
const outsideRoot = globals.slice(globals.indexOf("}") + 1);

const LINE_HEX = /--gw-line-[a-z-]+:\s*(#[0-9a-fA-F]{3,8})/g;

function filesUnder(dir: string, ends: string[]): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return filesUnder(path, ends);
    return ends.some((end) => name.endsWith(end)) ? [path] : [];
  });
}

describe("lineColourToken", () => {
  it("maps each known line id to its own --gw-line token", () => {
    expect(lineColourToken("bakerloo")).toBe("--gw-line-bakerloo");
    expect(lineColourToken("hammersmith-city")).toBe("--gw-line-hammersmith-city");
    expect(lineColourToken("elizabeth")).toBe("--gw-line-elizabeth");
    expect(lineColourToken("windrush")).toBe("--gw-line-windrush");
  });

  it("gives an unknown line id the neutral token", () => {
    expect(lineColourToken("tram")).toBe(NEUTRAL_LINE_TOKEN);
    expect(lineColourToken("")).toBe(NEUTRAL_LINE_TOKEN);
    expect(lineColourToken("London Overground")).toBe(NEUTRAL_LINE_TOKEN);
    expect(lineColourVar("not-a-line")).toBe("var(--gw-line-neutral)");
  });

  it("wraps the token in var() for the stripe style", () => {
    expect(lineColourVar("central")).toBe("var(--gw-line-central)");
  });

  it("covers every line in the default modes", () => {
    expect([...LINE_COLOUR_IDS].sort()).toEqual(
      [
        "bakerloo", "central", "circle", "district", "hammersmith-city", "jubilee",
        "metropolitan", "northern", "piccadilly", "victoria", "waterloo-city",
        "dlr", "elizabeth",
        "liberty", "lioness", "mildmay", "suffragette", "weaver", "windrush",
      ].sort(),
    );
  });
});

describe("line colour tokens in globals.css", () => {
  it("defines every mapped token and the neutral token in the :root block", () => {
    for (const id of LINE_COLOUR_IDS) {
      expect(rootBlock).toMatch(new RegExp(`--gw-line-${id}:\\s*#[0-9a-fA-F]{6};`));
    }
    expect(rootBlock).toContain(`${NEUTRAL_LINE_TOKEN}:`);
  });

  it("defines no line tokens outside the :root block", () => {
    expect(outsideRoot).not.toMatch(/--gw-line-[a-z-]+\s*:/);
  });

  it("keeps line colour hex values out of CSS modules and TSX", () => {
    const lineHexes = [...rootBlock.matchAll(LINE_HEX)].map((m) => m[1].toLowerCase());
    expect(lineHexes.length).toBe(LINE_COLOUR_IDS.length);
    for (const file of filesUnder(APP_DIR, [".module.css", ".tsx"])) {
      const text = readFileSync(file, "utf8").toLowerCase();
      for (const hex of lineHexes) expect(text, `${file} contains ${hex}`).not.toContain(hex);
    }
  });

  it("uses no line colour token in status styling", () => {
    const statusFiles = [
      join(APP_DIR, "components", "StatusBadge.module.css"),
      join(APP_DIR, "components", "StatusBadge.tsx"),
    ];
    for (const file of statusFiles) expect(readFileSync(file, "utf8")).not.toContain("--gw-line-");
    const board = readFileSync(join(APP_DIR, "board.module.css"), "utf8");
    expect(board).not.toContain("--gw-line-");
  });
});
