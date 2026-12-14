import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  LINE_COLOUR_TOKENS,
  UNKNOWN_LINE_COLOUR_TOKEN,
  lineColour,
  lineColourToken,
} from "./lineColours";

const appDir = fileURLToPath(new URL(".", import.meta.url));
const srcDir = join(appDir, "..");
const globalsCss = readFileSync(join(appDir, "globals.css"), "utf8");
const tokenBlock = globalsCss.slice(0, globalsCss.indexOf("\n}\n") + 3);

const HEX = /#[0-9a-fA-F]{3,6}\b/;

function filesUnder(dir: string, exts: string[]): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return filesUnder(path, exts);
    return exts.some((ext) => name.endsWith(ext)) ? [path] : [];
  });
}

describe("lineColourToken", () => {
  it("maps a known TfL line id to its --gw-line-* token", () => {
    expect(lineColourToken("victoria")).toBe("--gw-line-victoria");
    expect(lineColourToken("hammersmith-city")).toBe("--gw-line-hammersmith-city");
  });

  it("falls back to the neutral token for an unknown line", () => {
    expect(lineColourToken("tram")).toBe(UNKNOWN_LINE_COLOUR_TOKEN);
    expect(lineColourToken("not-a-line")).toBe(UNKNOWN_LINE_COLOUR_TOKEN);
  });

  it("does not treat inherited object keys as line ids", () => {
    expect(lineColourToken("constructor")).toBe(UNKNOWN_LINE_COLOUR_TOKEN);
  });

  it("wraps the token in var() for use as a CSS value", () => {
    expect(lineColour("victoria")).toBe("var(--gw-line-victoria)");
    expect(lineColour("tram")).toBe("var(--gw-line-unknown)");
  });
});

describe("line colour tokens in globals.css", () => {
  it("defines every mapped token and the fallback inside the :root token block", () => {
    for (const token of [...Object.values(LINE_COLOUR_TOKENS), UNKNOWN_LINE_COLOUR_TOKEN]) {
      expect(tokenBlock).toMatch(new RegExp(`\\s${token}:\\s*[^;]+;`));
    }
  });

  it("gives Victoria the TfL colour and the fallback a neutral brand token", () => {
    expect(tokenBlock).toMatch(/--gw-line-victoria:\s*#0098d4;/i);
    expect(tokenBlock).toMatch(/--gw-line-unknown:\s*var\(--gw-border\);/);
  });

  it("has no raw hex colours in CSS or TSX outside the globals.css token block", () => {
    const offenders = filesUnder(srcDir, [".css", ".tsx"]).flatMap((path) => {
      const text = path.endsWith("globals.css") ? globalsCss.slice(tokenBlock.length) : readFileSync(path, "utf8");
      return HEX.test(text) ? [path] : [];
    });
    expect(offenders).toEqual([]);
  });
});
