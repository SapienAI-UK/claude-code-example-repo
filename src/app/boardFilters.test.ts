import { describe, expect, it } from "vitest";
import type { BoardLine } from "@/db/queries/incidents";
import { EMPTY_FILTERS, filterLines, hasActiveFilters, optionsFor } from "./boardFilters";

function line(over: Partial<BoardLine>): BoardLine {
  return {
    id: 1,
    lineId: "victoria",
    lineName: "Victoria",
    mode: "tube",
    statusSeverity: 10,
    statusDescription: "Good Service",
    reason: null,
    polledAt: "2026-12-14T08:00:00.000Z",
    incidents30d: 0,
    ...over,
  } as BoardLine;
}

const lines = [
  line({ lineId: "victoria", lineName: "Victoria", mode: "tube", statusDescription: "Minor Delays", reason: "Signal FAILURE at Brixton", incidents30d: 4 }),
  line({ lineId: "central", lineName: "Central", mode: "tube", statusDescription: "Good Service", incidents30d: 1 }),
  line({ lineId: "dlr", lineName: "DLR", mode: "dlr", statusDescription: "Severe Delays", reason: "Earlier signal failure", incidents30d: 2 }),
  line({ lineId: "tram", lineName: "Tram", mode: "tram", statusDescription: "Good Service", incidents30d: 0 }),
];

const ids = (result: BoardLine[]) => result.map((l) => l.lineId);

describe("filterLines", () => {
  it("returns every line when no filter is set", () => {
    expect(filterLines(lines, EMPTY_FILTERS)).toEqual(lines);
  });

  it("filters Line by case-insensitive contains", () => {
    expect(ids(filterLines(lines, { ...EMPTY_FILTERS, line: "VICT" }))).toEqual(["victoria"]);
    expect(ids(filterLines(lines, { ...EMPTY_FILTERS, line: "ra" }))).toEqual(["central", "tram"]);
  });

  it("filters Details by case-insensitive contains and treats a missing reason as empty", () => {
    expect(ids(filterLines(lines, { ...EMPTY_FILTERS, details: "signal failure" }))).toEqual(["victoria", "dlr"]);
    expect(filterLines(lines, { ...EMPTY_FILTERS, details: "-" })).toEqual([]);
  });

  it("filters Mode and Status by exact value", () => {
    expect(ids(filterLines(lines, { ...EMPTY_FILTERS, mode: "tube" }))).toEqual(["victoria", "central"]);
    expect(ids(filterLines(lines, { ...EMPTY_FILTERS, status: "Good Service" }))).toEqual(["central", "tram"]);
  });

  it("hides lines below the minimum Incidents (30d), keeping lines equal to it", () => {
    expect(ids(filterLines(lines, { ...EMPTY_FILTERS, minIncidents: "2" }))).toEqual(["victoria", "dlr"]);
    expect(filterLines(lines, { ...EMPTY_FILTERS, minIncidents: "0" })).toEqual(lines);
    expect(filterLines(lines, { ...EMPTY_FILTERS, minIncidents: "  " })).toEqual(lines);
  });

  it("combines filters with AND", () => {
    expect(ids(filterLines(lines, { ...EMPTY_FILTERS, mode: "tube", minIncidents: "2" }))).toEqual(["victoria"]);
    expect(filterLines(lines, { ...EMPTY_FILTERS, mode: "dlr", line: "zzz" })).toEqual([]);
  });

  it("applies the same filters to refreshed lines", () => {
    const filters = { ...EMPTY_FILTERS, mode: "tube", status: "Minor Delays" };
    const refreshed = lines.map((l) => (l.lineId === "central" ? { ...l, statusDescription: "Minor Delays" } : l));
    expect(ids(filterLines(lines, filters))).toEqual(["victoria"]);
    expect(ids(filterLines(refreshed, filters))).toEqual(["victoria", "central"]);
  });
});

describe("optionsFor", () => {
  it("lists only the distinct values present in the rows, sorted", () => {
    expect(optionsFor(lines, "mode", "")).toEqual(["dlr", "tram", "tube"]);
    expect(optionsFor(lines, "statusDescription", "")).toEqual(["Good Service", "Minor Delays", "Severe Delays"]);
  });

  it("keeps the current selection after a refresh removes it", () => {
    expect(optionsFor(lines, "statusDescription", "Part Suspended")).toContain("Part Suspended");
  });
});

describe("hasActiveFilters", () => {
  it("is false for empty or whitespace filters and true once any is set", () => {
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, line: "  " })).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, minIncidents: "0" })).toBe(true);
  });
});
