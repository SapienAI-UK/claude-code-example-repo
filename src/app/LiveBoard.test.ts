import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BoardLine } from "@/db/queries/incidents";
import { LiveBoard, NoMatchesRow } from "./LiveBoard";

function line(lineId: string, lineName: string, statusSeverity: number, statusDescription: string): BoardLine {
  return {
    id: 1,
    lineId,
    lineName,
    mode: "tube",
    statusSeverity,
    statusDescription,
    reason: null,
    polledAt: "2026-12-14T08:00:00.000Z",
    incidents30d: 0,
  } as BoardLine;
}

/** Server-rendered markup of each body row (the test environment has no DOM). */
function renderRows(lines: BoardLine[]): string[] {
  const html = renderToStaticMarkup(createElement(LiveBoard, { initialLines: lines }));
  const body = html.slice(html.indexOf("<tbody>"), html.indexOf("</tbody>"));
  return body.split("<tr").slice(1);
}

function stripeOf(row: string): string {
  return row.match(/<span[^>]*data-line-stripe[^>]*>/)?.[0] ?? "";
}

function badgeOf(row: string): string {
  return row.match(/<span[^>]*data-status=[\s\S]*?<\/span>/)?.[0] ?? "";
}

describe("LiveBoard line stripe", () => {
  const [victoria, tram] = renderRows([
    line("victoria", "Victoria", 9, "Minor Delays"),
    line("tram", "Tram", 10, "Good Service"),
  ]);

  it("renders a stripe in the line's token colour, with the neutral fallback for unknown lines", () => {
    expect(stripeOf(victoria)).toContain('style="background-color:var(--gw-line-victoria)"');
    expect(stripeOf(tram)).toContain('style="background-color:var(--gw-line-unknown)"');
  });

  it("puts the stripe next to the line name", () => {
    expect(victoria).toMatch(/data-line-stripe="victoria"[^>]*><\/span>Victoria<\/td>/);
  });

  it("hides the stripe from assistive technology", () => {
    expect(stripeOf(victoria)).toContain('aria-hidden="true"');
    expect(stripeOf(tram)).toContain('aria-hidden="true"');
  });

  it("keeps the status badge with icon, label and status category, independent of the stripe", () => {
    const badge = badgeOf(victoria);
    expect(badge).toContain('data-status="minor"');
    expect(badge).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(badge).toMatch(/<\/svg>Minor Delays<\/span>$/);
    expect(badge).not.toContain("--gw-line-");
    expect(badgeOf(tram)).toContain('data-status="good"');
  });

  it("still marks disrupted rows alongside the stripe", () => {
    expect(victoria).toMatch(/^ class="[^"]*disrupted[^"]*minor/);
    expect(tram).toMatch(/^>/);
  });
});

describe("LiveBoard filters", () => {
  const lines = [
    { ...line("victoria", "Victoria", 9, "Minor Delays"), mode: "tube" },
    { ...line("dlr", "DLR", 10, "Good Service"), mode: "dlr" },
    { ...line("central", "Central", 10, "Good Service"), mode: "tube" },
  ];
  const html = renderToStaticMarkup(createElement(LiveBoard, { initialLines: lines }));
  const thead = html.slice(html.indexOf("<thead>"), html.indexOf("</thead>"));
  const [titleRow, filterRow] = thead.split("<tr").slice(1);

  function optionsIn(label: string): string[] {
    const control = filterRow.match(new RegExp(`<label[^>]*><span[^>]*>${label}</span><select[\\s\\S]*?</select>`))?.[0] ?? "";
    return [...control.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]);
  }

  it("puts every filter in its own header row, away from the resize handles", () => {
    expect(titleRow.match(/role="separator"/g)).toHaveLength(5);
    expect(filterRow).not.toContain('role="separator"');
    expect(filterRow.match(/<label/g)).toHaveLength(5);
  });

  it("links each filter cell to its column header", () => {
    const headerIds = [...titleRow.matchAll(/<th[^>]* id="([^"]+)"/g)].map((m) => m[1]);
    const filterHeaders = [...filterRow.matchAll(/<td[^>]* headers="([^"]+)"/g)].map((m) => m[1]);
    expect(headerIds).toHaveLength(5);
    expect(filterHeaders).toEqual(headerIds);
  });

  it("gives every filter control a label that wraps it", () => {
    for (const label of [
      "Filter by line",
      "Filter by mode",
      "Filter by status",
      "Filter by details",
      "Minimum incidents in the last 30 days",
    ]) {
      expect(filterRow).toMatch(new RegExp(`<label[^>]*><span[^>]*>${label}</span><(input|select)`));
    }
  });

  it("uses text inputs for Line and Details and a number input for Incidents (30d)", () => {
    expect(filterRow.match(/<input type="search"/g)).toHaveLength(2);
    expect(filterRow).toMatch(/<input type="number"[^>]*min="0"/);
  });

  it("builds the Mode and Status dropdowns from the loaded rows only", () => {
    expect(optionsIn("Filter by mode")).toEqual(["", "dlr", "tube"]);
    expect(optionsIn("Filter by status")).toEqual(["", "Good Service", "Minor Delays"]);
  });

  it("shows every row and no empty state before any filter is set", () => {
    expect(renderRows(lines)).toHaveLength(3);
    expect(html).not.toContain("No lines match these filters");
  });
});

describe("NoMatchesRow", () => {
  it("spans the table with the message and a clear button", () => {
    const html = renderToStaticMarkup(createElement(NoMatchesRow, { onClear: () => {} }));
    expect(html).toMatch(/<td colSpan="5">/i);
    expect(html).toContain("No lines match these filters.");
    expect(html).toMatch(/<button type="button">Clear filters<\/button>/);
  });
});
