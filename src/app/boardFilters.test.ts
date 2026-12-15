import { describe, expect, it } from "vitest";
import type { BoardLine } from "@/db/queries/incidents";
import { EMPTY_FILTERS, filterLines, optionsFor, type BoardFilters } from "./boardFilters";

const line = (overrides: Partial<BoardLine>): BoardLine => ({
  id: 1,
  lineId: "central",
  lineName: "Central",
  mode: "tube",
  statusSeverity: 10,
  statusDescription: "Good Service",
  reason: null,
  isSynthetic: false,
  polledAt: "2026-12-14T08:14:00.000Z",
  incidents30d: 0,
  ...overrides,
});

const LINES = [
  line({ lineId: "circle", lineName: "Circle", incidents30d: 4 }),
  line({
    lineId: "central",
    lineName: "Central",
    statusSeverity: 9,
    statusDescription: "Minor Delays",
    reason: "Minor delays due to a signal failure at Leytonstone.",
    incidents30d: 12,
  }),
  line({ lineId: "dlr", lineName: "DLR", mode: "dlr", incidents30d: 0 }),
  line({
    lineId: "elizabeth",
    lineName: "Elizabeth line",
    mode: "elizabeth-line",
    statusSeverity: 6,
    statusDescription: "Severe Delays",
    reason: "Severe delays due to a signal failure.",
    incidents30d: 7,
  }),
];

const apply = (filters: Partial<BoardFilters>) =>
  filterLines(LINES, { ...EMPTY_FILTERS, ...filters }).map((l) => l.lineId);

describe("filterLines", () => {
  it("returns every row when no filter is set", () => {
    expect(apply({})).toEqual(["circle", "central", "dlr", "elizabeth"]);
  });

  it("matches the Line filter case-insensitively as 'contains'", () => {
    expect(apply({ line: "CIRC" })).toEqual(["circle"]);
    expect(apply({ line: "circ" })).toEqual(["circle"]);
    expect(apply({ line: "c" })).toEqual(["circle", "central"]);
  });

  it("matches the Details filter case-insensitively and skips rows without a reason", () => {
    expect(apply({ details: "SIGNAL" })).toEqual(["central", "elizabeth"]);
    expect(apply({ details: "leytonstone" })).toEqual(["central"]);
  });

  it("filters Mode and Status by exact value", () => {
    expect(apply({ mode: "dlr" })).toEqual(["dlr"]);
    expect(apply({ status: "Minor Delays" })).toEqual(["central"]);
  });

  it("hides lines below the Incidents (30d) minimum and ignores an empty minimum", () => {
    expect(apply({ minIncidents: "7" })).toEqual(["central", "elizabeth"]);
    expect(apply({ minIncidents: "0" })).toEqual(["circle", "central", "dlr", "elizabeth"]);
    expect(apply({ minIncidents: "" })).toEqual(["circle", "central", "dlr", "elizabeth"]);
  });

  it("combines filters with AND", () => {
    expect(apply({ details: "signal", minIncidents: "10" })).toEqual(["central"]);
    expect(apply({ line: "CIRC", mode: "dlr" })).toEqual([]);
  });

  it("applies the same filters to a refreshed set of rows", () => {
    const filters = { ...EMPTY_FILTERS, line: "circ" };
    const refreshed = [line({ lineId: "circle", lineName: "Circle", statusDescription: "Part Closure" }), line({})];
    expect(filterLines(refreshed, filters).map((l) => l.lineId)).toEqual(["circle"]);
  });
});

describe("optionsFor", () => {
  it("lists only the distinct values present, sorted", () => {
    expect(optionsFor(LINES, (l) => l.mode, "")).toEqual(["dlr", "elizabeth-line", "tube"]);
    expect(optionsFor(LINES, (l) => l.statusDescription, "")).toEqual([
      "Good Service",
      "Minor Delays",
      "Severe Delays",
    ]);
  });

  it("keeps the active selection after a refresh removes it", () => {
    expect(optionsFor([line({})], (l) => l.statusDescription, "Minor Delays")).toEqual([
      "Good Service",
      "Minor Delays",
    ]);
  });
});
