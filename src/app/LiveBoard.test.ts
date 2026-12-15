import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BoardRow } from "@/db/queries/board";
import { LiveBoard } from "./LiveBoard";

function row(lineId: string, lineName: string, statusSeverity = 10): BoardRow {
  return {
    id: 1,
    lineId,
    lineName,
    mode: "tube",
    statusSeverity,
    statusDescription: statusSeverity === 10 ? "Good Service" : "Severe Delays",
    reason: null,
    isSynthetic: false,
    polledAt: "2026-12-15T10:00:00.000Z",
    incidents30d: 0,
  };
}

function lineCells(html: string): string[] {
  return [...html.matchAll(/<tr[^>]*>\s*<td[^>]*>(.*?)<\/td>/g)].map((m) => m[1]);
}

describe("LiveBoard line stripe", () => {
  it("puts a stripe in the line's colour token inside the Line cell, next to the name", () => {
    const [cell] = lineCells(
      renderToStaticMarkup(createElement(LiveBoard, { initialLines: [row("central", "Central")] })),
    );
    expect(cell).toMatch(/<span aria-hidden="true"[^>]*style="background:var\(--gw-line-central\)"[^>]*><\/span>Central/);
  });

  it("uses the neutral token for a line without a colour", () => {
    const [cell] = lineCells(
      renderToStaticMarkup(createElement(LiveBoard, { initialLines: [row("new-line", "New line")] })),
    );
    expect(cell).toContain("background:var(--gw-line-unknown)");
  });

  it("leaves the line name as the cell's only text, with the stripe hidden from assistive technology", () => {
    const [cell] = lineCells(
      renderToStaticMarkup(createElement(LiveBoard, { initialLines: [row("jubilee", "Jubilee", 6)] })),
    );
    expect(cell.replace(/<[^>]+>/g, "")).toBe("Jubilee");
    for (const span of cell.match(/<span[^>]*style=[^>]*>/g) ?? []) {
      expect(span).toContain('aria-hidden="true"');
    }
  });
});
