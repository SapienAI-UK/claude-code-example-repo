import { sql } from "drizzle-orm";
import { NON_DISRUPTED_SEVERITIES } from "@/lib/tfl/severity";
import { getDb, type Db } from "../client";
import type { Snapshot } from "../schema";
import { visibleRows } from "./demo";

export const INCIDENT_WINDOW_DAYS = 30;

export type BoardLine = Snapshot & { incidents30d: number };

// Same rule as isDisrupted(): anything not known to be good service or a closure counts.
const disruptedCase = sql.raw(
  `CASE WHEN status_severity IN (${NON_DISRUPTED_SEVERITIES.join(", ")}) THEN 0 ELSE 1 END`,
);

/**
 * Disruption episodes per line id in the 30 days before `now`. An episode is a
 * run of consecutive disrupted snapshots; a run already in progress when the
 * window opens counts as one. Lines with no episodes are absent from the map.
 */
export function getIncidentCounts(now: Date, db: Db = getDb()): Map<string, number> {
  const since = new Date(now.getTime() - INCIDENT_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();

  // Counted in SQL: 30 days of snapshots is around 400k rows.
  const rows = db.all<{ lineId: string; incidents: number }>(sql`
    WITH flagged AS (
      SELECT line_id,
             ${disruptedCase} AS disrupted,
             LAG(${disruptedCase}) OVER (PARTITION BY line_id ORDER BY polled_at, id) AS previous
      FROM status_snapshots
      WHERE ${visibleRows(db)} AND polled_at >= ${since}
    )
    SELECT line_id AS lineId,
           SUM(CASE WHEN disrupted = 1 AND (previous IS NULL OR previous = 0) THEN 1 ELSE 0 END) AS incidents
    FROM flagged
    GROUP BY line_id
  `);

  return new Map(rows.map((r) => [r.lineId, Number(r.incidents)]));
}

/** Adds each line's 30-day incident count; lines without snapshots in the window get 0. */
export function withIncidentCounts(lines: Snapshot[], now: Date, db: Db = getDb()): BoardLine[] {
  if (lines.length === 0) return [];
  const counts = getIncidentCounts(now, db);
  return lines.map((line) => ({ ...line, incidents30d: counts.get(line.lineId) ?? 0 }));
}
