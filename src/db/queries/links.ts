import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { findEpisodes, matchEpisodes, minutesApart } from "@/lib/incidents/match";
import { getDb, type Db } from "../client";
import { disruptionLinks, statusSnapshots, type DisruptionLink, type LinkStatus } from "../schema";
import { isDemoMode } from "./demo";

const DAY_MS = 24 * 60 * 60 * 1000;

/** How far back the poller looks for disruptions to pair; longer ones were paired when they began. */
export const LIVE_LOOKBACK_MS = DAY_MS;
/** The Incidents page shows nothing that started before this. */
export const HISTORY_MS = 7 * DAY_MS;

/**
 * Finds disruptions that probably share a cause among the stored polls since
 * `since`, and stores each new pair as a suggestion. Pairs already stored keep
 * their status (so a dismissed pair stays dismissed); only their end times are
 * updated. Returns how many new suggestions were added.
 */
export function detectLinks(
  { synthetic, since }: { synthetic: boolean; since: Date },
  db: Db = getDb(),
): number {
  const rows = db
    .select({
      lineId: statusSnapshots.lineId,
      lineName: statusSnapshots.lineName,
      statusSeverity: statusSnapshots.statusSeverity,
      reason: statusSnapshots.reason,
      polledAt: statusSnapshots.polledAt,
    })
    .from(statusSnapshots)
    .where(
      and(
        eq(statusSnapshots.isSynthetic, synthetic),
        gte(statusSnapshots.polledAt, since.toISOString()),
      ),
    )
    .all();

  const candidates = matchEpisodes(findEpisodes(rows));
  const createdAt = new Date().toISOString();

  return db.transaction((tx) => {
    let added = 0;
    for (const { place, a, b } of candidates) {
      const existing = tx
        .select({ id: disruptionLinks.id })
        .from(disruptionLinks)
        .where(
          and(
            eq(disruptionLinks.isSynthetic, synthetic),
            eq(disruptionLinks.lineAId, a.lineId),
            eq(disruptionLinks.lineAStartedAt, a.startedAt),
            eq(disruptionLinks.lineBId, b.lineId),
            eq(disruptionLinks.lineBStartedAt, b.startedAt),
          ),
        )
        .get();

      if (existing) {
        tx.update(disruptionLinks)
          .set({ lineAEndedAt: a.endedAt, lineBEndedAt: b.endedAt })
          .where(eq(disruptionLinks.id, existing.id))
          .run();
        continue;
      }

      tx.insert(disruptionLinks)
        .values({
          place,
          lineAId: a.lineId,
          lineAName: a.lineName,
          lineAReason: a.reason,
          lineAStartedAt: a.startedAt,
          lineAEndedAt: a.endedAt,
          lineBId: b.lineId,
          lineBName: b.lineName,
          lineBReason: b.reason,
          lineBStartedAt: b.startedAt,
          lineBEndedAt: b.endedAt,
          isSynthetic: synthetic,
          createdAt,
        })
        .run();
      added++;
    }
    return added;
  });
}

export type LinkSide = {
  lineId: string;
  lineName: string;
  reason: string;
  startedAt: string;
  endedAt: string | null;
};

export type LinkView = {
  id: number;
  place: string;
  status: LinkStatus;
  decidedBy: string | null;
  decidedAt: string | null;
  isSynthetic: boolean;
  minutesApart: number;
  sides: [LinkSide, LinkSide];
};

export type Incident = {
  /** Id of the incident's first link; stable while its links don't change. */
  id: number;
  live: boolean;
  startedAt: string;
  /** When the last of its lines recovered; null while live. */
  endedAt: string | null;
  isSynthetic: boolean;
  lines: { lineId: string; lineName: string }[];
  links: LinkView[];
};

function toView(link: DisruptionLink): LinkView {
  return {
    id: link.id,
    place: link.place,
    status: link.status,
    decidedBy: link.decidedBy,
    decidedAt: link.decidedAt,
    isSynthetic: link.isSynthetic,
    minutesApart: minutesApart(link.lineAStartedAt, link.lineBStartedAt),
    sides: [
      {
        lineId: link.lineAId,
        lineName: link.lineAName,
        reason: link.lineAReason,
        startedAt: link.lineAStartedAt,
        endedAt: link.lineAEndedAt,
      },
      {
        lineId: link.lineBId,
        lineName: link.lineBName,
        reason: link.lineBReason,
        startedAt: link.lineBStartedAt,
        endedAt: link.lineBEndedAt,
      },
    ],
  };
}

/** Links for the data the app is showing (demo or live) that started in the last 7 days. */
function recentLinks(status: LinkStatus, db: Db, now: Date): LinkView[] {
  const since = new Date(now.getTime() - HISTORY_MS).toISOString();
  return db
    .select()
    .from(disruptionLinks)
    .where(
      and(
        eq(disruptionLinks.isSynthetic, isDemoMode(db)),
        eq(disruptionLinks.status, status),
        gte(sql`min(${disruptionLinks.lineAStartedAt}, ${disruptionLinks.lineBStartedAt})`, since),
      ),
    )
    .orderBy(desc(disruptionLinks.lineAStartedAt), asc(disruptionLinks.id))
    .all()
    .map(toView);
}

const nodeKey = (side: LinkSide) => `${side.lineId}|${side.startedAt}`;

/**
 * Confirmed links grouped into incidents: a disruption linked to a second, and
 * the second to a third, makes one incident covering all three. Live
 * incidents come first, then the rest, newest first.
 */
export function getIncidents(db: Db = getDb(), now: Date = new Date()): Incident[] {
  const links = recentLinks("confirmed", db, now);

  const parent = new Map<string, string>();
  const find = (key: string): string => {
    let root = key;
    while (parent.get(root) !== root) root = parent.get(root)!;
    parent.set(key, root);
    return root;
  };
  for (const link of links) {
    for (const side of link.sides) if (!parent.has(nodeKey(side))) parent.set(nodeKey(side), nodeKey(side));
    parent.set(find(nodeKey(link.sides[0])), find(nodeKey(link.sides[1])));
  }

  const groups = new Map<string, LinkView[]>();
  for (const link of links) {
    const root = find(nodeKey(link.sides[0]));
    groups.set(root, [...(groups.get(root) ?? []), link]);
  }

  const incidents = [...groups.values()].map((group): Incident => {
    const disruptions = new Map(group.flatMap((link) => link.sides.map((s) => [nodeKey(s), s])));
    const all = [...disruptions.values()];
    const live = all.some((s) => s.endedAt === null);
    const lines = new Map(all.map((s) => [s.lineId, { lineId: s.lineId, lineName: s.lineName }]));
    return {
      id: Math.min(...group.map((link) => link.id)),
      live,
      startedAt: all.map((s) => s.startedAt).sort()[0],
      endedAt: live ? null : all.map((s) => s.endedAt!).sort().at(-1)!,
      isSynthetic: group[0].isSynthetic,
      lines: [...lines.values()].sort((x, y) => x.lineName.localeCompare(y.lineName)),
      links: group.sort((x, y) => x.sides[0].startedAt.localeCompare(y.sides[0].startedAt)),
    };
  });

  return incidents.sort(
    (x, y) => Number(y.live) - Number(x.live) || y.startedAt.localeCompare(x.startedAt),
  );
}

/** Suggestions waiting for an admin. */
export function getSuggestedLinks(db: Db = getDb(), now: Date = new Date()): LinkView[] {
  return recentLinks("suggested", db, now);
}

/** Links an admin dismissed; they can be put back with "undo". */
export function getDismissedLinks(db: Db = getDb(), now: Date = new Date()): LinkView[] {
  return recentLinks("dismissed", db, now);
}

export type LinkAction = "confirm" | "dismiss" | "undo";

const TRANSITIONS: Record<LinkAction, { from: LinkStatus; to: LinkStatus }> = {
  confirm: { from: "suggested", to: "confirmed" },
  dismiss: { from: "suggested", to: "dismissed" },
  undo: { from: "dismissed", to: "suggested" },
};

export function isLinkAction(value: unknown): value is LinkAction {
  return typeof value === "string" && Object.hasOwn(TRANSITIONS, value);
}

/**
 * Applies an admin's decision to a link the app is currently showing.
 * Returns false if there is no such link or it isn't in a state the action
 * applies to (for example confirming a dismissed link).
 */
export function decideLink(
  id: number,
  action: LinkAction,
  username: string,
  db: Db = getDb(),
): boolean {
  const { from, to } = TRANSITIONS[action];
  const decided = to === "suggested" ? { decidedBy: null, decidedAt: null } : {
    decidedBy: username,
    decidedAt: new Date().toISOString(),
  };
  const result = db
    .update(disruptionLinks)
    .set({ status: to, ...decided })
    .where(
      and(
        eq(disruptionLinks.id, id),
        eq(disruptionLinks.status, from),
        eq(disruptionLinks.isSynthetic, isDemoMode(db)),
      ),
    )
    .run();
  return result.changes === 1;
}
