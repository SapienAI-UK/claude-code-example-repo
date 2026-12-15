"use client";

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "gapwatch.board.columnWidths";

export const MIN_COLUMN_WIDTH = 60;

function clamp(width: number) {
  return Math.max(MIN_COLUMN_WIDTH, Math.round(width));
}

/** Saved widths, or null when they don't fit the current columns (e.g. saved for a board with a different column count). */
export function parseSavedWidths(raw: string | null, count: number): number[] | null {
  try {
    const saved = JSON.parse(raw ?? "null");
    if (
      Array.isArray(saved) &&
      saved.length === count &&
      saved.every((w) => typeof w === "number" && Number.isFinite(w))
    ) {
      return saved.map(clamp);
    }
  } catch {
    // Malformed JSON: fall back to the defaults.
  }
  return null;
}

function readSaved(count: number): number[] | null {
  try {
    return parseSavedWidths(localStorage.getItem(STORAGE_KEY), count);
  } catch {
    // Blocked storage: fall back to the defaults.
    return null;
  }
}

/**
 * Column widths in px, saved to localStorage. Saved widths are applied after
 * mount so the server and first client render agree.
 */
export function useColumnWidths(defaults: number[]) {
  const [widths, setWidths] = useState(defaults);

  useEffect(() => {
    const saved = readSaved(defaults.length);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable on the client
    if (saved) setWidths(saved);
  }, [defaults.length]);

  useEffect(() => {
    // `widths` is still the untouched defaults until the user resizes or saved widths load.
    if (widths === defaults) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(widths));
    } catch {
      // Storage full or blocked: the widths still apply for this visit.
    }
  }, [widths, defaults]);

  const setWidth = useCallback((index: number, width: number) => {
    setWidths((current) => current.map((w, i) => (i === index ? clamp(width) : w)));
  }, []);

  return { widths, setWidth };
}
