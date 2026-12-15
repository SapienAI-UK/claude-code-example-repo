import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDb } from "@/db/client";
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

beforeEach(() => {
  const db = createDb(":memory:");
  migrate(db, { migrationsFolder: "drizzle" });
  state.db = db;

  const now = Date.now();
  // Central: minor, good, minor = 2 episodes. Victoria: good throughout = 0.
  const rows = [9, 10, 9].flatMap((centralSeverity, i) =>
    (
      [
        ["central", centralSeverity],
        ["victoria", 10],
      ] as const
    ).map(([lineId, severity]) => ({
      lineId,
      lineName: lineId,
      mode: "tube",
      statusSeverity: severity,
      statusDescription: severity === 10 ? "Good Service" : "Minor Delays",
      reason: null,
      polledAt: new Date(now - (2 - i) * 2 * 60_000).toISOString(),
    })),
  );
  insertSnapshots(rows, state.db as never);
});

describe("GET /api/status", () => {
  it("rejects signed-out visitors", async () => {
    signIn(null);
    expect((await GET()).status).toBe(401);
  });

  it("gives each line an incidents30d count", async () => {
    signIn("viewer");
    const body = await (await GET()).json();
    expect(
      body.lines.map((l: { lineId: string; incidents30d: number }) => [l.lineId, l.incidents30d]),
    ).toEqual([
      ["central", 2],
      ["victoria", 0],
    ]);
  });
});
