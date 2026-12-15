"use client";

import { useEffect, useRef, useState } from "react";
import type { BoardRow } from "@/db/queries/incidents";
import { categorise, isDisrupted } from "@/lib/tfl/severity";
import { EMPTY_FILTERS, filterRows, optionsFor, type BoardFilters } from "./boardFilters";
import { StatusBadge } from "./components/StatusBadge";
import { MIN_COLUMN_WIDTH, useColumnWidths } from "./useColumnWidths";
import styles from "./board.module.css";

const REFRESH_MS = 60 * 1000;
const KEY_STEP = 10;
const MAX_COLUMN_WIDTH = 800;

const COLUMNS = ["Line", "Mode", "Status", "Details", "Incidents (30d)"];
const DEFAULT_WIDTHS = [160, 140, 180, 400, 140];
const NUMERIC_COLUMNS = new Set(["Incidents (30d)"]);

const countFormat = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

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
    <label>
      <span className={styles.visuallyHidden}>{label}</span>
      <input
        type="search"
        className={styles.filterControl}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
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
    <label>
      <span className={styles.visuallyHidden}>{label}</span>
      <select className={styles.filterControl} value={value} onChange={(e) => onChange(e.target.value)}>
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

export function LiveBoard({ initialLines }: { initialLines: BoardRow[] }) {
  const [lines, setLines] = useState(initialLines);
  const { widths, setWidth } = useColumnWidths(DEFAULT_WIDTHS);
  const [filters, setFilters] = useState<BoardFilters>(EMPTY_FILTERS);
  const setFilter = (key: keyof BoardFilters, value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));
  const visible = filterRows(lines, filters);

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
              <th
                key={name}
                className={
                  NUMERIC_COLUMNS.has(name) ? `${styles.headerCell} ${styles.numeric}` : styles.headerCell
                }
              >
                {name}
                <ResizeHandle label={name} width={widths[i]} onResize={(w) => setWidth(i, w)} />
              </th>
            ))}
          </tr>
          {/* Its own row, away from the resize handles, so using a filter can't start a drag. */}
          <tr className={styles.filterRow}>
            <th>
              <TextFilter label="Filter by line" value={filters.line} onChange={(v) => setFilter("line", v)} />
            </th>
            <th>
              <SelectFilter
                label="Filter by mode"
                value={filters.mode}
                options={optionsFor(lines, "mode", filters.mode)}
                onChange={(v) => setFilter("mode", v)}
              />
            </th>
            <th>
              <SelectFilter
                label="Filter by status"
                value={filters.status}
                options={optionsFor(lines, "statusDescription", filters.status)}
                onChange={(v) => setFilter("status", v)}
              />
            </th>
            <th>
              <TextFilter
                label="Filter by details"
                value={filters.details}
                onChange={(v) => setFilter("details", v)}
              />
            </th>
            <th>
              <label>
                <span className={styles.visuallyHidden}>Minimum incidents in the last 30 days</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  className={styles.filterControl}
                  value={filters.minIncidents}
                  onChange={(e) => setFilter("minIncidents", e.target.value)}
                />
              </label>
            </th>
          </tr>
        </thead>
        <tbody>
          {visible.length === 0 && (
            <tr>
              <td colSpan={COLUMNS.length}>
                <div className={styles.empty}>
                  <p role="status">No lines match these filters.</p>
                  <button type="button" onClick={() => setFilters(EMPTY_FILTERS)}>
                    Clear filters
                  </button>
                </div>
              </td>
            </tr>
          )}
          {visible.map((line) => {
            const category = categorise(line.statusSeverity);
            const disrupted = isDisrupted(line.statusSeverity);
            return (
              <tr
                key={line.lineId}
                className={disrupted ? `${styles.disrupted} ${styles[category]}` : undefined}
              >
                <td className={styles.lineName}>{line.lineName}</td>
                <td className="muted">{line.mode}</td>
                <td>
                  <StatusBadge severity={line.statusSeverity} label={line.statusDescription} />
                </td>
                <td className={styles.reason}>{line.reason ?? "-"}</td>
                <td className={styles.numeric}>{countFormat.format(line.incidents30d ?? 0)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </>
  );
}
