import { describe, expect, it } from "vitest";
import type { BoardRow } from "@/db/queries/incidents";
import { EMPTY_FILTERS, filterRows, optionsFor } from "./boardFilters";

const row = (over: Partial<BoardRow>): BoardRow => ({
  id: 1,
  lineId: "central",
  lineName: "Central",
  mode: "tube",
  statusSeverity: 10,
  statusDescription: "Good Service",
  reason: null,
  isSynthetic: false,
  polledAt: "2026-12-15T08:00:00.000Z",
  incidents30d: 0,
  ...over,
});

const rows: BoardRow[] = [
  row({ lineId: "central", lineName: "Central", incidents30d: 3 }),
  row({
    lineId: "district",
    lineName: "District",
    statusSeverity: 9,
    statusDescription: "Minor Delays",
    reason: "Minor delays due to a SIGNAL failure at Earl's Court.",
    incidents30d: 1,
  }),
  row({ lineId: "victoria", lineName: "Victoria", incidents30d: 0 }),
  row({ lineId: "dlr", lineName: "DLR", mode: "dlr", incidents30d: 5 }),
  row({
    lineId: "elizabeth",
    lineName: "Elizabeth line",
    mode: "elizabeth-line",
    statusSeverity: 6,
    statusDescription: "Severe Delays",
    reason: "Severe delays after a signal failure.",
    incidents30d: 2,
  }),
];

const ids = (result: BoardRow[]) => result.map((r) => r.lineId);

describe("filterRows", () => {
  it("returns every row when no filter is set", () => {
    expect(filterRows(rows, EMPTY_FILTERS)).toHaveLength(rows.length);
  });

  it("matches the Line filter case-insensitively as a contains", () => {
    expect(ids(filterRows(rows, { ...EMPTY_FILTERS, line: "CENT" }))).toEqual(["central"]);
    expect(ids(filterRows(rows, { ...EMPTY_FILTERS, line: "ri" }))).toEqual(["district", "victoria"]);
  });

  it("matches the Details filter against the reason text case-insensitively", () => {
    expect(ids(filterRows(rows, { ...EMPTY_FILTERS, details: "signal" }))).toEqual([
      "district",
      "elizabeth",
    ]);
  });

  it("hides rows without a reason when the Details filter is set", () => {
    expect(ids(filterRows(rows, { ...EMPTY_FILTERS, details: "earl" }))).toEqual(["district"]);
  });

  it("filters Mode and Status by exact value", () => {
    expect(ids(filterRows(rows, { ...EMPTY_FILTERS, mode: "dlr" }))).toEqual(["dlr"]);
    expect(ids(filterRows(rows, { ...EMPTY_FILTERS, status: "Minor Delays" }))).toEqual(["district"]);
  });

  it("hides lines below the Incidents (30d) minimum", () => {
    expect(ids(filterRows(rows, { ...EMPTY_FILTERS, minIncidents: "2" }))).toEqual([
      "central",
      "dlr",
      "elizabeth",
    ]);
  });

  it("ignores an empty or unreadable Incidents minimum", () => {
    expect(filterRows(rows, { ...EMPTY_FILTERS, minIncidents: " " })).toHaveLength(rows.length);
    expect(filterRows(rows, { ...EMPTY_FILTERS, minIncidents: "abc" })).toHaveLength(rows.length);
  });

  it("combines active filters with AND", () => {
    expect(
      ids(filterRows(rows, { ...EMPTY_FILTERS, mode: "tube", minIncidents: "1" })),
    ).toEqual(["central", "district"]);
    expect(
      ids(filterRows(rows, { ...EMPTY_FILTERS, mode: "tube", minIncidents: "1", line: "dis" })),
    ).toEqual(["district"]);
  });

  it("returns nothing when no line matches", () => {
    expect(filterRows(rows, { ...EMPTY_FILTERS, line: "zzz" })).toEqual([]);
  });
});

describe("optionsFor", () => {
  it("lists only the distinct values present in the rows, sorted", () => {
    expect(optionsFor(rows, "mode")).toEqual(["dlr", "elizabeth-line", "tube"]);
    expect(optionsFor(rows, "statusDescription")).toEqual([
      "Good Service",
      "Minor Delays",
      "Severe Delays",
    ]);
  });

  it("keeps the selected value when it is no longer in the rows", () => {
    expect(optionsFor(rows, "mode", "tram")).toEqual(["dlr", "elizabeth-line", "tram", "tube"]);
  });
});
