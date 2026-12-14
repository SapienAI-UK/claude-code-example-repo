import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type Db } from "@/db/client";
import { insertSnapshots } from "@/db/queries/status";
import { createSessionToken, type Role } from "@/lib/auth/session";
import { GET } from "./route";

const state = vi.hoisted(() => ({ token: undefined as string | undefined, db: undefined as unknown }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (state.token ? { value: state.token } : undefined) }),
}));
vi.mock("@/db/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/db/client")>()),
  getDb: () => state.db,
}));

process.env.SESSION_SECRET = "test-secret";

const signIn = (role: Role | null) => {
  state.token = role ? createSessionToken(role, role) : undefined;
};

let db: Db;
beforeEach(() => {
  db = createDb(":memory:");
  migrate(db, { migrationsFolder: "drizzle" });
  state.db = db;

  // Last 20 minutes, one poll every 2 minutes: central has two disrupted runs, victoria none.
  const central = [10, 9, 9, 10, 6, 10, 10, 10, 10, 10, 10];
  const now = Date.now();
  const rows = central.flatMap((severity, i) => {
    const polledAt = new Date(now - (central.length - 1 - i) * 2 * 60_000).toISOString();
    return [
      { lineId: "central", lineName: "Central", mode: "tube", statusSeverity: severity, statusDescription: "test", polledAt },
      { lineId: "victoria", lineName: "Victoria", mode: "tube", statusSeverity: 10, statusDescription: "test", polledAt },
    ];
  });
  insertSnapshots(rows, db);
});

describe("GET /api/status", () => {
  it("rejects signed-out visitors", async () => {
    signIn(null);
    expect((await GET()).status).toBe(401);
  });

  it("returns the 30-day incident count with each line, 0 when there were none", async () => {
    signIn("viewer");
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(
      body.lines.map((l: { lineId: string; incidents30d: number }) => [l.lineId, l.incidents30d]),
    ).toEqual([
      ["central", 2],
      ["victoria", 0],
    ]);
  });
});
