import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/**
 * One row per line per poll. The poller writes a full set of rows every
 * two minutes, so "share of samples that were disrupted" is a fair proxy
 * for "share of time disrupted".
 */
export const statusSnapshots = sqliteTable(
  "status_snapshots",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    lineId: text("line_id").notNull(),
    lineName: text("line_name").notNull(),
    mode: text("mode").notNull(),
    statusSeverity: integer("status_severity").notNull(),
    statusDescription: text("status_description").notNull(),
    reason: text("reason"),
    isSynthetic: integer("is_synthetic", { mode: "boolean" }).notNull().default(false),
    /** ISO-8601 UTC, e.g. 2026-10-06T08:14:00.000Z */
    polledAt: text("polled_at").notNull(),
  },
  (t) => [
    index("idx_snapshots_polled_at").on(t.polledAt),
    index("idx_snapshots_line_id").on(t.lineId),
    index("idx_snapshots_is_synthetic").on(t.isSynthetic),
  ],
);

export type Snapshot = typeof statusSnapshots.$inferSelect;
export type NewSnapshot = typeof statusSnapshots.$inferInsert;

export const LINK_STATUSES = ["suggested", "confirmed", "dismissed"] as const;
export type LinkStatus = (typeof LINK_STATUSES)[number];

/**
 * A pair of disruptions on different lines that probably share a cause.
 * Side `a` is the line whose id sorts first. A disruption is identified by
 * its line and start time, so the unique index stops a dismissed pair from
 * being suggested again for the same disruptions.
 */
export const disruptionLinks = sqliteTable(
  "disruption_links",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    place: text("place").notNull(),
    lineAId: text("line_a_id").notNull(),
    lineAName: text("line_a_name").notNull(),
    lineAReason: text("line_a_reason").notNull(),
    lineAStartedAt: text("line_a_started_at").notNull(),
    /** First poll at which line A was no longer disrupted; null while it still is. */
    lineAEndedAt: text("line_a_ended_at"),
    lineBId: text("line_b_id").notNull(),
    lineBName: text("line_b_name").notNull(),
    lineBReason: text("line_b_reason").notNull(),
    lineBStartedAt: text("line_b_started_at").notNull(),
    lineBEndedAt: text("line_b_ended_at"),
    status: text("status", { enum: LINK_STATUSES }).notNull().default("suggested"),
    decidedBy: text("decided_by"),
    decidedAt: text("decided_at"),
    isSynthetic: integer("is_synthetic", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("uniq_links_pair").on(
      t.isSynthetic,
      t.lineAId,
      t.lineAStartedAt,
      t.lineBId,
      t.lineBStartedAt,
    ),
    index("idx_links_status").on(t.status),
  ],
);

export type DisruptionLink = typeof disruptionLinks.$inferSelect;

/** Small key/value store for app state that must survive restarts, e.g. whether demo data is shown. */
export const appSettings = sqliteTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
