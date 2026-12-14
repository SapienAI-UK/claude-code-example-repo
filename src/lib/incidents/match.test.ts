import { describe, expect, it } from "vitest";
import { findEpisodes, matchEpisodes, type SnapshotLike } from "./match";

const GOOD = 10;
const SEVERE = 6;
const MINOR = 9;

const at = (minute: number) => new Date(Date.UTC(2026, 9, 6, 8, minute)).toISOString();

/** One snapshot per line every 2 minutes from 08:00 to 09:00; `disrupted` maps a line to [startMinute, endMinute, reason]. */
function polls(disrupted: Record<string, [number, number, string]>): SnapshotLike[] {
  const rows: SnapshotLike[] = [];
  for (let minute = 0; minute <= 60; minute += 2) {
    for (const [lineId, [start, end, reason]] of Object.entries(disrupted)) {
      const on = minute >= start && minute < end;
      rows.push({
        lineId,
        lineName: lineId[0].toUpperCase() + lineId.slice(1),
        statusSeverity: on ? SEVERE : GOOD,
        reason: on ? reason : null,
        polledAt: at(minute),
      });
    }
  }
  return rows;
}

describe("findEpisodes", () => {
  it("records start, end and the places named", () => {
    const [episode] = findEpisodes(
      polls({ central: [10, 20, "Severe delays due to a signal failure at Bank."] }),
    );
    expect(episode).toMatchObject({ lineId: "central", startedAt: at(10), endedAt: at(20) });
    expect([...episode.places.keys()]).toEqual(["Bank"]);
  });

  it("leaves the end open while the line is still disrupted", () => {
    const [episode] = findEpisodes(polls({ central: [50, 999, "Signal failure at Bank."] }));
    expect(episode.endedAt).toBeNull();
  });

  it("skips a disruption already under way at the start of the window", () => {
    expect(findEpisodes(polls({ central: [0, 20, "Signal failure at Bank."] }))).toEqual([]);
  });

  it("keeps the first reason that named each place", () => {
    const rows = polls({ central: [10, 30, "Severe delays due to a signal failure at Bank."] });
    for (const row of rows) {
      if (row.polledAt >= at(20) && row.reason) {
        row.statusSeverity = MINOR;
        row.reason = "Minor delays while we recover from an earlier signal failure at Bank.";
      }
    }
    const [episode] = findEpisodes(rows);
    expect(episode.places.get("Bank")).toBe("Severe delays due to a signal failure at Bank.");
    expect(episode.endedAt).toBe(at(30));
  });
});

describe("matchEpisodes", () => {
  it("links two lines that name the same place and started within 15 minutes", () => {
    const [link, ...rest] = matchEpisodes(
      findEpisodes(
        polls({
          metropolitan: [10, 40, "METROPOLITAN LINE: Severe delays due to a signal failure at Baker Street."],
          circle: [14, 40, "Minor delays due to an earlier signal failure at Baker Street."],
        }),
      ),
    );
    expect(rest).toEqual([]);
    expect(link.place).toBe("Baker Street");
    // Sides are ordered by line id.
    expect(link.a).toMatchObject({ lineId: "circle", startedAt: at(14) });
    expect(link.b).toMatchObject({ lineId: "metropolitan", startedAt: at(10) });
    expect(link.b.reason).toContain("signal failure at Baker Street");
  });

  it("links disruptions exactly 15 minutes apart", () => {
    const episodes = findEpisodes(
      polls({
        central: [10, 40, "Signal failure at Bank."],
        northern: [24, 40, "Signal failure at Bank."],
      }),
    );
    // Starts land on even minutes, so nudge one to exactly 15 minutes apart.
    episodes.find((e) => e.lineId === "northern")!.startedAt = at(25);
    expect(matchEpisodes(episodes)).toHaveLength(1);
  });

  it("does not link disruptions that started more than 15 minutes apart", () => {
    expect(
      matchEpisodes(
        findEpisodes(
          polls({
            central: [10, 60, "Signal failure at Bank."],
            northern: [28, 60, "Signal failure at Bank."],
          }),
        ),
      ),
    ).toEqual([]);
  });

  it("does not link disruptions that name different places", () => {
    expect(
      matchEpisodes(
        findEpisodes(
          polls({
            central: [10, 30, "Signal failure at Bank."],
            northern: [10, 30, "Signal failure at Camden Town."],
          }),
        ),
      ),
    ).toEqual([]);
  });

  it("does not link reasons that name no station", () => {
    expect(
      matchEpisodes(
        findEpisodes(
          polls({
            central: [10, 30, "Reduced service due to train crew availability."],
            northern: [10, 30, "Reduced service due to train crew availability."],
          }),
        ),
      ),
    ).toEqual([]);
  });

  it("matches either station of a section", () => {
    const [link] = matchEpisodes(
      findEpisodes(
        polls({
          jubilee: [10, 30, "Part closure between Baker Street and Finchley Road."],
          metropolitan: [12, 30, "Minor delays due to a track fault at Finchley Road."],
        }),
      ),
    );
    expect(link.place).toBe("Finchley Road");
  });
});
