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

const thead = (lines: BoardLine[]) => {
  const html = renderToStaticMarkup(createElement(LiveBoard, { initialLines: lines }));
  return html.split("<thead>")[1].split("</thead>")[0].split("</tr>").slice(0, -1);
};

describe("LiveBoard filters", () => {
  it("wraps every filter control in a label with its own text", () => {
    const [, filterRow] = thead([line("central", "Central", 10)]);
    const labels = [...filterRow.matchAll(/<label[^>]*><span[^>]*>([^<]+)<\/span><(input|select)/g)];
    expect(labels.map((m) => m[1])).toEqual([
      "Filter by line",
      "Filter by mode",
      "Filter by status",
      "Filter by details",
      "Minimum incidents in the last 30 days",
    ]);
    expect(filterRow.match(/<(input|select)\b/g)).toHaveLength(5);
  });

  it("puts the filters in their own header row, away from the resize handles", () => {
    const [headerRow, filterRow] = thead([line("central", "Central", 10)]);
    expect(headerRow.match(/role="separator"/g)).toHaveLength(5);
    expect(headerRow).not.toMatch(/<(input|select)\b/);
    expect(filterRow).not.toContain('role="separator"');
  });

  it("builds the Mode and Status options from the loaded rows plus All", () => {
    const [, filterRow] = thead([
      line("central", "Central", 10),
      { ...line("dlr", "DLR", 9), mode: "dlr" },
    ]);
    const options = (label: string) =>
      [...filterRow.split(label)[1].split("</select>")[0].matchAll(/<option value="([^"]*)"/g)].map(
        (m) => m[1],
      );
    expect(options("Filter by mode")).toEqual(["", "dlr", "tube"]);
    expect(options("Filter by status")).toEqual(["", "Good Service", "Minor Delays"]);
    expect(filterRow.match(/<option value=""[^>]*>All<\/option>/g)).toHaveLength(2);
  });

  it("shows every row and no empty-state message before any filter is set", () => {
    const html = renderToStaticMarkup(
      createElement(LiveBoard, {
        initialLines: [line("central", "Central", 10), line("victoria", "Victoria", 9)],
      }),
    );
    const bodyRows = html.split("<tbody>")[1].split("</tbody>")[0].split("</tr>").slice(0, -1);
    expect(bodyRows).toHaveLength(2);
    expect(html).not.toContain("No lines match these filters");
  });
});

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
