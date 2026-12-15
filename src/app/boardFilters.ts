import type { BoardRow } from "@/db/queries/incidents";

/** Empty strings mean "no filter" for every field. */
export type BoardFilters = {
  line: string;
  mode: string;
  status: string;
  details: string;
  minIncidents: string;
};

export const EMPTY_FILTERS: BoardFilters = {
  line: "",
  mode: "",
  status: "",
  details: "",
  minIncidents: "",
};

function contains(value: string | null, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return (value ?? "").toLowerCase().includes(needle);
}

function parseMinimum(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Rows that pass every active filter. */
export function filterRows(rows: BoardRow[], filters: BoardFilters): BoardRow[] {
  const minimum = parseMinimum(filters.minIncidents);
  return rows.filter(
    (row) =>
      contains(row.lineName, filters.line) &&
      (filters.mode === "" || row.mode === filters.mode) &&
      (filters.status === "" || row.statusDescription === filters.status) &&
      contains(row.reason, filters.details) &&
      (minimum === null || (row.incidents30d ?? 0) >= minimum),
  );
}

/**
 * Distinct values of one field across the rows, sorted for the dropdown. A value that is
 * selected but gone after a refresh is kept, so the select never shows a choice it isn't using.
 */
export function optionsFor(
  rows: BoardRow[],
  field: "mode" | "statusDescription",
  selected = "",
): string[] {
  const values = new Set(rows.map((row) => row[field]).filter((v): v is string => Boolean(v)));
  if (selected) values.add(selected);
  return [...values].sort((a, b) => a.localeCompare(b, "en-GB"));
}
