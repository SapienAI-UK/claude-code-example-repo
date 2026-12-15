import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type Db } from "../client";
import type { NewSnapshot } from "../schema";
import { replaceSyntheticRows, setDemoMode } from "./demo";
import { getBoardLines, getCachedIncidentCounts, getIncidentCounts } from "./incidentCounts";
import { insertSnapshots } from "./status";

const NOW = new Date("2026-10-31T12:00:00.000Z");
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const GOOD = 10;
const MINOR = 9;
const SEVERE = 6;
const SERVICE_CLOSED = 20;

/** A snapshot `minutesAgo` before NOW. */
const snap = (lineId: string, severity: number, minutesAgo: number): NewSnapshot => ({
  lineId,
  lineName: lineId,
  mode: "tube",
  statusSeverity: severity,
  statusDescription: String(severity),
  reason: null,
  polledAt: new Date(NOW.getTime() - minutesAgo * MINUTE).toISOString(),
});

/** Consecutive 2-minute polls for one line, oldest first, ending `endMinutesAgo` before NOW. */
const run = (lineId: string, severities: number[], endMinutesAgo = 0): NewSnapshot[] =>
  severities.map((severity, i) => snap(lineId, severity, endMinutesAgo + (severities.length - 1 - i) * 2));

let db: Db;
beforeEach(() => {
  db = createDb(":memory:");
  migrate(db, { migrationsFolder: "drizzle" });
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("getIncidentCounts", () => {
  it("counts 5 consecutive disrupted snapshots as one incident", () => {
    insertSnapshots(run("central", [GOOD, MINOR, MINOR, SEVERE, MINOR, MINOR, GOOD]), db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(1);
  });

  it("counts two separate disrupted runs as two incidents", () => {
    insertSnapshots(run("central", [GOOD, MINOR, MINOR, GOOD, GOOD, SEVERE, GOOD]), db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(2);
  });

  it("counts a run that starts at the first in-window snapshot", () => {
    insertSnapshots(run("central", [MINOR, MINOR, GOOD]), db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(1);
  });

  it("does not treat a scheduled closure as a disruption or as a break in one", () => {
    insertSnapshots(run("central", [SERVICE_CLOSED, MINOR, SERVICE_CLOSED, MINOR, GOOD]), db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(2);
  });

  it("counts each line separately", () => {
    insertSnapshots([...run("central", [MINOR, GOOD]), ...run("victoria", [GOOD, MINOR, GOOD, MINOR])], db);
    const counts = getIncidentCounts(NOW, db);
    expect(counts.get("central")).toBe(1);
    expect(counts.get("victoria")).toBe(2);
  });

  it("ignores snapshots older than 30 days", () => {
    insertSnapshots(
      [
        snap("central", MINOR, 31 * DAY / MINUTE),
        snap("central", GOOD, 31 * DAY / MINUTE - 2),
        snap("central", SEVERE, 30 * DAY / MINUTE + 1),
        snap("central", MINOR, 29 * DAY / MINUTE),
        snap("central", GOOD, 29 * DAY / MINUTE - 2),
      ],
      db,
    );
    expect(getIncidentCounts(NOW, db).get("central")).toBe(1);
  });

  it("starts a new incident at the window edge when the run began before it", () => {
    insertSnapshots(
      [snap("central", MINOR, 30 * DAY / MINUTE + 2), snap("central", MINOR, 30 * DAY / MINUTE - 2)],
      db,
    );
    expect(getIncidentCounts(NOW, db).get("central")).toBe(1);
  });

  it("reads only the rows for the current data source", () => {
    insertSnapshots(run("central", [MINOR, GOOD, MINOR, GOOD]), db);
    replaceSyntheticRows(run("central", [MINOR, GOOD]), db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(1);

    setDemoMode(false, db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(2);
  });
});

describe("getCachedIncidentCounts", () => {
  /** Counts how often the episode query runs; the cache-key lookups use the query builder, not db.all. */
  const spyOnCountQuery = () => vi.spyOn(db, "all");

  it("reuses the cached counts when no new poll has arrived", () => {
    insertSnapshots(run("central", [GOOD, MINOR, GOOD]), db);
    const countQuery = spyOnCountQuery();

    const first = getCachedIncidentCounts(NOW, db);
    const second = getCachedIncidentCounts(NOW, db);

    expect(countQuery).toHaveBeenCalledTimes(1);
    expect(second).toBe(first);
    expect(second.get("central")).toBe(1);
  });

  it("recomputes when a newer poll arrives", () => {
    insertSnapshots(run("central", [GOOD, MINOR, GOOD], 2), db);
    const countQuery = spyOnCountQuery();
    expect(getCachedIncidentCounts(NOW, db).get("central")).toBe(1);

    insertSnapshots([snap("central", SEVERE, 0)], db);
    expect(getCachedIncidentCounts(NOW, db).get("central")).toBe(2);
    expect(countQuery).toHaveBeenCalledTimes(2);
  });

  it("recomputes when switching between demo and live", () => {
    insertSnapshots(run("central", [MINOR, GOOD, MINOR, GOOD]), db);
    replaceSyntheticRows(run("central", [MINOR, GOOD]), db);
    expect(getCachedIncidentCounts(NOW, db).get("central")).toBe(1);

    setDemoMode(false, db);
    expect(getCachedIncidentCounts(NOW, db).get("central")).toBe(2);

    setDemoMode(true, db);
    expect(getCachedIncidentCounts(NOW, db).get("central")).toBe(1);
  });

  it("recomputes when demo data is regenerated with the same latest poll time", () => {
    replaceSyntheticRows(run("central", [GOOD, MINOR, GOOD]), db);
    expect(getCachedIncidentCounts(NOW, db).get("central")).toBe(1);

    replaceSyntheticRows(run("central", [MINOR, GOOD, MINOR, GOOD]), db);
    expect(getCachedIncidentCounts(NOW, db).get("central")).toBe(2);
  });

  it("keeps a separate cache for each database", () => {
    insertSnapshots(run("central", [MINOR, GOOD]), db);
    const other = createDb(":memory:");
    migrate(other, { migrationsFolder: "drizzle" });
    insertSnapshots(run("central", [MINOR, GOOD, MINOR, GOOD]), other);

    expect(getCachedIncidentCounts(NOW, db).get("central")).toBe(1);
    expect(getCachedIncidentCounts(NOW, other).get("central")).toBe(2);
  });

  it("is what the board uses", () => {
    insertSnapshots(run("central", [GOOD, MINOR, GOOD]), db);
    const countQuery = spyOnCountQuery();

    getBoardLines(NOW, db);
    getBoardLines(NOW, db);

    expect(countQuery).toHaveBeenCalledTimes(1);
  });
});

describe("getBoardLines", () => {
  it("returns the latest row for every line with its count, and 0 for a line with no snapshots in the window", () => {
    insertSnapshots(
      [
        snap("central", MINOR, 4),
        snap("central", GOOD, 2),
        snap("victoria", MINOR, 40 * DAY / MINUTE),
        snap("victoria", GOOD, 40 * DAY / MINUTE - 2),
        // Latest poll, so both lines appear on the board.
        snap("central", GOOD, 0),
        snap("victoria", GOOD, 0),
      ],
      db,
    );
    const lines = getBoardLines(NOW, db);
    expect(lines.map((l) => [l.lineId, l.incidents30d])).toEqual([
      ["central", 1],
      ["victoria", 0],
    ]);
  });

  it("shows 0 for a line whose snapshots are all older than 30 days", () => {
    insertSnapshots([snap("central", SEVERE, 31 * DAY / MINUTE), snap("central", SEVERE, 31 * DAY / MINUTE - 2)], db);
    expect(getIncidentCounts(NOW, db).has("central")).toBe(false);
    expect(getBoardLines(NOW, db).map((l) => l.incidents30d)).toEqual([0]);
  });

  it("returns an empty list before the first poll", () => {
    expect(getBoardLines(NOW, db)).toEqual([]);
  });
});
