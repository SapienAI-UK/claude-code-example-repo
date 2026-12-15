import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "../client";
import type { NewSnapshot } from "../schema";
import { replaceSyntheticRows, setDemoMode } from "./demo";
import { getBoardRows, getIncidentCounts } from "./incidents";
import { insertSnapshots } from "./status";

const NOW = new Date("2026-12-15T12:00:00.000Z");
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const GOOD = 10;
const MINOR = 9;
const SEVERE = 6;
const CLOSED = 20;

/** `minutesAgo` before NOW, so tests read as "this many minutes back". */
const snap = (lineId: string, minutesAgo: number, severity: number): NewSnapshot => ({
  lineId,
  lineName: lineId,
  mode: "tube",
  statusSeverity: severity,
  statusDescription: String(severity),
  reason: null,
  polledAt: new Date(NOW.getTime() - minutesAgo * MINUTE).toISOString(),
});

/** One snapshot every 2 minutes, oldest first, ending `endMinutesAgo` before NOW. */
const series = (lineId: string, severities: number[], endMinutesAgo = 0): NewSnapshot[] =>
  severities.map((severity, i) =>
    snap(lineId, endMinutesAgo + (severities.length - 1 - i) * 2, severity),
  );

let db: Db;
beforeEach(() => {
  db = createDb(":memory:");
  migrate(db, { migrationsFolder: "drizzle" });
});

describe("getIncidentCounts", () => {
  it("5 consecutive = 1", () => {
    insertSnapshots(series("central", [GOOD, MINOR, MINOR, SEVERE, MINOR, MINOR, GOOD]), db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(1);
  });

  it("two runs = 2", () => {
    insertSnapshots(series("central", [MINOR, MINOR, GOOD, SEVERE, SEVERE]), db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(2);
  });

  it("treats a scheduled closure as not disrupted, so it ends an episode", () => {
    insertSnapshots(series("central", [CLOSED, MINOR, CLOSED, MINOR]), db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(2);
  });

  it("older than 30 days ignored", () => {
    const old = 30 * 24 * 60 + 60; // 30 days and an hour back
    insertSnapshots(
      [
        snap("central", old + 4, MINOR),
        snap("central", old + 2, GOOD),
        snap("central", old, SEVERE),
        snap("central", 10, GOOD),
        snap("central", 8, MINOR),
        snap("central", 6, GOOD),
      ],
      db,
    );
    expect(getIncidentCounts(NOW, db).get("central")).toBe(1);
  });

  it("no snapshots = 0", () => {
    // The latest poll, and so every board row, is older than the window.
    const stale = (31 * DAY) / MINUTE;
    insertSnapshots([snap("central", stale + 2, MINOR), snap("victoria", stale + 2, GOOD)], db);
    insertSnapshots([snap("central", stale, MINOR), snap("victoria", stale, MINOR)], db);

    expect(getIncidentCounts(NOW, db).size).toBe(0);
    expect(getBoardRows(NOW, db).map((r) => [r.lineId, r.incidents30d])).toEqual([
      ["central", 0],
      ["victoria", 0],
    ]);
  });

  it("an episode already running at the window's start counts as 1", () => {
    const edge = 30 * 24 * 60; // the window's first minute
    insertSnapshots(
      [
        snap("central", edge + 4, MINOR), // outside: started before the window
        snap("central", edge + 2, MINOR), // outside
        snap("central", edge, MINOR), // inside: first snapshot in the window, still disrupted
        snap("central", edge - 2, MINOR),
        snap("central", edge - 4, GOOD),
      ],
      db,
    );
    expect(getIncidentCounts(NOW, db).get("central")).toBe(1);
  });

  it("ignores synthetic rows in live mode", () => {
    insertSnapshots(series("central", [MINOR, GOOD, MINOR]), db);
    replaceSyntheticRows(series("central", [MINOR, GOOD, MINOR, GOOD, MINOR]), db);
    setDemoMode(false, db);

    expect(getIncidentCounts(NOW, db).get("central")).toBe(2);
  });

  it("ignores real rows in demo mode", () => {
    insertSnapshots(series("central", [MINOR, GOOD, MINOR]), db);
    replaceSyntheticRows(series("central", [MINOR, GOOD, MINOR, GOOD, MINOR]), db);

    expect(getIncidentCounts(NOW, db).get("central")).toBe(3);
  });

  it("does not let the other source's rows join or split an episode", () => {
    // Interleaved: real good rows between synthetic disrupted rows must not split the demo run.
    insertSnapshots([snap("central", 5, GOOD), snap("central", 3, GOOD)], db);
    replaceSyntheticRows([snap("central", 6, MINOR), snap("central", 4, MINOR), snap("central", 2, MINOR)], db);

    expect(getIncidentCounts(NOW, db).get("central")).toBe(1);
    setDemoMode(false, db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(0);
  });
});

describe("getBoardRows", () => {
  it("adds incidents30d to each latest status", () => {
    insertSnapshots(series("central", [MINOR, GOOD, MINOR, GOOD]), db);
    insertSnapshots(series("victoria", [GOOD, GOOD, GOOD, GOOD]), db);

    expect(getBoardRows(NOW, db).map((r) => [r.lineId, r.incidents30d])).toEqual([
      ["central", 2],
      ["victoria", 0],
    ]);
  });

  it("reuses the counts until a new poll arrives", () => {
    insertSnapshots(series("central", [GOOD, MINOR, GOOD], 2), db);
    expect(getBoardRows(NOW, db)[0].incidents30d).toBe(1);

    // An older disrupted snapshot leaves the latest poll unchanged, so the cached count stays.
    insertSnapshots([snap("central", 20, MINOR)], db);
    expect(getBoardRows(NOW, db)[0].incidents30d).toBe(1);

    // A new poll moves the latest polledAt and recounts.
    insertSnapshots([snap("central", 0, GOOD)], db);
    expect(getBoardRows(NOW, db)[0].incidents30d).toBe(2);
  });
});
