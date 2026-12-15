import { getDb, type Db } from "../client";
import type { Snapshot } from "../schema";
import { getIncidentCounts } from "./incidents";
import { getLatestStatuses } from "./status";

export type BoardRow = Snapshot & { incidents30d: number };

/** Latest status per line plus its disruption episodes in the last 30 days, for the board page and /api/status. */
export function getBoardRows(db: Db = getDb()): BoardRow[] {
  const counts = getIncidentCounts(db);
  return getLatestStatuses(db).map((line) => ({
    ...line,
    incidents30d: counts[line.lineId] ?? 0,
  }));
}
