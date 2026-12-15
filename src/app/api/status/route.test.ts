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
  insertSnapshots(
    [6, 10, 6].map((statusSeverity, i) => ({
      lineId: "central",
      lineName: "Central",
      mode: "tube",
      statusSeverity,
      statusDescription: String(statusSeverity),
      reason: null,
      polledAt: new Date(now - (2 - i) * 2 * 60_000).toISOString(),
    })),
    db,
  );
});

describe("GET /api/status", () => {
  it("rejects signed-out visitors", async () => {
    signIn(null);
    expect((await GET()).status).toBe(401);
  });

  it("includes incidents30d on each line", async () => {
    signIn("viewer");
    const body = await (await GET()).json();
    expect(body.lines).toHaveLength(1);
    expect(body.lines[0]).toMatchObject({ lineId: "central", incidents30d: 2 });
  });
});
