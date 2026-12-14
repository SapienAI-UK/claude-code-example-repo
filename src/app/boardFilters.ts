import type { BoardLine } from "@/db/queries/incidents";

export type BoardFilters = {
  line: string;
  mode: string;
  status: string;
  details: string;
  /** Minimum Incidents (30d) as typed; "" means no minimum. */
  minIncidents: string;
};

export const EMPTY_FILTERS: BoardFilters = {
  line: "",
  mode: "",
  status: "",
  details: "",
  minIncidents: "",
};

function contains(value: string, query: string) {
  return value.toLocaleLowerCase("en-GB").includes(query.trim().toLocaleLowerCase("en-GB"));
}

function minimumOf(raw: string): number | null {
  if (raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function hasActiveFilters(filters: BoardFilters) {
  return Object.values(filters).some((v) => v.trim() !== "");
}

/** Lines that pass every filter (AND). Empty filters match everything. */
export function filterLines(lines: BoardLine[], filters: BoardFilters): BoardLine[] {
  const min = minimumOf(filters.minIncidents);
  return lines.filter(
    (line) =>
      contains(line.lineName, filters.line) &&
      (filters.mode === "" || line.mode === filters.mode) &&
      (filters.status === "" || line.statusDescription === filters.status) &&
      contains(line.reason ?? "", filters.details) &&
      (min === null || line.incidents30d >= min),
  );
}

/**
 * Distinct values of a dropdown column in the loaded rows, sorted. The current
 * selection is kept even if a refresh removed it, so the control still shows
 * the filter that is being applied.
 */
export function optionsFor(
  lines: BoardLine[],
  column: "mode" | "statusDescription",
  selected: string,
): string[] {
  const values = new Set(lines.map((line) => line[column]));
  if (selected !== "") values.add(selected);
  return [...values].sort((a, b) => a.localeCompare(b, "en-GB"));
}
