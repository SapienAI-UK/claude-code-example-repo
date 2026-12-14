import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "../client";
import { disruptionLinks, type NewSnapshot } from "../schema";
import { deleteSyntheticRows, replaceSyntheticRows, setDemoMode } from "./demo";
import {
  decideLink,
  detectLinks,
  getDismissedLinks,
  getIncidents,
  getSuggestedLinks,
} from "./links";
import { insertSnapshots } from "./status";

const NOW = new Date();
const MIN = 60_000;
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * MIN).toISOString();

/**
 * Polls every 2 minutes for the `window` minutes before NOW. Each disruption
 * runs from `from` minutes ago until `to` minutes ago (0 = still disrupted).
 */
function history(
  disruptions: { line: string; from: number; to?: number; reason: string }[],
  window = 120,
): NewSnapshot[] {
  const rows: NewSnapshot[] = [];
  const lines = [...new Set(disruptions.map((d) => d.line))];
  for (let m = window; m >= 0; m -= 2) {
    for (const line of lines) {
      const d = disruptions.find((x) => x.line === line && m <= x.from && m > (x.to ?? -1));
      rows.push({
        lineId: line,
        lineName: line[0].toUpperCase() + line.slice(1),
        mode: "tube",
        statusSeverity: d ? 6 : 10,
        statusDescription: d ? "Severe Delays" : "Good Service",
        reason: d?.reason ?? null,
        polledAt: ago(m),
      });
    }
  }
  return rows;
}

/** A single insert of several days of polls exceeds what Drizzle builds in one statement. */
function insertInChunks(rows: NewSnapshot[]) {
  for (let i = 0; i < rows.length; i += 1000) insertSnapshots(rows.slice(i, i + 1000), db);
}

const since = (minutes: number) => new Date(NOW.getTime() - minutes * MIN);

let db: Db;
beforeEach(() => {
  db = createDb(":memory:");
  migrate(db, { migrationsFolder: "drizzle" });
});

describe("detectLinks", () => {
  it("suggests a link when two lines name the same place within 15 minutes", () => {
    insertSnapshots(
      history([
        { line: "circle", from: 40, reason: "Severe delays due to a signal failure at Baker Street." },
        { line: "metropolitan", from: 34, reason: "Minor delays after a signal failure at Baker Street." },
      ]),
      db,
    );
    expect(detectLinks({ synthetic: false, since: since(120) }, db)).toBe(1);

    const [link] = getSuggestedLinks(db, NOW);
    expect(link.place).toBe("Baker Street");
    expect(link.minutesApart).toBe(6);
    expect(link.sides.map((s) => s.lineId)).toEqual(["circle", "metropolitan"]);
    expect(link.sides[0].reason).toContain("Baker Street");
    expect(link.sides[0].startedAt).toBe(ago(40));
    expect(link.sides[1].startedAt).toBe(ago(34));
  });

  it("does not suggest disruptions more than 15 minutes apart", () => {
    insertSnapshots(
      history([
        { line: "circle", from: 60, reason: "Signal failure at Baker Street." },
        { line: "metropolitan", from: 40, reason: "Signal failure at Baker Street." },
      ]),
      db,
    );
    expect(detectLinks({ synthetic: false, since: since(120) }, db)).toBe(0);
  });

  it("does not suggest disruptions at different places", () => {
    insertSnapshots(
      history([
        { line: "circle", from: 40, reason: "Signal failure at Baker Street." },
        { line: "metropolitan", from: 40, reason: "Signal failure at Wembley Park." },
      ]),
      db,
    );
    expect(detectLinks({ synthetic: false, since: since(120) }, db)).toBe(0);
  });

  it("does not suggest the same pair twice, and keeps the end times current", () => {
    const disruptions = [
      { line: "circle", from: 40, reason: "Signal failure at Baker Street." },
      { line: "district", from: 38, reason: "Signal failure at Baker Street." },
    ];
    insertSnapshots(history(disruptions), db);
    detectLinks({ synthetic: false, since: since(120) }, db);
    expect(getSuggestedLinks(db, NOW)[0].sides[0].endedAt).toBeNull();

    insertSnapshots(
      [
        { lineId: "circle", lineName: "Circle", mode: "tube", statusSeverity: 10, statusDescription: "Good Service", polledAt: new Date(NOW.getTime() + MIN).toISOString() },
      ],
      db,
    );
    expect(detectLinks({ synthetic: false, since: since(120) }, db)).toBe(0);
    const links = getSuggestedLinks(db, NOW);
    expect(links).toHaveLength(1);
    expect(links[0].sides[0].endedAt).not.toBeNull();
  });

  it("never suggests a dismissed pair again for the same disruptions", () => {
    insertSnapshots(
      history([
        { line: "circle", from: 40, reason: "Signal failure at Baker Street." },
        { line: "district", from: 38, reason: "Signal failure at Baker Street." },
      ]),
      db,
    );
    detectLinks({ synthetic: false, since: since(120) }, db);
    const [link] = getSuggestedLinks(db, NOW);
    expect(decideLink(link.id, "dismiss", "admin", db)).toBe(true);

    expect(detectLinks({ synthetic: false, since: since(120) }, db)).toBe(0);
    expect(getSuggestedLinks(db, NOW)).toEqual([]);
    expect(getDismissedLinks(db, NOW).map((l) => l.id)).toEqual([link.id]);
  });
});

describe("deciding links", () => {
  beforeEach(() => {
    insertSnapshots(
      history([
        { line: "circle", from: 40, reason: "Signal failure at Baker Street." },
        { line: "district", from: 38, reason: "Signal failure at Baker Street." },
      ]),
      db,
    );
    detectLinks({ synthetic: false, since: since(120) }, db);
  });

  it("confirming turns a suggestion into an incident", () => {
    const [link] = getSuggestedLinks(db, NOW);
    expect(getIncidents(db, NOW)).toEqual([]);
    expect(decideLink(link.id, "confirm", "admin", db)).toBe(true);

    expect(getSuggestedLinks(db, NOW)).toEqual([]);
    const [incident] = getIncidents(db, NOW);
    expect(incident.lines.map((l) => l.lineId)).toEqual(["circle", "district"]);
    expect(incident.live).toBe(true);
    expect(incident.links[0].decidedBy).toBe("admin");
  });

  it("dismissing hides the link from suggestions and incidents; undo puts it back", () => {
    const [link] = getSuggestedLinks(db, NOW);
    decideLink(link.id, "dismiss", "admin", db);
    expect(getSuggestedLinks(db, NOW)).toEqual([]);
    expect(getIncidents(db, NOW)).toEqual([]);

    expect(decideLink(link.id, "undo", "admin", db)).toBe(true);
    expect(getSuggestedLinks(db, NOW).map((l) => l.id)).toEqual([link.id]);
    expect(getDismissedLinks(db, NOW)).toEqual([]);
  });

  it("refuses actions that don't apply to the link's state", () => {
    const [link] = getSuggestedLinks(db, NOW);
    expect(decideLink(link.id, "undo", "admin", db)).toBe(false);
    decideLink(link.id, "dismiss", "admin", db);
    expect(decideLink(link.id, "confirm", "admin", db)).toBe(false);
    expect(decideLink(999, "confirm", "admin", db)).toBe(false);
  });
});

describe("getIncidents", () => {
  it("joins A-B and B-C into one incident", () => {
    insertSnapshots(
      history([
        { line: "circle", from: 40, reason: "Signal failure at Baker Street." },
        { line: "district", from: 38, reason: "Signal failure at Baker Street and a fire alert at Victoria." },
        { line: "victoria", from: 36, reason: "Fire alert at Victoria." },
      ]),
      db,
    );
    detectLinks({ synthetic: false, since: since(120) }, db);
    const suggested = getSuggestedLinks(db, NOW);
    expect(suggested).toHaveLength(2);
    for (const link of suggested) decideLink(link.id, "confirm", "admin", db);

    const incidents = getIncidents(db, NOW);
    expect(incidents).toHaveLength(1);
    expect(incidents[0].lines.map((l) => l.lineId)).toEqual(["circle", "district", "victoria"]);
    expect(incidents[0].links).toHaveLength(2);
  });

  it("lists live incidents first and leaves out anything older than 7 days", () => {
    const day = 24 * 60;
    insertInChunks(
      history(
        [
          // Ended 2 days ago.
          { line: "circle", from: 2 * day + 40, to: 2 * day, reason: "Signal failure at Baker Street." },
          { line: "district", from: 2 * day + 38, to: 2 * day, reason: "Signal failure at Baker Street." },
          // Still going.
          { line: "central", from: 20, reason: "Track fault at Bank." },
          { line: "northern", from: 18, reason: "Track fault at Bank." },
          // Eight days ago.
          { line: "jubilee", from: 8 * day + 40, to: 8 * day, reason: "Fire alert at Waterloo." },
          { line: "bakerloo", from: 8 * day + 38, to: 8 * day, reason: "Fire alert at Waterloo." },
        ],
        9 * day,
      ),
    );
    detectLinks({ synthetic: false, since: since(9 * day) }, db);
    // The 8-day-old pair is stored but out of range for the page.
    expect(getSuggestedLinks(db, NOW)).toHaveLength(2);
    for (const link of getSuggestedLinks(db, NOW)) decideLink(link.id, "confirm", "admin", db);

    const incidents = getIncidents(db, NOW);
    expect(incidents.map((i) => [i.live, i.lines.map((l) => l.lineId)])).toEqual([
      [true, ["central", "northern"]],
      [false, ["circle", "district"]],
    ]);
    expect(incidents[1].endedAt).toBe(ago(2 * day));
  });
});

describe("demo mode", () => {
  const demoPair = () =>
    history([
      { line: "circle", from: 40, reason: "Signal failure at Baker Street." },
      { line: "district", from: 38, reason: "Signal failure at Baker Street." },
    ]);

  it("shows demo links, tagged, only while demo mode is on", () => {
    replaceSyntheticRows(demoPair(), db);
    detectLinks({ synthetic: true, since: since(120) }, db);
    const [link] = getSuggestedLinks(db, NOW);
    expect(link.isSynthetic).toBe(true);
    decideLink(link.id, "confirm", "admin", db);
    expect(getIncidents(db, NOW)[0].isSynthetic).toBe(true);

    setDemoMode(false, db);
    expect(getIncidents(db, NOW)).toEqual([]);
    expect(getSuggestedLinks(db, NOW)).toEqual([]);
    // An admin in live mode can't decide demo links either.
    expect(decideLink(link.id, "dismiss", "admin", db)).toBe(false);
  });

  it("keeps real and demo links apart", () => {
    insertSnapshots(demoPair(), db);
    detectLinks({ synthetic: false, since: since(120) }, db);
    replaceSyntheticRows(demoPair(), db);
    detectLinks({ synthetic: true, since: since(120) }, db);

    expect(getSuggestedLinks(db, NOW).map((l) => l.isSynthetic)).toEqual([true]);
    setDemoMode(false, db);
    expect(getSuggestedLinks(db, NOW).map((l) => l.isSynthetic)).toEqual([false]);
  });

  it("clearing demo data removes demo links", () => {
    replaceSyntheticRows(demoPair(), db);
    detectLinks({ synthetic: true, since: since(120) }, db);
    expect(db.select().from(disruptionLinks).all()).toHaveLength(1);
    deleteSyntheticRows(db);
    expect(db.select().from(disruptionLinks).all()).toEqual([]);
  });
});
