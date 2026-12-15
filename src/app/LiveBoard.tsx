"use client";

import { useEffect, useRef, useState } from "react";
import type { BoardLine } from "@/db/queries/incidents";
import { categorise, isDisrupted } from "@/lib/tfl/severity";
import { StatusBadge } from "./components/StatusBadge";
import {
  EMPTY_FILTERS,
  filterLines,
  optionsFor,
  type BoardFilters,
} from "./boardFilters";
import { lineColourVar } from "./lineColours";
import { MIN_COLUMN_WIDTH, useColumnWidths } from "./useColumnWidths";
import styles from "./board.module.css";

const REFRESH_MS = 60 * 1000;
const KEY_STEP = 10;
const MAX_COLUMN_WIDTH = 800;

const COLUMNS = ["Line", "Mode", "Status", "Details", "Incidents (30d)"];
const DEFAULT_WIDTHS = [160, 140, 180, 400, 140];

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

function TextFilter({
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

function SelectFilter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className={styles.filter}>
      <span className={styles.visuallyHidden}>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function FilterRow({
  lines,
  filters,
  onChange,
}: {
  lines: BoardLine[];
  filters: BoardFilters;
  onChange: (key: keyof BoardFilters, value: string) => void;
}) {
  return (
    <tr className={styles.filterRow}>
      <th>
        <TextFilter label="Filter by line" value={filters.line} onChange={(v) => onChange("line", v)} />
      </th>
      <th>
        <SelectFilter
          label="Filter by mode"
          value={filters.mode}
          options={optionsFor(lines, (l) => l.mode, filters.mode)}
          onChange={(v) => onChange("mode", v)}
        />
      </th>
      <th>
        <SelectFilter
          label="Filter by status"
          value={filters.status}
          options={optionsFor(lines, (l) => l.statusDescription, filters.status)}
          onChange={(v) => onChange("status", v)}
        />
      </th>
      <th>
        <TextFilter
          label="Filter by details"
          value={filters.details}
          onChange={(v) => onChange("details", v)}
        />
      </th>
      <th>
        <label className={styles.filter}>
          <span className={styles.visuallyHidden}>Minimum incidents in the last 30 days</span>
          <input
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={filters.minIncidents}
            onChange={(e) => onChange("minIncidents", e.target.value)}
          />
        </label>
      </th>
    </tr>
  );
}

export function LiveBoard({ initialLines }: { initialLines: BoardLine[] }) {
  const [lines, setLines] = useState(initialLines);
  // Deliberately not persisted: filters reset on reload, unlike column widths.
  const [filters, setFilters] = useState<BoardFilters>(EMPTY_FILTERS);
  const { widths, setWidth } = useColumnWidths(DEFAULT_WIDTHS);
  const visibleLines = filterLines(lines, filters);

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
              <th key={name} className={styles.headerCell}>
                {name}
                <ResizeHandle label={name} width={widths[i]} onResize={(w) => setWidth(i, w)} />
              </th>
            ))}
          </tr>
          <FilterRow
            lines={lines}
            filters={filters}
            onChange={(key, value) => setFilters((current) => ({ ...current, [key]: value }))}
          />
        </thead>
        <tbody>
          {visibleLines.length === 0 && (
            <tr>
              <td colSpan={COLUMNS.length}>
                <div className={styles.noMatches}>
                  <p className="muted">No lines match these filters</p>
                  <button type="button" onClick={() => setFilters(EMPTY_FILTERS)}>
                    Clear filters
                  </button>
                </div>
              </td>
            </tr>
          )}
          {visibleLines.map((line) => {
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
                    style={{ background: lineColourVar(line.lineId) }}
                  />
                  {line.lineName}
                </td>
                <td className="muted">{line.mode}</td>
                <td>
                  <StatusBadge severity={line.statusSeverity} label={line.statusDescription} />
                </td>
                <td className={styles.reason}>{line.reason ?? "-"}</td>
                <td className={styles.count}>{line.incidents30d.toLocaleString("en-GB")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </>
  );
}
