import type { BoardLine } from "@/db/queries/incidents";

/** Empty string means "no filter" for every field. */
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

function contains(haystack: string | null, needle: string) {
  if (needle.trim() === "") return true;
  return (haystack ?? "").toLocaleLowerCase("en-GB").includes(needle.trim().toLocaleLowerCase("en-GB"));
}

export function filterLines(lines: BoardLine[], filters: BoardFilters) {
  const min = filters.minIncidents.trim() === "" ? NaN : Number(filters.minIncidents);
  return lines.filter(
    (line) =>
      contains(line.lineName, filters.line) &&
      (filters.mode === "" || line.mode === filters.mode) &&
      (filters.status === "" || line.statusDescription === filters.status) &&
      contains(line.reason, filters.details) &&
      (Number.isNaN(min) || line.incidents30d >= min),
  );
}

/**
 * Distinct values present in the loaded rows, sorted. The current selection is
 * kept even if a refresh removed it, so the dropdown never shows a filter other
 * than the one being applied.
 */
export function optionsFor(lines: BoardLine[], pick: (line: BoardLine) => string, selected: string) {
  const values = new Set(lines.map(pick));
  if (selected !== "") values.add(selected);
  return [...values].sort((a, b) => a.localeCompare(b, "en-GB"));
}
