import { desc, eq, sql } from "drizzle-orm";
import { NON_DISRUPTED_SEVERITIES } from "@/lib/tfl/severity";
import { getDb, type Db } from "../client";
import { statusSnapshots, type Snapshot } from "../schema";
import { isDemoMode } from "./demo";
import { getLatestStatuses } from "./status";

export const INCIDENT_WINDOW_DAYS = 30;

/** A board row: the line's latest snapshot plus its disruption episodes in the last 30 days. */
export type BoardLine = Snapshot & { incidents30d: number };

const disruptedCase = sql`CASE WHEN status_severity IN (${sql.join(
  NON_DISRUPTED_SEVERITIES.map((severity) => sql`${severity}`),
  sql`, `,
)}) THEN 0 ELSE 1 END`;

/**
 * Distinct disruption episodes per line id in the 30 days before `now`.
 * An episode is a run of consecutive disrupted snapshots; it starts at a
 * disrupted snapshot whose previous in-window snapshot was not disrupted
 * (or that is the line's first in-window snapshot). Lines with no episodes
 * are absent from the map.
 */
export function getIncidentCounts(now: Date = new Date(), db: Db = getDb()): Map<string, number> {
  const since = new Date(now.getTime() - INCIDENT_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const rows = db.all<{ lineId: string; incidents: number }>(sql`
    WITH flagged AS (
      SELECT line_id,
             ${disruptedCase} AS disrupted,
             LAG(${disruptedCase}) OVER (PARTITION BY line_id ORDER BY polled_at, id) AS previous
      FROM status_snapshots
      WHERE is_synthetic = ${isDemoMode(db) ? 1 : 0}
        AND polled_at >= ${since}
    )
    SELECT line_id AS lineId,
           SUM(CASE WHEN disrupted = 1 AND (previous IS NULL OR previous = 0) THEN 1 ELSE 0 END) AS incidents
    FROM flagged
    GROUP BY line_id
  `);

  return new Map(rows.map((row) => [row.lineId, Number(row.incidents)]));
}

/**
 * Counts from the last computation, per database connection, so tests on
 * separate in-memory databases never share an entry. The count query takes
 * about a second on 90 days of demo data, and the board asks every minute
 * while polls arrive only every 2, so reuse until the data changes.
 */
const countsCache = new WeakMap<Db, { key: string; counts: ReadonlyMap<string, number> }>();

/**
 * Identifies the data the counts were computed from: the source and its
 * newest row. Snapshots are only ever appended, so every poll (and every
 * demo regeneration, even within the same 2-minute slot) raises the highest
 * id. Looked up by id, not MAX(polled_at): the id walk is a covering-index
 * seek, while MAX(polled_at) scans every demo row (100+ ms on 90 days).
 */
function dataVersion(db: Db): string {
  const demo = isDemoMode(db);
  const newest = db
    .select({ id: statusSnapshots.id, polledAt: statusSnapshots.polledAt })
    .from(statusSnapshots)
    .where(eq(statusSnapshots.isSynthetic, demo))
    .orderBy(desc(statusSnapshots.id))
    .limit(1)
    .get();
  return JSON.stringify([demo ? "demo" : "live", newest?.id ?? null, newest?.polledAt ?? null]);
}

/**
 * `getIncidentCounts`, reused until a newer poll arrives or the data source
 * changes. Between polls the 30-day window drifts by at most 2 minutes,
 * which is not worth a recount.
 */
export function getCachedIncidentCounts(
  now: Date = new Date(),
  db: Db = getDb(),
): ReadonlyMap<string, number> {
  const key = dataVersion(db);
  const cached = countsCache.get(db);
  if (cached?.key === key) return cached.counts;

  const counts = getIncidentCounts(now, db);
  countsCache.set(db, { key, counts });
  return counts;
}

/** Rows from the most recent poll, each with its 30-day incident count (0 when none). */
export function getBoardLines(now: Date = new Date(), db: Db = getDb()): BoardLine[] {
  const counts = getCachedIncidentCounts(now, db);
  return getLatestStatuses(db).map((line) => ({
    ...line,
    incidents30d: counts.get(line.lineId) ?? 0,
  }));
}
