import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type Db } from "../client";
import type { NewSnapshot } from "../schema";
import { getBoardRows } from "./board";
import { replaceSyntheticRows, setDemoMode } from "./demo";
import { getIncidentCounts } from "./incidents";
import { insertSnapshots } from "./status";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const GOOD = 10;
const SEVERE = 6;
const CLOSED = 20;

// One fixed "now" so lines inserted separately share the same latest poll time.
const now = Date.now();

/** One snapshot per severity, 2 minutes apart, ending `endAgoMs` before now. */
function run(lineId: string, severities: number[], endAgoMs = 0): NewSnapshot[] {
  return severities.map((statusSeverity, i) => ({
    lineId,
    lineName: lineId,
    mode: "tube",
    statusSeverity,
    statusDescription: String(statusSeverity),
    reason: null,
    polledAt: new Date(now - endAgoMs - (severities.length - 1 - i) * 2 * MINUTE).toISOString(),
  }));
}

let db: Db;
beforeEach(() => {
  db = createDb(":memory:");
  migrate(db, { migrationsFolder: "drizzle" });
});

describe("getIncidentCounts", () => {
  it("counts a line disrupted for 5 consecutive snapshots as 1", () => {
    insertSnapshots(run("central", [GOOD, SEVERE, SEVERE, SEVERE, SEVERE, SEVERE, GOOD]), db);
    expect(getIncidentCounts(db)).toEqual({ central: 1 });
  });

  it("counts two disrupted runs separated by a non-disrupted snapshot as 2", () => {
    insertSnapshots(run("central", [SEVERE, SEVERE, GOOD, SEVERE, SEVERE]), db);
    expect(getIncidentCounts(db)).toEqual({ central: 2 });
  });

  it("treats a scheduled closure as not disrupted", () => {
    insertSnapshots(run("central", [SEVERE, CLOSED, SEVERE]), db);
    expect(getIncidentCounts(db)).toEqual({ central: 2 });
  });

  it("starts an episode at a line's first snapshot in the window when it is disrupted", () => {
    insertSnapshots(run("central", [SEVERE, SEVERE, GOOD]), db);
    expect(getIncidentCounts(db)).toEqual({ central: 1 });
  });

  it("ignores snapshots older than 30 days", () => {
    insertSnapshots(run("central", [SEVERE, GOOD, SEVERE, GOOD], 31 * DAY), db);
    insertSnapshots(run("district", [SEVERE, GOOD], 31 * DAY), db);
    insertSnapshots(run("central", [GOOD, SEVERE, GOOD]), db);
    expect(getIncidentCounts(db)).toEqual({ central: 1 });
  });

  it("splits a run that crosses the window edge, counting only the part inside", () => {
    // Disrupted before and after the 30-day edge: the outside part is not seen.
    insertSnapshots(run("central", [SEVERE, SEVERE], 30 * DAY + 10 * MINUTE), db);
    insertSnapshots(run("central", [SEVERE, SEVERE, GOOD], 29 * DAY), db);
    expect(getIncidentCounts(db)).toEqual({ central: 1 });
  });

  it("counts only rows from the current data source", () => {
    insertSnapshots(run("central", [SEVERE, GOOD, SEVERE]), db);
    replaceSyntheticRows(run("central", [SEVERE, GOOD, SEVERE, GOOD, SEVERE]), db);

    expect(getIncidentCounts(db)).toEqual({ central: 3 });
    setDemoMode(false, db);
    expect(getIncidentCounts(db)).toEqual({ central: 2 });
  });
});

describe("getBoardRows", () => {
  it("adds incidents30d to each latest row, with 0 for a line with no snapshots in the window", () => {
    insertSnapshots(run("central", [SEVERE, GOOD, SEVERE, GOOD]), db);
    insertSnapshots(run("district", [SEVERE, SEVERE], 40 * DAY), db);
    insertSnapshots(run("district", [GOOD, GOOD]), db);
    const rows = getBoardRows(db);
    expect(Object.fromEntries(rows.map((r) => [r.lineId, r.incidents30d]))).toEqual({
      central: 2,
      district: 0,
    });
  });

  it("gives 0 for a line that has only good snapshots", () => {
    insertSnapshots(run("victoria", [GOOD, GOOD]), db);
    expect(getBoardRows(db)[0].incidents30d).toBe(0);
  });

  it("gives 0 for a line with no snapshots in the window", () => {
    insertSnapshots(run("victoria", [SEVERE, GOOD, SEVERE], 31 * DAY), db);
    const rows = getBoardRows(db);
    expect(rows.map((r) => [r.lineId, r.incidents30d])).toEqual([["victoria", 0]]);
  });
});

describe("incident count cache", () => {
  it("reuses the counts without re-running the count query when no new snapshot arrived", () => {
    insertSnapshots(run("central", [SEVERE, GOOD]), db);
    const all = vi.spyOn(db, "all");

    const first = getIncidentCounts(db);
    expect(all).toHaveBeenCalledTimes(1);
    const second = getIncidentCounts(db);
    expect(all).toHaveBeenCalledTimes(1);
    expect(second).toBe(first);
  });

  it("gives fresh counts after a new snapshot", () => {
    insertSnapshots(run("central", [SEVERE, GOOD], 2 * MINUTE), db);
    expect(getIncidentCounts(db)).toEqual({ central: 1 });

    insertSnapshots(run("central", [SEVERE]), db);
    const all = vi.spyOn(db, "all");
    expect(getIncidentCounts(db)).toEqual({ central: 2 });
    expect(all).toHaveBeenCalledTimes(1);
  });

  it("gives fresh counts after a data-source switch", () => {
    insertSnapshots(run("central", [SEVERE, GOOD, SEVERE]), db);
    replaceSyntheticRows(run("central", [SEVERE]), db);
    expect(getIncidentCounts(db)).toEqual({ central: 1 });

    setDemoMode(false, db);
    expect(getIncidentCounts(db)).toEqual({ central: 2 });

    setDemoMode(true, db);
    expect(getIncidentCounts(db)).toEqual({ central: 1 });
  });
});
