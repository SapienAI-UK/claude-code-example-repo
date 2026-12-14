import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "../client";
import type { NewSnapshot } from "../schema";
import { setDemoMode, replaceSyntheticRows } from "./demo";
import { getIncidentCounts, withIncidentCounts } from "./incidents";
import { getLatestStatuses, insertSnapshots } from "./status";

const NOW = new Date("2026-12-14T12:00:00.000Z");
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const GOOD = 10;
const MINOR = 9;
const SEVERE = 6;
const CLOSED = 20;

/** One snapshot per severity, 2 minutes apart, ending `endAgoMs` before NOW. */
function run(lineId: string, severities: number[], endAgoMs = 0): NewSnapshot[] {
  return severities.map((statusSeverity, i) => ({
    lineId,
    lineName: lineId,
    mode: "tube",
    statusSeverity,
    statusDescription: String(statusSeverity),
    reason: null,
    polledAt: new Date(
      NOW.getTime() - endAgoMs - (severities.length - 1 - i) * 2 * MINUTE,
    ).toISOString(),
  }));
}

let db: Db;
beforeEach(() => {
  db = createDb(":memory:");
  migrate(db, { migrationsFolder: "drizzle" });
});

describe("getIncidentCounts", () => {
  it("counts 5 consecutive disrupted snapshots as one incident", () => {
    insertSnapshots(run("central", [GOOD, MINOR, MINOR, SEVERE, MINOR, MINOR, GOOD]), db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(1);
  });

  it("counts two separate disrupted runs as two", () => {
    insertSnapshots(run("central", [GOOD, MINOR, MINOR, GOOD, GOOD, SEVERE, GOOD]), db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(2);
  });

  it("does not treat a scheduled closure as a disruption", () => {
    insertSnapshots(run("central", [CLOSED, CLOSED, GOOD, MINOR, CLOSED, MINOR]), db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(2);
  });

  it("counts a run already disrupted at the window start as one", () => {
    // Disrupted from 31 days ago until 29 days ago, at daily intervals, then good.
    const rows = [31, 30.5, 29.9, 29].map((daysAgo) => ({
      ...run("central", [MINOR])[0],
      polledAt: new Date(NOW.getTime() - daysAgo * DAY).toISOString(),
    }));
    insertSnapshots([...rows, ...run("central", [GOOD], 28 * DAY)], db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(1);
  });

  it("ignores snapshots older than 30 days", () => {
    insertSnapshots(
      [
        ...run("central", [MINOR, GOOD, SEVERE, GOOD], 31 * DAY),
        ...run("central", [GOOD, GOOD], DAY),
      ],
      db,
    );
    expect(getIncidentCounts(NOW, db).get("central") ?? 0).toBe(0);
  });

  it("orders by poll time, not insertion order", () => {
    const rows = run("central", [MINOR, GOOD, MINOR]);
    insertSnapshots([rows[2], rows[0], rows[1]], db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(2);
  });

  it("counts each line separately", () => {
    insertSnapshots(
      [...run("central", [MINOR, MINOR, GOOD]), ...run("victoria", [GOOD, MINOR, GOOD, MINOR])],
      db,
    );
    const counts = getIncidentCounts(NOW, db);
    expect(counts.get("central")).toBe(1);
    expect(counts.get("victoria")).toBe(2);
  });
});

describe("withIncidentCounts", () => {
  it("no snapshots gives 0", () => {
    insertSnapshots(
      [...run("central", [MINOR, GOOD], 40 * DAY), ...run("central", [GOOD]), ...run("victoria", [MINOR])],
      db,
    );
    const lines = withIncidentCounts(getLatestStatuses(db), NOW, db);
    expect(lines.map((l) => [l.lineId, l.incidents30d])).toEqual([
      ["central", 0],
      ["victoria", 1],
    ]);
  });

  it("returns an empty list when there are no lines", () => {
    expect(withIncidentCounts([], NOW, db)).toEqual([]);
  });
});

describe("demo and live data", () => {
  beforeEach(() => {
    insertSnapshots(run("central", [MINOR, GOOD, MINOR, GOOD, MINOR]), db);
    replaceSyntheticRows(run("central", [MINOR, GOOD]), db);
  });

  it("counts only demo rows in demo mode", () => {
    expect(getIncidentCounts(NOW, db).get("central")).toBe(1);
  });

  it("counts only live rows in live mode", () => {
    setDemoMode(false, db);
    expect(getIncidentCounts(NOW, db).get("central")).toBe(3);
  });
});
