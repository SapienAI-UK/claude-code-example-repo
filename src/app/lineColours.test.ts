import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LINE_IDS, lineColourVar } from "./lineColours";

const css = (name: string) => readFileSync(new URL(name, import.meta.url), "utf8");
const globals = css("./globals.css");
const rootBlock = globals.match(/:root\s*\{([^}]*)\}/)?.[1] ?? "";

describe("lineColourVar", () => {
  it("maps each known line to its own token", () => {
    expect(lineColourVar("bakerloo")).toBe("var(--gw-line-bakerloo)");
    expect(lineColourVar("hammersmith-city")).toBe("var(--gw-line-hammersmith-city)");
    expect(lineColourVar("windrush")).toBe("var(--gw-line-windrush)");
  });

  it("unknown line uses the neutral token", () => {
    expect(lineColourVar("not-a-line")).toBe("var(--gw-line-unknown)");
    expect(lineColourVar("")).toBe("var(--gw-line-unknown)");
  });

  it("covers all 19 brand lines", () => {
    expect(new Set(LINE_IDS).size).toBe(19);
  });
});

describe("line colour tokens", () => {
  it("defines a hex token in :root for every mapped line", () => {
    for (const id of LINE_IDS) {
      expect(rootBlock).toMatch(new RegExp(`--gw-line-${id}:\\s*#[0-9a-f]{6};`, "i"));
    }
  });

  it("falls back to the border token for unknown lines", () => {
    expect(rootBlock).toMatch(/--gw-line-unknown:\s*var\(--gw-border\);/);
  });

  it("uses line tokens only for the stripe, never in status styling", () => {
    const badge = css("./components/StatusBadge.module.css");
    expect(badge).not.toMatch(/--gw-line-/);
    const board = css("./board.module.css");
    expect(board).not.toMatch(/--gw-line-/);
    expect(globals.replace(rootBlock, "")).not.toMatch(/--gw-line-/);
  });

  it("keeps raw hex out of the board and badge stylesheets", () => {
    for (const file of ["./board.module.css", "./components/StatusBadge.module.css"]) {
      expect(css(file)).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });
});
