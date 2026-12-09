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
const EMPTY_CELL_CLASS = "bg-[#16181f]";
const HEAT_CELL_CLASSES = [
  "bg-[rgba(23,198,83,0.25)]",
  "bg-[rgba(23,198,83,0.45)]",
  "bg-[rgba(27,132,255,0.7)]",
  "bg-[#1b84ff]",
];
const GRID_COLS = "grid-cols-[3.25rem_repeat(7,minmax(0,1fr))]";

function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

function percentLabel(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

function heatCellClass(rate: number): string {
  if (rate <= 0) return EMPTY_CELL_CLASS;
  if (rate <= 0.25) return HEAT_CELL_CLASSES[0];
  if (rate <= 0.5) return HEAT_CELL_CLASSES[1];
  if (rate <= 0.75) return HEAT_CELL_CLASSES[2];
  return HEAT_CELL_CLASSES[3];
}

function tipHorizontalClass(day: number): string {
  if (day === 1) return "left-0";
  if (day === 7) return "right-0";
  return "left-1/2 -translate-x-1/2";
}

function tipVerticalClass(hour: number): string {
  return hour === HOURS[0] ? "top-full mt-1.5" : "bottom-full mb-1.5";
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
    `ใช้ ${cell.rooms_used}/${totalRooms} ห้อง (${percentLabel(cell.occupancy_rate)})`,
    `${cell.classes} คลาส`,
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

  return (
    <Card
      id="music-school-dash-schedule"
      className="music-school-dash-schedule p-5"
    >
      <div
        id="music-school-dash-schedule-heading"
        className="music-school-dash-schedule__heading"
      >
        <h3
          id="music-school-dash-schedule-title"
          className="music-school-dash-schedule__title text-base font-normal text-[#f5f5f5]"
        >
          ความหนาแน่นตารางเรียน
        </h3>
        <p
          id="music-school-dash-schedule-desc"
          className="music-school-dash-schedule__desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
        >
          จำนวนคลาส + อัตราใช้ห้อง แยกวัน-เวลา
        </p>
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
          className={`music-school-dash-schedule__pulse mt-4 grid animate-pulse gap-1 ${GRID_COLS}`}
          aria-hidden="true"
        >
          {Array.from({ length: 32 }, (_, _idx) => (
            <div
              key={_idx}
              id={`music-school-dash-schedule-pulse-block-${_idx}`}
              className={`music-school-dash-schedule__pulse-block h-9 rounded-md ${
                _idx % 8 === 0 ? "bg-transparent" : "bg-[#16181f]"
              }`}
            />
          ))}
        </div>
      ) : !hasCells ? (
        <p
          id="music-school-dash-schedule-empty"
          className="music-school-dash-schedule__empty mt-4 rounded-lg bg-[#16181f] px-4 py-8 text-center text-xs text-[#6b6e7f] lg:text-sm"
        >
          ยังไม่มีข้อมูลตารางเรียนในปี {year}
        </p>
      ) : (
        <>
          <div
            id="music-school-dash-schedule-grid"
            className={`music-school-dash-schedule__grid mt-4 grid gap-1 ${GRID_COLS}`}
          >
            <div
              id="music-school-dash-schedule-corner"
              className="music-school-dash-schedule__corner flex h-6 items-end justify-center text-[10px] text-[#6b6e7f]"
            >
              เวลา/วัน
            </div>
            {DAY_SHORT_LABELS.map((label, _idx) => (
              <div
                key={label}
                id={`music-school-dash-schedule-head-${_idx}`}
                className="music-school-dash-schedule__head flex h-6 items-end justify-center text-xs font-normal text-[#9a9cae]"
              >
                {label}
              </div>
            ))}
            {HOURS.map((hour) => (
              <Fragment key={hour}>
                <div
                  id={`music-school-dash-schedule-hour-${hour}`}
                  className="music-school-dash-schedule__hour flex h-9 items-center text-[10px] tabular-nums text-[#6b6e7f]"
                >
                  {hourLabel(hour)}
                </div>
                {DAYS.map((day) => {
                  const cell = cellIndex.get(`${day}-${hour}`);
                  const dayName = DAY_FULL_LABELS[day - 1] ?? String(day);
                  return (
                    <div
                      key={`${hour}-${day}`}
                      id={`music-school-dash-schedule-cell-${hour}-${day}`}
                      className={`music-school-dash-schedule__cell group relative flex h-9 items-center justify-center rounded-md ${heatCellClass(
                        cell?.occupancy_rate ?? 0
                      )}${cell ? " ring-1 ring-inset ring-[#1e2028]" : ""}`}
                      title={
                        cell
                          ? cellTooltipText(cell, day, hour, totalRooms)
                          : `${dayName} ${hourLabel(hour)} น. · ไม่มีคลาส`
                      }
                    >
                      {(cell?.classes ?? 0) > 0 ? (
                        <span
                          id={`music-school-dash-schedule-count-${hour}-${day}`}
                          className="music-school-dash-schedule__count text-[10px] font-normal tabular-nums text-[#f5f5f5]"
                        >
                          {cell?.classes}
                        </span>
                      ) : null}
                      {cell ? (
                        <div
                          id={`music-school-dash-schedule-tip-${hour}-${day}`}
                          className={`music-school-dash-schedule__tip pointer-events-none absolute z-20 whitespace-nowrap rounded-lg border border-[#1e2028] bg-[#111217] px-3 py-2 text-xs opacity-0 shadow-xl transition-opacity duration-150 group-hover:opacity-100 ${tipHorizontalClass(
                            day
                          )} ${tipVerticalClass(hour)}`}
                        >
                          <div
                            id={`music-school-dash-schedule-tip-title-${hour}-${day}`}
                            className="music-school-dash-schedule__tip-title mb-1 font-normal text-[#f5f5f5]"
                          >
                            {`${dayName} ${hourLabel(hour)} น.`}
                          </div>
                          <p
                            id={`music-school-dash-schedule-tip-rooms-${hour}-${day}`}
                            className="music-school-dash-schedule__tip-rooms tabular-nums text-[#9a9cae]"
                          >
                            {`ใช้ ${cell.rooms_used}/${totalRooms} ห้อง (${percentLabel(
                              cell.occupancy_rate
                            )})`}
                          </p>
                          <p
                            id={`music-school-dash-schedule-tip-classes-${hour}-${day}`}
                            className="music-school-dash-schedule__tip-classes tabular-nums text-[#9a9cae]"
                          >
                            {`${cell.classes} คลาส`}
                          </p>
                          <p
                            id={`music-school-dash-schedule-tip-instrument-${hour}-${day}`}
                            className="music-school-dash-schedule__tip-instrument text-[#9a9cae]"
                          >
                            {`วิชาฮิต: ${cell.top_instrument ?? "—"}`}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </Fragment>
            ))}
          </div>
          <div
            id="music-school-dash-schedule-legend"
            className="music-school-dash-schedule__legend mt-4 flex flex-wrap items-center gap-2 text-[10px] text-[#6b6e7f] lg:text-xs"
          >
            <span
              id="music-school-dash-schedule-legend-none-swatch"
              className="music-school-dash-schedule__legend-none-swatch h-3.5 w-8 rounded border border-[#1e2028] bg-[#16181f]"
            />
            <span
              id="music-school-dash-schedule-legend-none"
              className="music-school-dash-schedule__legend-none"
            >
              ไม่มีคลาส
            </span>
            <span
              id="music-school-dash-schedule-legend-less"
              className="music-school-dash-schedule__legend-less ml-2"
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
                  className={`music-school-dash-schedule__legend-cell h-3.5 w-8 rounded ${cls}`}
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
        </>
      )}
    </Card>
  );
}
