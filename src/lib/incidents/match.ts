import { isDisrupted } from "@/lib/tfl/severity";
import { findPlaces } from "./places";

/** Two disruptions count as possibly linked only if they started this close together. */
export const LINK_WINDOW_MINUTES = 15;

export type SnapshotLike = {
  lineId: string;
  lineName: string;
  statusSeverity: number;
  reason: string | null;
  polledAt: string;
};

/** One continuous run of disrupted polls on one line. */
export type Episode = {
  lineId: string;
  lineName: string;
  startedAt: string;
  /** First poll at which the line was no longer disrupted; null while it still is. */
  endedAt: string | null;
  /** Each place named during the episode, with the first reason that named it. */
  places: Map<string, string>;
};

export type LinkCandidate = {
  place: string;
  a: { lineId: string; lineName: string; reason: string; startedAt: string; endedAt: string | null };
  b: { lineId: string; lineName: string; reason: string; startedAt: string; endedAt: string | null };
};

/**
 * Splits snapshots into disruption episodes per line. A line that is already
 * disrupted at its first snapshot is skipped: its real start lies before the
 * window, and a guessed start would make a dismissed pair look new.
 */
export function findEpisodes(snapshots: SnapshotLike[]): Episode[] {
  const byLine = new Map<string, SnapshotLike[]>();
  for (const row of snapshots) {
    const rows = byLine.get(row.lineId) ?? [];
    rows.push(row);
    byLine.set(row.lineId, rows);
  }

  const episodes: Episode[] = [];
  for (const rows of byLine.values()) {
    rows.sort((x, y) => x.polledAt.localeCompare(y.polledAt));
    let current: Episode | null = null;
    let truncated = false;

    for (const [i, row] of rows.entries()) {
      if (!isDisrupted(row.statusSeverity)) {
        if (current && !truncated) {
          current.endedAt = row.polledAt;
          episodes.push(current);
        }
        current = null;
        truncated = false;
        continue;
      }
      if (!current) {
        current = {
          lineId: row.lineId,
          lineName: row.lineName,
          startedAt: row.polledAt,
          endedAt: null,
          places: new Map(),
        };
        truncated = i === 0;
      }
      for (const place of findPlaces(row.reason)) {
        if (!current.places.has(place)) current.places.set(place, row.reason!);
      }
    }
    if (current && !truncated) episodes.push(current);
  }
  return episodes;
}

export function minutesApart(a: string, b: string): number {
  return Math.round(Math.abs(Date.parse(a) - Date.parse(b)) / 60_000);
}

/**
 * Pairs episodes on different lines that name the same place and started
 * within LINK_WINDOW_MINUTES of each other. Side `a` is always the line whose
 * id sorts first, so each pair has one stable key.
 */
export function matchEpisodes(episodes: Episode[]): LinkCandidate[] {
  const sorted = [...episodes].sort((x, y) => x.lineId.localeCompare(y.lineId));
  const candidates: LinkCandidate[] = [];

  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      if (a.lineId === b.lineId) continue;
      if (Math.abs(Date.parse(a.startedAt) - Date.parse(b.startedAt)) > LINK_WINDOW_MINUTES * 60_000) {
        continue;
      }
      const place = [...a.places.keys()].find((p) => b.places.has(p));
      if (!place) continue;

      const side = (e: Episode) => ({
        lineId: e.lineId,
        lineName: e.lineName,
        reason: e.places.get(place)!,
        startedAt: e.startedAt,
        endedAt: e.endedAt,
      });
      candidates.push({ place, a: side(a), b: side(b) });
    }
  }
  return candidates;
}
