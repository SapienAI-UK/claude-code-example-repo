import { sql } from "drizzle-orm";
import { NON_DISRUPTED_SEVERITIES } from "@/lib/tfl/severity";
import { getDb, type Db } from "../client";
import { isDemoMode } from "./demo";
import { getLatestStatuses } from "./status";
import type { Snapshot } from "../schema";

const WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

// Built from the severity table, so the disruption rule stays defined in one place.
const disruptedCase = sql.raw(
  `CASE WHEN status_severity IN (${NON_DISRUPTED_SEVERITIES.join(", ")}) THEN 0 ELSE 1 END`,
);

/**
 * Disruption episodes per line in the 30 days before `now`. An episode is a run
 * of consecutive disrupted snapshots for one line. Lines without an episode are
 * absent from the map, so read counts with `?? 0`.
 *
 * Counted in SQLite: the window holds hundreds of thousands of snapshots and this
 * runs on every board load and refresh, so only one row per line comes back.
 */
export function getIncidentCounts30d(now: Date = new Date(), db: Db = getDb()): Map<string, number> {
  // polledAt is stored as a UTC ISO string, so string comparison orders by time.
  const since = new Date(now.getTime() - WINDOW_MS).toISOString();

  // An episode starts at a disrupted snapshot whose previous in-window snapshot for
  // the same line wasn't disrupted (or that has none).
  const rows = db.all<{ lineId: string; episodes: number }>(sql`
    WITH flagged AS (
      SELECT line_id,
             ${disruptedCase} AS disrupted,
             LAG(${disruptedCase}, 1, 0) OVER (PARTITION BY line_id ORDER BY polled_at) AS was_disrupted
      FROM status_snapshots
      WHERE is_synthetic = ${isDemoMode(db) ? 1 : 0} AND polled_at >= ${since}
    )
    SELECT line_id AS lineId, COUNT(*) AS episodes
    FROM flagged
    WHERE disrupted = 1 AND was_disrupted = 0
    GROUP BY line_id
  `);

  return new Map(rows.map((row) => [row.lineId, row.episodes]));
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
