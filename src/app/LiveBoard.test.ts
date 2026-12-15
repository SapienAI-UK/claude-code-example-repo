import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BoardLine } from "@/db/queries/incidents";
import { LiveBoard } from "./LiveBoard";

const line = (lineId: string, lineName: string, statusSeverity: number): BoardLine => ({
  id: 1,
  lineId,
  lineName,
  mode: "tube",
  statusSeverity,
  statusDescription: statusSeverity === 10 ? "Good Service" : "Minor Delays",
  reason: null,
  isSynthetic: false,
  polledAt: "2026-12-14T08:14:00.000Z",
  incidents30d: 0,
});

const rows = (lines: BoardLine[]) => {
  const html = renderToStaticMarkup(createElement(LiveBoard, { initialLines: lines }));
  return html.split("<tbody>")[1].split("</tbody>")[0].split("</tr>").slice(0, -1);
};

describe("LiveBoard line stripe", () => {
  it("gives each row a hidden stripe in its line's token, followed by the line name", () => {
    const [central] = rows([line("central", "Central", 10)]);
    expect(central).toMatch(
      /<td[^>]*><span aria-hidden="true"[^>]*style="background:var\(--gw-line-central\)"[^>]*><\/span>Central<\/td>/,
    );
  });

  it("uses the neutral token for an unknown line", () => {
    const [unknown] = rows([line("cable-car", "IFS Cloud Cable Car", 10)]);
    expect(unknown).toContain("background:var(--gw-line-unknown)");
  });

  it("keeps the stripe on disrupted rows without changing their status class", () => {
    const [good, minor] = rows([line("central", "Central", 10), line("victoria", "Victoria", 9)]);
    expect(good).toMatch(/^<tr>/);
    expect(minor).toMatch(/^<tr class="[^"]+"/);
    expect(minor).toContain("background:var(--gw-line-victoria)");
  });
});
