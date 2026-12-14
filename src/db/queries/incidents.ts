import { and, asc, gte } from "drizzle-orm";
import { isDisrupted } from "@/lib/tfl/severity";
import { getDb, type Db } from "../client";
import { visibleRows } from "./demo";
import { getLatestStatuses } from "./status";
import { statusSnapshots, type Snapshot } from "../schema";

const WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Disruption episodes per line in the 30 days before `now`. An episode is a run
 * of consecutive disrupted snapshots for one line. Lines without an episode are
 * absent from the map, so read counts with `?? 0`.
 */
export function getIncidentCounts30d(now: Date = new Date(), db: Db = getDb()): Map<string, number> {
  // polledAt is stored as a UTC ISO string, so string comparison orders by time.
  const since = new Date(now.getTime() - WINDOW_MS).toISOString();

  const rows = db
    .select({ lineId: statusSnapshots.lineId, statusSeverity: statusSnapshots.statusSeverity })
    .from(statusSnapshots)
    .where(and(visibleRows(db), gte(statusSnapshots.polledAt, since)))
    .orderBy(asc(statusSnapshots.lineId), asc(statusSnapshots.polledAt))
    .all();

  const counts = new Map<string, number>();
  let currentLine: string | null = null;
  let wasDisrupted = false;

  for (const row of rows) {
    if (row.lineId !== currentLine) {
      currentLine = row.lineId;
      wasDisrupted = false;
    }
    const disrupted = isDisrupted(row.statusSeverity);
    if (disrupted && !wasDisrupted) {
      counts.set(row.lineId, (counts.get(row.lineId) ?? 0) + 1);
    }
    wasDisrupted = disrupted;
  }

  return counts;
}

export type BoardLine = Snapshot & { incidents30d: number };

/** Latest status of each line with its 30-day episode count, for the live board. */
export function getBoardLines(now: Date = new Date(), db: Db = getDb()): BoardLine[] {
  const counts = getIncidentCounts30d(now, db);
  return getLatestStatuses(db).map((line) => ({
    ...line,
    incidents30d: counts.get(line.lineId) ?? 0,
  }));
}
