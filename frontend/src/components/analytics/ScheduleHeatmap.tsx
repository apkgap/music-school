"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import {
  fetchScheduleHeatmap,
  type ScheduleCell,
  type ScheduleHeatmap as ScheduleHeatmapPayload,
} from "@/lib/api";

const HOURS = Array.from({ length: 11 }, (_, i) => i + 9);
const DAYS = [1, 2, 3, 4, 5, 6, 7];
const DAY_SHORT_LABELS = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
const DAY_FULL_LABELS = ["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์", "อาทิตย์"];
const EMPTY_CELL_CLASS = "bg-[#dcdde3] dark:bg-[#f5f5f5]";
const HEAT_CELL_CLASSES = [
  "bg-[#fecaca]",
  "bg-[#f87171]",
  "bg-[#dc2626]",
  "bg-[#991b1b]",
];
const LEVEL_BG = [EMPTY_CELL_CLASS, ...HEAT_CELL_CLASSES];
const LEVEL_TEXT = [
  "text-[#6b6e7f]",
  "text-[#7a1d24]",
  "text-[#ffffff]",
  "text-[#ffffff]",
  "text-[#ffe4e6]",
];
const GRID_COLS = "grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]";

function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

function numberLabel(value: number): string {
  return value.toLocaleString("th-TH");
}

function percentLabel(rate: number): string {
  return `${Math.round(rate * 100).toLocaleString("th-TH")}%`;
}

function cellRate(cell: ScheduleCell | undefined, totalRooms: number): number {
  if (!cell) return 0;
  if (totalRooms > 0) return cell.occupancy_rate;
  return cell.rooms_used > 0 || cell.classes > 0 ? 0.2 : 0;
}

function heatLevel(rate: number): number {
  if (rate <= 0) return 0;
  if (rate < 0.25) return 1;
  if (rate < 0.5) return 2;
  if (rate < 0.75) return 3;
  return 4;
}

function cellLevel(cell: ScheduleCell | undefined, totalRooms: number): number {
  return heatLevel(cellRate(cell, totalRooms));
}

function tipHorizontalClass(day: number): string {
  if (day === 1) return "left-0";
  if (day === 7) return "right-0";
  return "left-1/2 -translate-x-1/2";
}

function tipVerticalClass(hour: number): string {
  return hour === HOURS[0] ? "top-full mt-1.5" : "bottom-full mb-1.5";
}

function tipArrowClass(hour: number): string {
  return hour === HOURS[0]
    ? "-top-[5px] border-l border-t"
    : "-bottom-[5px] border-r border-b";
}

function cellTooltipText(
  cell: ScheduleCell,
  day: number,
  hour: number,
  totalRooms: number
): string {
  const dayName = DAY_FULL_LABELS[day - 1] ?? String(day);
  return [
    `${dayName} ${hourLabel(hour)} น.`,
    `ใช้ ${numberLabel(cell.rooms_used)}/${numberLabel(totalRooms)} ห้อง (${percentLabel(
      cell.occupancy_rate
    )})`,
    `${numberLabel(cell.classes)} คลาส`,
    `วิชาฮิต: ${cell.top_instrument ?? "—"}`,
  ].join(" · ");
}

export default function ScheduleHeatmap({ year }: { year: number }) {
  const [data, setData] = useState<ScheduleHeatmapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchScheduleHeatmap({ year });
      if (request !== requestRef.current) return;
      setData(result);
    } catch (err) {
      if (request !== requestRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : "ไม่สามารถโหลดข้อมูลความหนาแน่นตารางเรียนได้"
      );
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    void load();
  }, [load]);

  const cellIndex = useMemo(() => {
    const index = new Map<string, ScheduleCell>();
    for (const cell of data?.cells ?? []) {
      index.set(`${cell.day}-${cell.hour}`, cell);
    }
    return index;
  }, [data]);

  const totalRooms = data?.total_rooms ?? 0;
  const hasCells = (data?.cells.length ?? 0) > 0;

  const summary = useMemo(() => {
    const cells = data?.cells ?? [];
    const rooms = data?.total_rooms ?? 0;
    const dayTotals = DAYS.map((day) =>
      cells
        .filter((cell) => cell.day === day)
        .reduce((sum, cell) => sum + cell.classes, 0)
    );
    let totalClasses = 0;
    let maxRate = 0;
    let peak: ScheduleCell | null = null;
    for (const cell of cells) {
      totalClasses += cell.classes;
      const rate = cellRate(cell, rooms);
      if (rate > maxRate) maxRate = rate;
      if (peak === null || cell.classes > peak.classes) peak = cell;
    }
    return {
      totalClasses,
      maxRate,
      peak,
      dayTotals,
      maxDay: Math.max(...dayTotals, 1),
    };
  }, [data]);

  return (
    <Card
      id="music-school-dash-schedule"
      className="music-school-dash-schedule p-5"
    >
      <div
        id="music-school-dash-schedule-head"
        className="music-school-dash-schedule__head flex flex-wrap items-start justify-between gap-x-6 gap-y-3"
      >
        <div
          id="music-school-dash-schedule-heading"
          className="music-school-dash-schedule__heading"
        >
          <h3
            id="music-school-dash-schedule-title"
            className="music-school-dash-schedule__title text-base font-normal text-foreground"
          >
            ความหนาแน่นตารางเรียน
          </h3>
          <p
            id="music-school-dash-schedule-desc"
            className="music-school-dash-schedule__desc mt-0.5 text-xs text-muted-foreground lg:text-sm"
          >
            จำนวนคลาส + อัตราใช้ห้อง แยกวัน-เวลา
          </p>
        </div>
        <div
          id="music-school-dash-schedule-summary"
          className="music-school-dash-schedule__summary flex items-start gap-6"
        >
          <div
            id="music-school-dash-schedule-summary-total"
            className="music-school-dash-schedule__summary-total text-right"
          >
            <p
              id="music-school-dash-schedule-summary-total-value"
              className="music-school-dash-schedule__summary-total-value text-sm font-medium tabular-nums text-foreground"
            >
              {numberLabel(summary.totalClasses)}
            </p>
            <p
              id="music-school-dash-schedule-summary-total-label"
              className="music-school-dash-schedule__summary-total-label mt-0.5 text-[10px] text-muted-foreground"
            >
              คลาสรวม
            </p>
          </div>
          <div
            id="music-school-dash-schedule-summary-max"
            className="music-school-dash-schedule__summary-max text-right"
          >
            <p
              id="music-school-dash-schedule-summary-max-value"
              className="music-school-dash-schedule__summary-max-value text-sm font-medium tabular-nums text-foreground"
            >
              {totalRooms > 0 ? percentLabel(summary.maxRate) : "—"}
            </p>
            <p
              id="music-school-dash-schedule-summary-max-label"
              className="music-school-dash-schedule__summary-max-label mt-0.5 text-[10px] text-muted-foreground"
            >
              ใช้ห้องสูงสุด
            </p>
          </div>
          <div
            id="music-school-dash-schedule-summary-peak"
            className="music-school-dash-schedule__summary-peak text-right"
          >
            <p
              id="music-school-dash-schedule-summary-peak-value"
              className="music-school-dash-schedule__summary-peak-value text-sm font-medium tabular-nums text-foreground"
            >
              {summary.peak !== null && summary.peak.classes > 0
                ? `${DAY_FULL_LABELS[summary.peak.day - 1] ?? String(summary.peak.day)} ${hourLabel(
                    summary.peak.hour
                  )}`
                : "—"}
            </p>
            <p
              id="music-school-dash-schedule-summary-peak-label"
              className="music-school-dash-schedule__summary-peak-label mt-0.5 text-[10px] text-muted-foreground"
            >
              ช่วงพีค
            </p>
          </div>
        </div>
      </div>

      {error && (
        <p
          id="music-school-dash-schedule-error"
          role="alert"
          className="music-school-dash-schedule__error mt-3 rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs text-[#f8285a] lg:text-sm"
        >
          {error}
        </p>
      )}

      {loading && data === null ? (
        <div
          id="music-school-dash-schedule-pulse"
          aria-hidden="true"
          className={`music-school-dash-schedule__pulse mt-5 grid animate-pulse gap-[3px] ${GRID_COLS}`}
        >
          {Array.from({ length: 40 }, (_, _idx) => (
            <div
              key={_idx}
              id={`music-school-dash-schedule-pulse-block-${_idx}`}
              className={`music-school-dash-schedule__pulse-block h-9 rounded-[6px] ${
                _idx % 8 === 0 ? "bg-transparent" : "bg-muted"
              }`}
            />
          ))}
        </div>
      ) : !hasCells ? (
        <p
          id="music-school-dash-schedule-empty"
          className="music-school-dash-schedule__empty mt-5 rounded-xl border border-border bg-muted/50 px-4 py-8 text-center text-xs text-muted-foreground lg:text-sm"
        >
          {year === 0
            ? "ยังไม่มีข้อมูลตารางเรียนตลอดทุกปี"
            : `ยังไม่มีข้อมูลตารางเรียนในปี ${numberLabel(year)}`}
        </p>
      ) : (
        <>
          <div
            id="music-school-dash-schedule-grid-scroll"
            className="music-school-dash-schedule__grid-scroll mt-5 overflow-x-auto"
          >
            <div
              id="music-school-dash-schedule-grid"
              className={`music-school-dash-schedule__grid grid min-w-[440px] gap-[3px] ${GRID_COLS}`}
            >
              <div
                id="music-school-dash-schedule-corner"
                className="music-school-dash-schedule__corner flex items-end justify-end pb-1.5 pr-1.5 text-[10px] text-muted-foreground/70"
              >
                น.
              </div>
              {DAY_SHORT_LABELS.map((label, _idx) => (
                <div
                  key={label}
                  id={`music-school-dash-schedule-head-${_idx}`}
                  className="music-school-dash-schedule__head-day flex flex-col items-stretch"
                >
                  <div
                    id={`music-school-dash-schedule-head-label-${_idx}`}
                    className="music-school-dash-schedule__head-label flex h-5 items-end justify-center text-[11px] font-normal text-muted-foreground"
                  >
                    {label}
                  </div>
                  <div
                    id={`music-school-dash-schedule-head-bar-${_idx}`}
                    className="music-school-dash-schedule__head-bar mt-1 h-[3px] overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      id={`music-school-dash-schedule-head-bar-fill-${_idx}`}
                      className="music-school-dash-schedule__head-bar-fill h-full rounded-full bg-[#f87171] transition-all duration-500"
                      style={{
                        width: `${Math.round((summary.dayTotals[_idx] / summary.maxDay) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
              {HOURS.map((hour) => (
                <Fragment key={hour}>
                  <div
                    id={`music-school-dash-schedule-hour-${hour}`}
                    className="music-school-dash-schedule__hour flex h-9 items-center justify-end border-r border-border pr-1.5 text-[10px] tabular-nums text-muted-foreground"
                  >
                    {hourLabel(hour)}
                  </div>
                  {DAYS.map((day) => {
                    const cell = cellIndex.get(`${day}-${hour}`);
                    const dayName = DAY_FULL_LABELS[day - 1] ?? String(day);
                    const level = cellLevel(cell, totalRooms);
                    const barWidth = Math.min(
                      100,
                      Math.max(0, Math.round(cellRate(cell, totalRooms) * 100))
                    );
                    return (
                      <div
                        key={`${hour}-${day}`}
                        id={`music-school-dash-schedule-cell-${hour}-${day}`}
                        title={
                          cell
                            ? cellTooltipText(cell, day, hour, totalRooms)
                            : `${dayName} ${hourLabel(hour)} น. · ไม่มีคลาส`
                        }
                        className={`music-school-dash-schedule__cell group relative flex h-9 min-h-9 items-center justify-center rounded-[6px] transition-all duration-150 hover:z-10 hover:scale-[1.06] hover:shadow-[0_0_10px_rgba(225,29,72,0.45)] hover:ring-2 hover:ring-white/70 ${
                          LEVEL_BG[level]
                        }`}
                      >
                        {cell !== undefined && cell.classes > 0 ? (
                          <span
                            id={`music-school-dash-schedule-count-${hour}-${day}`}
                            className={`music-school-dash-schedule__count text-[10px] tabular-nums ${
                              LEVEL_TEXT[level]
                            }`}
                          >
                            {numberLabel(cell.classes)}
                          </span>
                        ) : null}
                        {cell ? (
                          <div
                            id={`music-school-dash-schedule-tip-${hour}-${day}`}
                            className={`music-school-dash-schedule__tip pointer-events-none absolute z-20 whitespace-nowrap rounded-xl border border-border bg-popover px-3 py-2 text-xs opacity-0 shadow-xl transition-opacity duration-150 group-hover:opacity-100 ${tipHorizontalClass(
                              day
                            )} ${tipVerticalClass(hour)}`}
                          >
                            <div
                              id={`music-school-dash-schedule-tip-arrow-${hour}-${day}`}
                              className={`music-school-dash-schedule__tip-arrow absolute left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-border bg-popover ${tipArrowClass(
                                hour
                              )}`}
                            />
                            <div
                              id={`music-school-dash-schedule-tip-title-${hour}-${day}`}
                              className="music-school-dash-schedule__tip-title mb-1.5 font-normal text-popover-foreground"
                            >
                              {`${dayName} ${hourLabel(hour)} น.`}
                            </div>
                            <div
                              id={`music-school-dash-schedule-tip-rooms-${hour}-${day}`}
                              className="music-school-dash-schedule__tip-rooms mb-1 flex items-center gap-1.5"
                            >
                              <span
                                id={`music-school-dash-schedule-tip-rooms-dot-${hour}-${day}`}
                                className="music-school-dash-schedule__tip-rooms-dot h-1.5 w-1.5 shrink-0 rounded-full bg-[#f87171]"
                              />
                              <span
                                id={`music-school-dash-schedule-tip-rooms-text-${hour}-${day}`}
                                className="music-school-dash-schedule__tip-rooms-text tabular-nums text-muted-foreground"
                              >
                                {`ใช้ ${numberLabel(cell.rooms_used)}/${numberLabel(
                                  totalRooms
                                )} ห้อง (${percentLabel(cell.occupancy_rate)})`}
                              </span>
                            </div>
                            <div
                              id={`music-school-dash-schedule-tip-bar-${hour}-${day}`}
                              className="music-school-dash-schedule__tip-bar mb-1.5 ml-3 h-1 w-24 overflow-hidden rounded-full bg-border"
                            >
                              <div
                                id={`music-school-dash-schedule-tip-bar-fill-${hour}-${day}`}
                                style={{ width: `${barWidth}%` }}
                                className="music-school-dash-schedule__tip-bar-fill h-full rounded-full bg-[#f87171]"
                              />
                            </div>
                            <div
                              id={`music-school-dash-schedule-tip-classes-${hour}-${day}`}
                              className="music-school-dash-schedule__tip-classes mb-1 flex items-center gap-1.5"
                            >
                              <span
                                id={`music-school-dash-schedule-tip-classes-dot-${hour}-${day}`}
                                className="music-school-dash-schedule__tip-classes-dot h-1.5 w-1.5 shrink-0 rounded-full bg-[#fecaca]"
                              />
                              <span
                                id={`music-school-dash-schedule-tip-classes-text-${hour}-${day}`}
                                className="music-school-dash-schedule__tip-classes-text tabular-nums text-muted-foreground"
                              >
                                {`${numberLabel(cell.classes)} คลาส`}
                              </span>
                            </div>
                            <div
                              id={`music-school-dash-schedule-tip-instrument-${hour}-${day}`}
                              className="music-school-dash-schedule__tip-instrument flex items-center gap-1.5"
                            >
                              <span
                                id={`music-school-dash-schedule-tip-instrument-dot-${hour}-${day}`}
                                className="music-school-dash-schedule__tip-instrument-dot h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground"
                              />
                              <span
                                id={`music-school-dash-schedule-tip-instrument-text-${hour}-${day}`}
                                className="music-school-dash-schedule__tip-instrument-text text-muted-foreground"
                              >
                                {`วิชาฮิต: ${cell.top_instrument ?? "—"}`}
                              </span>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </Fragment>
              ))}
            </div>
          </div>

          <div
            id="music-school-dash-schedule-legend"
            className="music-school-dash-schedule__legend mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[10px] text-muted-foreground lg:text-xs"
          >
            <div
              id="music-school-dash-schedule-legend-scale"
              className="music-school-dash-schedule__legend-scale flex items-center gap-1.5"
            >
              <span
                id="music-school-dash-schedule-legend-none-swatch"
                className="music-school-dash-schedule__legend-none-swatch h-3 w-6 rounded-[4px] bg-[#dcdde3] dark:bg-[#f5f5f5]"
              />
              <span
                id="music-school-dash-schedule-legend-none"
                className="music-school-dash-schedule__legend-none mr-2"
              >
                ไม่มีคลาส
              </span>
              <span
                id="music-school-dash-schedule-legend-less"
                className="music-school-dash-schedule__legend-less"
              >
                น้อย
              </span>
              <div
                id="music-school-dash-schedule-legend-cells"
                className="music-school-dash-schedule__legend-cells flex items-center gap-1"
              >
                {HEAT_CELL_CLASSES.map((cls, _idx) => (
                  <span
                    key={cls}
                    id={`music-school-dash-schedule-legend-cell-${_idx}`}
                    className={`music-school-dash-schedule__legend-cell h-3 w-6 rounded-[4px] ${cls}`}
                  />
                ))}
              </div>
              <span
                id="music-school-dash-schedule-legend-more"
                className="music-school-dash-schedule__legend-more"
              >
                มาก
              </span>
            </div>
            <p
              id="music-school-dash-schedule-legend-caption"
              className="music-school-dash-schedule__legend-caption"
            >
              แถบใต้ชื่อวัน = จำนวนคลาสรวมของวัน
            </p>
          </div>
        </>
      )}
    </Card>
  );
}
