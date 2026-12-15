import { sql } from "drizzle-orm";
import { NON_DISRUPTED_SEVERITIES } from "@/lib/tfl/severity";
import { getDb, type Db } from "../client";
import type { Snapshot } from "../schema";
import { visibleRows } from "./demo";
import { getLatestStatuses } from "./status";

const WINDOW_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** A board row: the line's latest snapshot plus its disruption episodes in the last 30 days. */
export type BoardRow = Snapshot & { incidents30d: number };

// Built from a constant list in code, never from request input.
const NON_DISRUPTED = sql.raw(NON_DISRUPTED_SEVERITIES.join(", "));

/**
 * Disruption episodes per line id for snapshots polled in the 30 days up to `now`.
 * An episode is a run of consecutive disrupted snapshots; one already running at the
 * window's start counts once. Lines with no snapshots in the window are absent.
 */
export function getIncidentCounts(now: Date = new Date(), db: Db = getDb()): Map<string, number> {
  const since = new Date(now.getTime() - WINDOW_DAYS * DAY_MS).toISOString();

  // Counted in SQL: demo data holds ~720 polls per line per day.
  const rows = db.all<{ lineId: string; incidents: number }>(sql`
    WITH ordered AS (
      SELECT line_id,
             status_severity NOT IN (${NON_DISRUPTED}) AS disrupted,
             LAG(status_severity NOT IN (${NON_DISRUPTED})) OVER (
               PARTITION BY line_id ORDER BY polled_at, id
             ) AS prev_disrupted
      FROM status_snapshots
      WHERE ${visibleRows(db)} AND polled_at >= ${since}
    )
    SELECT line_id AS lineId,
           SUM(CASE WHEN disrupted = 1 AND COALESCE(prev_disrupted, 0) = 0 THEN 1 ELSE 0 END) AS incidents
    FROM ordered
    GROUP BY line_id
  `);

  return new Map(rows.map((r) => [r.lineId, Number(r.incidents)]));
}

// One poll interval. The count query takes ~750 ms on 90 days of demo data and
// better-sqlite3 blocks the event loop, so run it once per poll, not once per request.
const CACHE_MS = 2 * 60 * 1000;

type CachedCounts = { key: string; computedAt: number; counts: Map<string, number> };
const countCache = new WeakMap<Db, CachedCounts>();

/** Latest status per line with its 30-day incident count, for the board and `/api/status`. */
export function getBoardRows(now: Date = new Date(), db: Db = getDb()): BoardRow[] {
  const latest = getLatestStatuses(db);
  // A new poll or a demo/live switch changes the latest polledAt, so it invalidates the cache.
  const key = latest[0]?.polledAt ?? "";
  let cached = countCache.get(db);
  if (!cached || cached.key !== key || now.getTime() - cached.computedAt > CACHE_MS) {
    cached = { key, computedAt: now.getTime(), counts: getIncidentCounts(now, db) };
    countCache.set(db, cached);
  }
  const counts = cached.counts;
  return latest.map((line) => ({
    ...line,
    incidents30d: counts.get(line.lineId) ?? 0,
  }));
}
