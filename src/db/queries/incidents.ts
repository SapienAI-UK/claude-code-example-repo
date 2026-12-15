import { desc, eq, sql } from "drizzle-orm";
import { NON_DISRUPTED_SEVERITIES } from "@/lib/tfl/severity";
import { getDb, type Db } from "../client";
import { statusSnapshots } from "../schema";
import { isDemoMode } from "./demo";

export const INCIDENT_WINDOW_DAYS = 30;

/** Episode count per line id. Lines with no episode in the window are absent. */
export type IncidentCounts = Record<string, number>;

// Trusted constants from severity.ts, so sql.raw is safe here.
const disruptedCase = sql.raw(
  `CASE WHEN status_severity IN (${NON_DISRUPTED_SEVERITIES.join(", ")}) THEN 0 ELSE 1 END`,
);

/**
 * Counts disruption episodes per line: a disrupted snapshot whose previous
 * snapshot in the window (for that line) was not disrupted, or that is the
 * line's first snapshot in the window.
 */
export function countIncidentsByLine(
  synthetic: boolean,
  now: Date = new Date(),
  db: Db = getDb(),
): IncidentCounts {
  const since = new Date(now.getTime() - INCIDENT_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const rows = db.all<{ lineId: string; incidents: number }>(sql`
    WITH windowed AS (
      SELECT line_id,
             ${disruptedCase} AS disrupted,
             LAG(${disruptedCase}) OVER (PARTITION BY line_id ORDER BY polled_at, id) AS previous
      FROM status_snapshots
      WHERE is_synthetic = ${synthetic ? 1 : 0} AND polled_at >= ${since}
    )
    SELECT line_id AS lineId,
           SUM(CASE WHEN disrupted = 1 AND (previous IS NULL OR previous = 0) THEN 1 ELSE 0 END) AS incidents
    FROM windowed
    GROUP BY line_id
  `);

  return Object.fromEntries(rows.map((r) => [r.lineId, r.incidents]));
}

type CacheEntry = { key: string; counts: IncidentCounts };

// Keyed by connection so each in-memory test database gets its own cache.
const cache = new WeakMap<Db, CacheEntry>();

/**
 * Incident counts for the visible data source, reused until a new snapshot
 * arrives or the data source switches. Keyed on the newest row id rather
 * than MAX(polled_at), which has to scan the demo rows.
 */
export function getIncidentCounts(db: Db = getDb()): IncidentCounts {
  const synthetic = isDemoMode(db);
  const newest = db
    .select({ id: statusSnapshots.id })
    .from(statusSnapshots)
    .where(eq(statusSnapshots.isSynthetic, synthetic))
    .orderBy(desc(statusSnapshots.id))
    .limit(1)
    .get();
  const key = `${synthetic ? "demo" : "live"}:${newest?.id ?? 0}`;

  const cached = cache.get(db);
  if (cached?.key === key) return cached.counts;

  const counts = countIncidentsByLine(synthetic, new Date(), db);
  cache.set(db, { key, counts });
  return counts;
}
