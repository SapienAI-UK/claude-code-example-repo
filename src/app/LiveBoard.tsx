"use client";

import { useEffect, useRef, useState } from "react";
import type { BoardLine } from "@/db/queries/incidents";
import { categorise, isDisrupted } from "@/lib/tfl/severity";
import {
  EMPTY_FILTERS,
  filterLines,
  hasActiveFilters,
  optionsFor,
  type BoardFilters,
} from "./boardFilters";
import { StatusBadge } from "./components/StatusBadge";
import { lineColour } from "./lineColours";
import { MIN_COLUMN_WIDTH, useColumnWidths } from "./useColumnWidths";
import styles from "./board.module.css";

const REFRESH_MS = 60 * 1000;
const KEY_STEP = 10;
const MAX_COLUMN_WIDTH = 800;

const COLUMNS = ["Line", "Mode", "Status", "Details", "Incidents (30d)"];
const DEFAULT_WIDTHS = [160, 140, 180, 400, 150];

/** Id of a column's header cell, so each filter cell can name its column with `headers`. */
const columnId = (index: number) => `board-col-${index}`;

const countFormat = new Intl.NumberFormat("en-GB");

function ResizeHandle({
  label,
  width,
  onResize,
}: {
  label: string;
  width: number;
  onResize: (width: number) => void;
}) {
  const drag = useRef<{ startX: number; startWidth: number } | null>(null);

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${label} column`}
      aria-valuenow={width}
      aria-valuemin={MIN_COLUMN_WIDTH}
      aria-valuemax={MAX_COLUMN_WIDTH}
      tabIndex={0}
      className={styles.handle}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { startX: e.clientX, startWidth: width };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const next = drag.current.startWidth + e.clientX - drag.current.startX;
        onResize(Math.min(MAX_COLUMN_WIDTH, next));
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") onResize(width - KEY_STEP);
        else if (e.key === "ArrowRight") onResize(Math.min(MAX_COLUMN_WIDTH, width + KEY_STEP));
        else return;
        e.preventDefault();
      }}
    />
  );
}

function FilterText({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className={styles.filter}>
      <span className={styles.visuallyHidden}>{label}</span>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function FilterSelect({
  label,
  allLabel,
  options,
  value,
  onChange,
}: {
  label: string;
  allLabel: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className={styles.filter}>
      <span className={styles.visuallyHidden}>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Second header row: kept apart from the column titles so no control overlaps a resize handle. */
export function FilterRow({
  lines,
  filters,
  onChange,
}: {
  lines: BoardLine[];
  filters: BoardFilters;
  onChange: (filters: BoardFilters) => void;
}) {
  const set = (key: keyof BoardFilters) => (value: string) => onChange({ ...filters, [key]: value });
  return (
    <tr className={styles.filterRow}>
      <td headers={columnId(0)}>
        <FilterText label="Filter by line" value={filters.line} onChange={set("line")} />
      </td>
      <td headers={columnId(1)}>
        <FilterSelect
          label="Filter by mode"
          allLabel="All modes"
          options={optionsFor(lines, "mode", filters.mode)}
          value={filters.mode}
          onChange={set("mode")}
        />
      </td>
      <td headers={columnId(2)}>
        <FilterSelect
          label="Filter by status"
          allLabel="All statuses"
          options={optionsFor(lines, "statusDescription", filters.status)}
          value={filters.status}
          onChange={set("status")}
        />
      </td>
      <td headers={columnId(3)}>
        <FilterText label="Filter by details" value={filters.details} onChange={set("details")} />
      </td>
      <td headers={columnId(4)}>
        <label className={styles.filter}>
          <span className={styles.visuallyHidden}>Minimum incidents in the last 30 days</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={filters.minIncidents}
            onChange={(e) => set("minIncidents")(e.target.value)}
          />
        </label>
      </td>
    </tr>
  );
}

export function NoMatchesRow({ onClear }: { onClear: () => void }) {
  return (
    <tr>
      <td colSpan={COLUMNS.length}>
        <div className={styles.empty} role="status">
          <p>No lines match these filters.</p>
          <button type="button" onClick={onClear}>
            Clear filters
          </button>
        </div>
      </td>
    </tr>
  );
}

export function LiveBoard({ initialLines }: { initialLines: BoardLine[] }) {
  const [lines, setLines] = useState(initialLines);
  // Not persisted: a reload starts with no filters.
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const { widths, setWidth } = useColumnWidths(DEFAULT_WIDTHS);

  useEffect(() => {
    const id = setInterval(async () => {
      const res = await fetch("/api/status");
      if (res.ok) setLines((await res.json()).lines);
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  if (lines.length === 0) {
    return (
      <p className="muted">
        Waiting for the first poll. The server polls TfL every 2 minutes; refresh in a moment.
      </p>
    );
  }

  const visible = filterLines(lines, filters);

  return (
    <>
      <p className="muted">
        Last updated {new Date(lines[0].polledAt).toLocaleTimeString("en-GB")}
      </p>
      <div className={styles.scroll}>
        <table className={styles.table} style={{ width: widths.reduce((a, b) => a + b, 0) }}>
          <colgroup>
            {widths.map((width, i) => (
              <col key={COLUMNS[i]} style={{ width }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {COLUMNS.map((name, i) => (
                <th key={name} id={columnId(i)} scope="col" className={styles.headerCell}>
                  {name}
                  <ResizeHandle label={name} width={widths[i]} onResize={(w) => setWidth(i, w)} />
                </th>
              ))}
            </tr>
            <FilterRow lines={lines} filters={filters} onChange={setFilters} />
          </thead>
          <tbody>
            {visible.length === 0 && hasActiveFilters(filters) && (
              <NoMatchesRow onClear={() => setFilters(EMPTY_FILTERS)} />
            )}
            {visible.map((line) => {
              const category = categorise(line.statusSeverity);
              const disrupted = isDisrupted(line.statusSeverity);
              return (
                <tr
                  key={line.lineId}
                  className={disrupted ? `${styles.disrupted} ${styles[category]}` : undefined}
                >
                  <td className={styles.lineName}>
                    <span
                      aria-hidden="true"
                      className={styles.stripe}
                      data-line-stripe={line.lineId}
                      style={{ backgroundColor: lineColour(line.lineId) }}
                    />
                    {line.lineName}
                  </td>
                  <td className="muted">{line.mode}</td>
                  <td>
                    <StatusBadge severity={line.statusSeverity} label={line.statusDescription} />
                  </td>
                  <td className={styles.reason}>{line.reason ?? "-"}</td>
                  <td className={styles.count}>{countFormat.format(line.incidents30d)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
