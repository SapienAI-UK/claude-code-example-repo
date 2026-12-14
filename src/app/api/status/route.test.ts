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

  const now = Date.now();
  const rows = [];
  for (const [m, severity] of [[6, 9], [4, 10], [2, 9], [0, 10]] as const) {
    for (const lineId of ["central", "victoria"]) {
      const s = lineId === "central" ? severity : 10;
      rows.push({
        lineId,
        lineName: lineId,
        mode: "tube",
        statusSeverity: s,
        statusDescription: s === 10 ? "Good Service" : "Minor Delays",
        reason: null,
        polledAt: new Date(now - m * 60_000).toISOString(),
      });
    }
  }
  insertSnapshots(rows, db);
});

describe("GET /api/status", () => {
  it("returns incidents30d on every line", async () => {
    signIn("viewer");
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.lines.map((l: { lineId: string; incidents30d: number }) => [l.lineId, l.incidents30d])).toEqual([
      ["central", 2],
      ["victoria", 0],
    ]);
  });

  it("rejects signed-out visitors", async () => {
    signIn(null);
    expect((await GET()).status).toBe(401);
  });
});
