import { describe, expect, it } from "vitest";
import { MIN_COLUMN_WIDTH, parseSavedWidths } from "./useColumnWidths";

describe("parseSavedWidths", () => {
  it("ignores widths saved for a board with a different number of columns", () => {
    expect(parseSavedWidths(JSON.stringify([160, 140, 180, 400]), 5)).toBeNull();
  });

  it("uses saved widths that match the columns, clamped to the minimum", () => {
    expect(parseSavedWidths(JSON.stringify([160, 140, 180, 400, 10]), 5)).toEqual([
      160,
      140,
      180,
      400,
      MIN_COLUMN_WIDTH,
    ]);
  });

  it("ignores missing or malformed values without throwing", () => {
    expect(parseSavedWidths(null, 5)).toBeNull();
    expect(parseSavedWidths("not json", 5)).toBeNull();
    expect(parseSavedWidths(JSON.stringify([1, 2, "x", 4, 5]), 5)).toBeNull();
  });
});
