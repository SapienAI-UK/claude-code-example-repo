import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "@/db/client";
import { setDemoMode } from "@/db/queries/demo";
import { getIncidentCounts30d } from "@/db/queries/incidents";
import { insertSnapshots } from "@/db/queries/status";
import type { NewSnapshot } from "@/db/schema";

// Severity codes: 10 good, 9 minor delays, 6 severe delays, 2 suspended, 20 service closed (not a disruption).
const GOOD = 10;
const MINOR = 9;
const SEVERE = 6;
const CLOSED = 20;

const NOW = new Date("2026-10-31T12:00:00.000Z");
const POLL_MS = 2 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

let db: Db;

beforeEach(() => {
  db = createDb(":memory:");
  migrate(db, { migrationsFolder: "drizzle" });
});

/** One snapshot per severity, 2 minutes apart, the first `startsAgoMs` before NOW. */
function series(
  lineId: string,
  severities: number[],
  startsAgoMs: number,
  isSynthetic = false,
): NewSnapshot[] {
  return severities.map((statusSeverity, i) => ({
    lineId,
    lineName: lineId,
    mode: "tube",
    statusSeverity,
    statusDescription: "test",
    isSynthetic,
    polledAt: new Date(NOW.getTime() - startsAgoMs + i * POLL_MS).toISOString(),
  }));
}

/** Contract: a Map of lineId -> episode count; lines with no episodes may be absent, so read with `?? 0`. */
function countFor(lineId: string, now: Date = NOW): number {
  return getIncidentCounts30d(now, db).get(lineId) ?? 0;
}

describe("getIncidentCounts30d", () => {
  it("counts 5 consecutive disrupted snapshots as 1 episode", () => {
    insertSnapshots(series("central", [GOOD, MINOR, MINOR, MINOR, MINOR, MINOR, GOOD], 2 * DAY_MS), db);
    expect(countFor("central")).toBe(1);
  });

  it("counts two separate disrupted runs as 2 episodes", () => {
    insertSnapshots(
      series("central", [GOOD, MINOR, MINOR, GOOD, SEVERE, SEVERE, SEVERE, GOOD], 2 * DAY_MS),
      db,
    );
    expect(countFor("central")).toBe(2);
  });

  it("treats a change between two disrupted severities as the same episode", () => {
    insertSnapshots(series("central", [GOOD, MINOR, SEVERE, MINOR, GOOD], 2 * DAY_MS), db);
    expect(countFor("central")).toBe(1);
  });

  it("treats a non-disruption status such as service closed as ending an episode", () => {
    insertSnapshots(series("central", [MINOR, CLOSED, MINOR], 2 * DAY_MS), db);
    expect(countFor("central")).toBe(2);
  });

  it("counts an episode that is still ongoing in the latest snapshot", () => {
    insertSnapshots(series("central", [GOOD, GOOD, MINOR, MINOR], 1 * DAY_MS), db);
    expect(countFor("central")).toBe(1);
  });

  it("counts an episode that starts at the first snapshot in the window", () => {
    insertSnapshots(series("central", [MINOR, MINOR, GOOD], 2 * DAY_MS), db);
    expect(countFor("central")).toBe(1);
  });

  it("ignores snapshots older than 30 days", () => {
    insertSnapshots(series("central", [GOOD, MINOR, MINOR, GOOD], 45 * DAY_MS), db);
    expect(countFor("central")).toBe(0);
  });

  it("counts only the in-window episodes when old ones also exist", () => {
    insertSnapshots(
      [
        ...series("central", [GOOD, MINOR, MINOR, GOOD], 45 * DAY_MS),
        ...series("central", [GOOD, SEVERE, GOOD], 5 * DAY_MS),
      ],
      db,
    );
    expect(countFor("central")).toBe(1);
  });

  it("returns 0 for a line with no snapshots", () => {
    insertSnapshots(series("central", [GOOD, MINOR, GOOD], 2 * DAY_MS), db);
    expect(countFor("victoria")).toBe(0);
  });

  it("returns 0 for every line when the table is empty", () => {
    expect(countFor("central")).toBe(0);
    expect(getIncidentCounts30d(NOW, db).size).toBe(0);
  });

  it("returns 0 for a line that was never disrupted", () => {
    insertSnapshots(series("central", [GOOD, GOOD, GOOD], 2 * DAY_MS), db);
    expect(countFor("central")).toBe(0);
  });

  it("counts each line independently, even when their polls interleave", () => {
    insertSnapshots(
      [
        ...series("central", [GOOD, MINOR, GOOD, MINOR, GOOD], 2 * DAY_MS),
        ...series("victoria", [GOOD, GOOD, SEVERE, SEVERE, GOOD], 2 * DAY_MS),
        ...series("jubilee", [GOOD, GOOD, GOOD, GOOD, GOOD], 2 * DAY_MS),
      ],
      db,
    );
    expect(countFor("central")).toBe(2);
    expect(countFor("victoria")).toBe(1);
    expect(countFor("jubilee")).toBe(0);
  });

  it("orders snapshots by polledAt, not by insertion order", () => {
    const rows = series("central", [GOOD, MINOR, MINOR, GOOD], 2 * DAY_MS);
    insertSnapshots([rows[3], rows[1], rows[0], rows[2]], db);
    expect(countFor("central")).toBe(1);
  });

  it("measures the window from the supplied `now`", () => {
    insertSnapshots(series("central", [GOOD, MINOR, GOOD], 20 * DAY_MS), db);
    expect(countFor("central", NOW)).toBe(1);
    expect(countFor("central", new Date(NOW.getTime() + 20 * DAY_MS))).toBe(0);
  });

  describe("live vs demo data", () => {
    it("counts only real rows when demo mode is off", () => {
      insertSnapshots(
        [
          ...series("central", [GOOD, MINOR, GOOD], 2 * DAY_MS),
          ...series("central", [GOOD, SEVERE, GOOD, SEVERE, GOOD], 3 * DAY_MS, true),
        ],
        db,
      );
      expect(countFor("central")).toBe(1);
    });

    it("counts only synthetic rows when demo mode is on", () => {
      insertSnapshots(
        [
          ...series("central", [GOOD, MINOR, GOOD], 2 * DAY_MS),
          ...series("central", [GOOD, SEVERE, GOOD, SEVERE, GOOD], 3 * DAY_MS, true),
        ],
        db,
      );
      expect(setDemoMode(true, db)).toBe(true);
      expect(countFor("central")).toBe(2);
    });

    it("does not interleave real and synthetic rows into one episode", () => {
      insertSnapshots(
        [
          ...series("central", [MINOR, GOOD, MINOR], 2 * DAY_MS),
          ...series("central", [GOOD, GOOD, GOOD], 2 * DAY_MS, true).map((r) => ({
            ...r,
            polledAt: new Date(Date.parse(r.polledAt) + 1000).toISOString(),
          })),
        ],
        db,
      );
      expect(countFor("central")).toBe(2);
    });
  });
});
