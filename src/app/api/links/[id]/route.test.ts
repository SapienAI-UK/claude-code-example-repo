import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type Db } from "@/db/client";
import { detectLinks, getSuggestedLinks } from "@/db/queries/links";
import { insertSnapshots } from "@/db/queries/status";
import { createSessionToken, type Role } from "@/lib/auth/session";
import { GET as getIncidents } from "../../incidents/route";
import { PATCH } from "./route";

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

const patch = (id: number, action: string) =>
  PATCH(
    new Request(`http://localhost/api/links/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ action }),
    }),
    { params: Promise.resolve({ id: String(id) }) },
  );

let db: Db;
let linkId: number;
beforeEach(() => {
  db = createDb(":memory:");
  migrate(db, { migrationsFolder: "drizzle" });
  state.db = db;

  const now = Date.now();
  const rows = [];
  for (let m = 60; m >= 0; m -= 2) {
    for (const [lineId, from] of [["circle", 40], ["district", 36]] as const) {
      const on = m <= from;
      rows.push({
        lineId,
        lineName: lineId,
        mode: "tube",
        statusSeverity: on ? 6 : 10,
        statusDescription: on ? "Severe Delays" : "Good Service",
        reason: on ? "Signal failure at Baker Street." : null,
        polledAt: new Date(now - m * 60_000).toISOString(),
      });
    }
  }
  insertSnapshots(rows, db);
  detectLinks({ synthetic: false, since: new Date(now - 2 * 60 * 60_000) }, db);
  linkId = getSuggestedLinks(db)[0].id;
});

describe("PATCH /api/links/[id]", () => {
  it("rejects signed-out visitors and viewers without changing the link", async () => {
    signIn(null);
    expect((await patch(linkId, "confirm")).status).toBe(401);
    signIn("viewer");
    for (const action of ["confirm", "dismiss", "undo"]) {
      expect((await patch(linkId, action)).status).toBe(403);
    }
    expect(getSuggestedLinks(db).map((l) => l.id)).toEqual([linkId]);
  });

  it("lets an admin confirm, and refuses a second decision", async () => {
    signIn("admin");
    expect((await patch(linkId, "confirm")).status).toBe(200);
    expect((await patch(linkId, "dismiss")).status).toBe(409);
  });

  it("rejects unknown actions and ids", async () => {
    signIn("admin");
    expect((await patch(linkId, "delete")).status).toBe(400);
    expect((await patch(0, "confirm")).status).toBe(404);
  });
});

describe("GET /api/incidents", () => {
  it("gives viewers confirmed incidents only", async () => {
    signIn("viewer");
    const body = await (await getIncidents()).json();
    expect(Object.keys(body)).toEqual(["incidents"]);
  });

  it("gives admins suggested and dismissed links too", async () => {
    signIn("admin");
    const body = await (await getIncidents()).json();
    expect(body.suggested.map((l: { id: number }) => l.id)).toEqual([linkId]);
    expect(body.dismissed).toEqual([]);
  });

  it("rejects signed-out visitors", async () => {
    signIn(null);
    expect((await getIncidents()).status).toBe(401);
  });
});
