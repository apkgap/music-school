"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { fetchEnrollmentHeatmap, type EnrollmentHeatmap } from "@/lib/api";

const THAI_SHORT_MONTHS = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const THAI_FULL_MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

const THAI_DAYS = [
  "อาทิตย์",
  "จันทร์",
  "อังคาร",
  "พุธ",
  "พฤหัสบดี",
  "ศุกร์",
  "เสาร์",
];

const WEEKDAY_SHORTS = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];

const VIEW_OPTIONS: { key: "day" | "month" | "year"; label: string }[] = [
  { key: "day", label: "รายวัน" },
  { key: "month", label: "รายเดือน" },
  { key: "year", label: "รายปี" },
];

const LEVEL_BG = [
  "bg-[#16181f]",
  "bg-[#1b84ff]/40",
  "bg-[#1b84ff]/70",
  "bg-[#1b84ff]",
];

const LEGEND_BG = [
  "bg-[#16181f]",
  "bg-[#1b84ff]/40",
  "bg-[#1b84ff]/55",
  "bg-[#1b84ff]/70",
  "bg-[#1b84ff]",
];

const CELL_PITCH = 13;

const baht = (value: number): string => `฿${value.toLocaleString("th-TH")}`;

const pad2 = (value: number): string => String(value).padStart(2, "0");

function parseUTCDate(iso: string): Date {
  const [yearText, monthText, dayText] = iso.split("-");
  return new Date(Date.UTC(Number(yearText), Number(monthText) - 1, Number(dayText)));
}

function toISODate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function addDaysUTC(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86400000);
}

function mondayIndex(date: Date): number {
  return (date.getUTCDay() + 6) % 7;
}

function beYear(date: Date): number {
  return date.getUTCFullYear() + 543;
}

function thFullDate(date: Date): string {
  return `วัน${THAI_DAYS[date.getUTCDay()]}ที่ ${date.getUTCDate()} ${THAI_FULL_MONTHS[date.getUTCMonth()]} ${beYear(date)}`;
}

function thShortMonth(date: Date): string {
  return `${THAI_SHORT_MONTHS[date.getUTCMonth()]} ${String(beYear(date) % 100).padStart(2, "0")}`;
}

function dayLevel(total: number): number {
  if (total >= 4) return 3;
  if (total >= 2) return 2;
  if (total >= 1) return 1;
  return 0;
}

function ratioLevel(total: number, max: number): number {
  if (total <= 0 || max <= 0) return 0;
  const ratio = total / max;
  if (ratio >= 0.75) return 3;
  if (ratio >= 0.45) return 2;
  return 1;
}

interface TipState {
  title: string;
  enrollments: number;
  revenue: number;
  checkins: number;
  topCourse: string | null;
  x: number;
  y: number;
}

interface TipPayload {
  title: string;
  enrollments: number;
  revenue: number;
  checkins: number;
  top_course?: string | null;
}

export default function EnrollmentHeatmap({
  year,
  instrument,
}: {
  year: number;
  instrument: string;
}) {
  const [view, setView] = useState<"day" | "month" | "year">("day");
  const [data, setData] = useState<EnrollmentHeatmap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tip, setTip] = useState<TipState | null>(null);
  const requestRef = useRef(0);
  const tipWrapRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setError(null);
    setTip(null);
    try {
      const result = await fetchEnrollmentHeatmap({ year, instrument });
      if (request !== requestRef.current) return;
      setData(result);
    } catch (err) {
      if (request !== requestRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : "ไม่สามารถโหลดข้อมูลปฏิทินการสมัครเรียนได้"
      );
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [year, instrument]);

  useEffect(() => {
    void load();
  }, [load]);

  const dayGrid = useMemo(() => {
    const days = data?.days ?? [];
    const byDate = new Map(days.map((day) => [day.date, day]));
    const jan1 = new Date(Date.UTC(year, 0, 1));
    const daysInYear = Math.round(
      (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000
    );
    const weekCount = Math.ceil((mondayIndex(jan1) + daysInYear) / 7);
    const start = addDaysUTC(jan1, -mondayIndex(jan1));
    const slots = Array.from(
      { length: weekCount * 7 },
      (_, index) => addDaysUTC(start, index)
    );
    const ticks: { monthIndex: number; column: number }[] = [];
    for (let monthIndex = 0; monthIndex < 12; monthIndex += 1) {
      const first = new Date(Date.UTC(year, monthIndex, 1));
      const column = Math.round(
        (first.getTime() - start.getTime()) / 86400000 / 7
      );
      ticks.push({ monthIndex, column });
    }
    return { slots, byDate, ticks, weekCount };
  }, [data, year]);

  const monthTotals = useMemo(() => {
    const months = data?.months ?? [];
    let max = 0;
    for (const month of months) {
      const total = month.enrollments + month.checkins;
      if (total > max) max = total;
    }
    return max;
  }, [data]);

  const yearTotals = useMemo(() => {
    const years = data?.years ?? [];
    let enrollments = 0;
    let revenue = 0;
    for (const item of years) {
      if (item.enrollments > enrollments) enrollments = item.enrollments;
      if (item.revenue > revenue) revenue = item.revenue;
    }
    return { enrollments, revenue };
  }, [data]);

  const showTip = useCallback((payload: TipPayload, element: HTMLElement) => {
    const wrap = tipWrapRef.current;
    if (!wrap) return;
    const wrapRect = wrap.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    const x = Math.min(
      Math.max(rect.left - wrapRect.left + rect.width / 2, 110),
      Math.max(wrapRect.width - 110, 110)
    );
    const y = rect.top - wrapRect.top;
    setTip({
      title: payload.title,
      enrollments: payload.enrollments,
      revenue: payload.revenue,
      checkins: payload.checkins,
      topCourse: payload.top_course ?? null,
      x,
      y,
    });
  }, []);

  if (loading && data === null) {
    return (
      <Card
        id="music-school-dash-enroll"
        className="music-school-dash-enroll space-y-4 p-5"
      >
        <div
          id="music-school-dash-enroll-loading-title"
          className="music-school-dash-enroll__loading-title h-5 w-52 animate-pulse rounded-lg bg-[#16181f]"
        />
        <div
          id="music-school-dash-enroll-loading-grid"
          className="music-school-dash-enroll__loading-grid h-44 animate-pulse rounded-xl bg-[#16181f]"
        />
      </Card>
    );
  }

  const errorBlock = error ? (
    <p
      id="music-school-dash-enroll-error"
      role="alert"
      className="music-school-dash-enroll__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
    >
      {error}
    </p>
  ) : null;

  const tooltipBlock =
    tip && (view === "day" || view === "month") ? (
      <div
        id="music-school-dash-enroll-tooltip"
        className="music-school-dash-enroll__tooltip pointer-events-none absolute z-20 w-max max-w-[240px] -translate-x-1/2 -translate-y-full"
        style={{ left: tip.x, top: tip.y - 8 }}
      >
        <div
          id="music-school-dash-enroll-tooltip-card"
          className="music-school-dash-enroll__tooltip-card rounded-lg border border-[#1e2028] bg-[#111217] px-3 py-2 shadow-xl"
        >
          <p
            id="music-school-dash-enroll-tooltip-title"
            className="music-school-dash-enroll__tooltip-title text-xs font-normal text-[#f5f5f5]"
          >
            {tip.title}
          </p>
          <p
            id="music-school-dash-enroll-tooltip-enroll"
            className="music-school-dash-enroll__tooltip-enroll mt-1 text-xs text-[#9a9cae]"
          >
            {`สมัครใหม่ ${tip.enrollments.toLocaleString("th-TH")} คน`}
          </p>
          <p
            id="music-school-dash-enroll-tooltip-checkin"
            className="music-school-dash-enroll__tooltip-checkin text-xs text-[#9a9cae]"
          >
            {`เช็กอิน ${tip.checkins.toLocaleString("th-TH")} ครั้ง`}
          </p>
          <p
            id="music-school-dash-enroll-tooltip-course"
            className="music-school-dash-enroll__tooltip-course text-xs text-[#9a9cae]"
          >
            {`คอร์สฮิต: ${tip.topCourse ?? "—"}`}
          </p>
          <p
            id="music-school-dash-enroll-tooltip-revenue"
            className="music-school-dash-enroll__tooltip-revenue mt-1 text-xs text-[#17c653]"
          >
            {`ยอดเงิน ${baht(tip.revenue)}`}
          </p>
        </div>
      </div>
    ) : null;

  return (
    <Card
      id="music-school-dash-enroll"
      className="music-school-dash-enroll space-y-4 p-5"
    >
      <div
        id="music-school-dash-enroll-header"
        className="music-school-dash-enroll__header flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
      >
        <div
          id="music-school-dash-enroll-heading"
          className="music-school-dash-enroll__heading"
        >
          <h2
            id="music-school-dash-enroll-title"
            className="music-school-dash-enroll__title text-base font-normal text-[#f5f5f5] lg:text-lg"
          >
            ปฏิทินการสมัครเรียน
          </h2>
          <p
            id="music-school-dash-enroll-desc"
            className="music-school-dash-enroll__desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
          >
            จุดต่อวัน = สมัครใหม่ + เช็กอินเข้าเรียน ยิ่งเข้มนี้ยิ่งคึก
          </p>
        </div>
        <div
          id="music-school-dash-enroll-views"
          className="music-school-dash-enroll__views flex items-center gap-1 rounded-xl border border-[#1e2028] bg-[#16181f] p-1"
        >
          {VIEW_OPTIONS.map((option) => {
            const active = view === option.key;
            return (
              <button
                key={option.key}
                id={`music-school-dash-enroll-view-${option.key}`}
                className={`music-school-dash-enroll__view-btn inline-flex h-8 items-center rounded-lg px-3 text-xs font-normal transition lg:text-sm ${
                  active
                    ? "bg-[#1b84ff] text-white"
                    : "text-[#9a9cae] hover:text-[#f5f5f5]"
                }`}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setView(option.key);
                  setTip(null);
                }}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {errorBlock}

      {data && view === "day" && (
        data.days.length === 0 ? (
          <p
            id="music-school-dash-enroll-day-empty"
            className="music-school-dash-enroll__day-empty rounded-lg bg-[#16181f] px-3 py-6 text-center text-xs text-[#6b6e7f] lg:text-sm"
          >
            ยังไม่มีข้อมูลการสมัครเรียนรายวันของปีนี้
          </p>
        ) : (
          <div
            id="music-school-dash-enroll-day"
            className="music-school-dash-enroll__day space-y-1"
          >
            <div
              id="music-school-dash-enroll-day-body"
              className="music-school-dash-enroll__day-body flex gap-1.5"
            >
              <div
                id="music-school-dash-enroll-weekdays"
                className="music-school-dash-enroll__weekdays flex shrink-0 flex-col gap-[3px] pt-4"
              >
                {WEEKDAY_SHORTS.map((label, index) => (
                  <span
                    key={label}
                    id={`music-school-dash-enroll-weekday-${index}`}
                    className="music-school-dash-enroll__weekday-label h-[10px] w-4 text-right text-[9px] leading-[10px] text-[#6b6e7f]"
                  >
                    {label}
                  </span>
                ))}
              </div>
              <div
                id="music-school-dash-enroll-day-wrap"
                className="music-school-dash-enroll__day-wrap relative min-w-0 flex-1"
                ref={tipWrapRef}
                onMouseLeave={() => setTip(null)}
              >
                <div
                  id="music-school-dash-enroll-day-scroll"
                  className="music-school-dash-enroll__day-scroll overflow-x-auto pb-1"
                >
                  <div
                    id="music-school-dash-enroll-month-ticks"
                    className="music-school-dash-enroll__month-ticks relative h-4"
                    style={{ width: dayGrid.weekCount * CELL_PITCH }}
                  >
                    {dayGrid.ticks.map((tick) => (
                      <span
                        key={tick.monthIndex}
                        id={`music-school-dash-enroll-month-tick-${tick.monthIndex}`}
                        className="music-school-dash-enroll__month-tick absolute top-0 whitespace-nowrap text-[10px] text-[#6b6e7f]"
                        style={{ left: tick.column * CELL_PITCH }}
                      >
                        {THAI_SHORT_MONTHS[tick.monthIndex]}
                      </span>
                    ))}
                  </div>
                  <div
                    id="music-school-dash-enroll-day-grid"
                    className="music-school-dash-enroll__day-grid grid grid-flow-col gap-[3px]"
                    style={{ gridTemplateRows: "repeat(7, 10px)" }}
                  >
                    {dayGrid.slots.map((date, index) => {
                      const inYear = date.getUTCFullYear() === year;
                      const day = inYear
                        ? dayGrid.byDate.get(toISODate(date)) ?? null
                        : null;
                      const total = day
                        ? day.enrollments + day.checkins
                        : 0;
                      const level = inYear ? dayLevel(total) : -1;
                      const label = day
                        ? `${thShortMonth(date)} สมัครใหม่ ${day.enrollments} คน เช็กอิน ${day.checkins} ครั้ง`
                        : inYear
                          ? `${thShortMonth(date)} ยังไม่มีข้อมูล`
                          : `${thShortMonth(date)} นอกช่วงปี`;
                      return (
                        <div
                          key={index}
                          id={`music-school-dash-enroll-day-cell-${index}`}
                          className={`music-school-dash-enroll__day-cell h-[10px] w-[10px] rounded-[2px] transition-transform ${
                            level >= 0
                              ? `${LEVEL_BG[level]} hover:scale-125 hover:ring-1 hover:ring-[#f5f5f5]/70`
                              : "bg-transparent"
                          }`}
                          aria-label={label}
                          onMouseEnter={
                            day
                              ? (event) =>
                                  showTip(
                                    {
                                      title: thFullDate(date),
                                      enrollments: day.enrollments,
                                      revenue: day.revenue,
                                      checkins: day.checkins,
                                      top_course: day.top_course,
                                    },
                                    event.currentTarget
                                  )
                              : undefined
                          }
                        />
                      );
                    })}
                  </div>
                </div>
                <div
                  id="music-school-dash-enroll-legend"
                  className="music-school-dash-enroll__legend mt-2 flex items-center justify-end gap-1 text-[10px] text-[#6b6e7f]"
                >
                  <span
                    id="music-school-dash-enroll-legend-low"
                    className="music-school-dash-enroll__legend-low"
                  >
                    น้อย
                  </span>
                  {LEGEND_BG.map((bg, index) => (
                    <span
                      key={bg}
                      id={`music-school-dash-enroll-legend-swatch-${index}`}
                      className={`music-school-dash-enroll__legend-swatch h-[10px] w-[10px] rounded-[2px] ${bg}`}
                    />
                  ))}
                  <span
                    id="music-school-dash-enroll-legend-high"
                    className="music-school-dash-enroll__legend-high"
                  >
                    มาก
                  </span>
                </div>
                {tooltipBlock}
              </div>
            </div>
          </div>
        )
      )}

      {data && view === "month" && (
        data.months.length === 0 ? (
          <p
            id="music-school-dash-enroll-month-empty"
            className="music-school-dash-enroll__month-empty rounded-lg bg-[#16181f] px-3 py-6 text-center text-xs text-[#6b6e7f] lg:text-sm"
          >
            ยังไม่มีข้อมูลการสมัครเรียนรายเดือนของปีนี้
          </p>
        ) : (
          <div
            id="music-school-dash-enroll-month"
            className="music-school-dash-enroll__month"
          >
            <div
              id="music-school-dash-enroll-month-wrap"
              className="music-school-dash-enroll__month-wrap relative"
              ref={tipWrapRef}
              onMouseLeave={() => setTip(null)}
            >
              <div
                id="music-school-dash-enroll-month-grid"
                className="music-school-dash-enroll__month-grid grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6"
              >
                {data.months.map((month) => {
                  const date = parseUTCDate(`${month.month}-01`);
                  const total = month.enrollments + month.checkins;
                  const level = ratioLevel(total, monthTotals);
                  return (
                    <div
                      key={month.month}
                      id={`music-school-dash-enroll-month-cell-${month.month}`}
                      className={`music-school-dash-enroll__month-cell flex h-20 flex-col justify-between rounded-lg p-2 transition-transform hover:scale-[1.03] hover:ring-1 hover:ring-[#f5f5f5]/70 ${LEVEL_BG[level]}`}
                      aria-label={`${THAI_FULL_MONTHS[date.getUTCMonth()]} ${beYear(date)} สมัครใหม่ ${month.enrollments} คน เช็กอิน ${month.checkins} ครั้ง`}
                      onMouseEnter={(event) =>
                        showTip(
                          {
                            title: `เดือน ${THAI_FULL_MONTHS[date.getUTCMonth()]} ${beYear(date)}`,
                            enrollments: month.enrollments,
                            revenue: month.revenue,
                            checkins: month.checkins,
                            top_course: month.top_course,
                          },
                          event.currentTarget
                        )
                      }
                    >
                      <span
                        id={`music-school-dash-enroll-month-label-${month.month}`}
                        className="music-school-dash-enroll__month-label text-xs text-[#f5f5f5]"
                      >
                        {thShortMonth(date)}
                      </span>
                      <span
                        id={`music-school-dash-enroll-month-total-${month.month}`}
                        className="music-school-dash-enroll__month-total text-sm font-normal text-[#f5f5f5]"
                      >
                        {`+ ${total.toLocaleString("th-TH")}`}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div
                id="music-school-dash-enroll-month-legend"
                className="music-school-dash-enroll__month-legend mt-3 flex items-center justify-end gap-1 text-[10px] text-[#6b6e7f]"
              >
                <span
                  id="music-school-dash-enroll-month-legend-low"
                  className="music-school-dash-enroll__month-legend-low"
                >
                  น้อย
                </span>
                {LEGEND_BG.map((bg, index) => (
                  <span
                    key={bg}
                    id={`music-school-dash-enroll-month-legend-swatch-${index}`}
                    className={`music-school-dash-enroll__month-legend-swatch h-[10px] w-[10px] rounded-[2px] ${bg}`}
                  />
                ))}
                <span
                  id="music-school-dash-enroll-month-legend-high"
                  className="music-school-dash-enroll__month-legend-high"
                >
                  มาก
                </span>
              </div>
              {tooltipBlock}
            </div>
          </div>
        )
      )}

      {data && view === "year" && (
        data.years.length === 0 ? (
          <p
            id="music-school-dash-enroll-year-empty"
            className="music-school-dash-enroll__year-empty rounded-lg bg-[#16181f] px-3 py-6 text-center text-xs text-[#6b6e7f] lg:text-sm"
          >
            ยังไม่มีข้อมูลภาพรวมทั้งปี
          </p>
        ) : (
          <div
            id="music-school-dash-enroll-year"
            className="music-school-dash-enroll__year space-y-2"
          >
            {data.years.map((item) => {
              const enrollPct =
                yearTotals.enrollments > 0
                  ? Math.round((item.enrollments / yearTotals.enrollments) * 100)
                  : 0;
              const revenuePct =
                yearTotals.revenue > 0
                  ? Math.round((item.revenue / yearTotals.revenue) * 100)
                  : 0;
              const be = item.year + 543;
              return (
                <div
                  key={item.year}
                  id={`music-school-dash-enroll-year-row-${item.year}`}
                  className="music-school-dash-enroll__year-row flex items-center gap-3 rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2.5"
                  title={`สมัครใหม่ ${item.enrollments} คน เช็กอิน ${item.checkins} ครั้ง ยอดเงิน ${baht(item.revenue)}`}
                >
                  <span
                    id={`music-school-dash-enroll-year-label-${item.year}`}
                    className="music-school-dash-enroll__year-label w-14 shrink-0 text-sm text-[#f5f5f5]"
                  >
                    {String(be)}
                  </span>
                  <div
                    id={`music-school-dash-enroll-year-bars-${item.year}`}
                    className="music-school-dash-enroll__year-bars min-w-0 flex-1 space-y-1.5"
                  >
                    <div
                      id={`music-school-dash-enroll-year-enroll-line-${item.year}`}
                      className="music-school-dash-enroll__year-enroll-line flex items-center gap-2"
                    >
                      <span
                        id={`music-school-dash-enroll-year-enroll-caption-${item.year}`}
                        className="music-school-dash-enroll__year-enroll-caption w-12 shrink-0 text-[10px] text-[#6b6e7f] lg:text-xs"
                      >
                        สมัคร
                      </span>
                      <div
                        id={`music-school-dash-enroll-year-enroll-track-${item.year}`}
                        className="music-school-dash-enroll__year-enroll-track h-2 flex-1 overflow-hidden rounded-full bg-[#1b1d26]"
                      >
                        <div
                          id={`music-school-dash-enroll-year-enroll-bar-${item.year}`}
                          className="music-school-dash-enroll__year-enroll-bar h-full rounded-full"
                          style={{
                            width: `${Math.max(enrollPct, 2)}%`,
                            backgroundColor: "var(--color-chart-1, #1b84ff)",
                          }}
                        />
                      </div>
                      <span
                        id={`music-school-dash-enroll-year-enroll-value-${item.year}`}
                        className="music-school-dash-enroll__year-enroll-value w-16 shrink-0 text-right text-xs text-[#9a9cae]"
                      >
                        {`${item.enrollments.toLocaleString("th-TH")} คน`}
                      </span>
                    </div>
                    <div
                      id={`music-school-dash-enroll-year-revenue-line-${item.year}`}
                      className="music-school-dash-enroll__year-revenue-line flex items-center gap-2"
                    >
                      <span
                        id={`music-school-dash-enroll-year-revenue-caption-${item.year}`}
                        className="music-school-dash-enroll__year-revenue-caption w-12 shrink-0 text-[10px] text-[#6b6e7f] lg:text-xs"
                      >
                        ยอดเงิน
                      </span>
                      <div
                        id={`music-school-dash-enroll-year-revenue-track-${item.year}`}
                        className="music-school-dash-enroll__year-revenue-track h-2 flex-1 overflow-hidden rounded-full bg-[#1b1d26]"
                      >
                        <div
                          id={`music-school-dash-enroll-year-revenue-bar-${item.year}`}
                          className="music-school-dash-enroll__year-revenue-bar h-full rounded-full"
                          style={{
                            width: `${Math.max(revenuePct, 2)}%`,
                            backgroundColor: "var(--color-chart-2, #17c653)",
                          }}
                        />
                      </div>
                      <span
                        id={`music-school-dash-enroll-year-revenue-value-${item.year}`}
                        className="music-school-dash-enroll__year-revenue-value w-16 shrink-0 text-right text-xs text-[#9a9cae]"
                      >
                        {baht(item.revenue)}
                      </span>
                    </div>
                  </div>
                  <span
                    id={`music-school-dash-enroll-year-checkins-${item.year}`}
                    className="music-school-dash-enroll__year-checkins w-24 shrink-0 text-right text-xs text-[#9a9cae]"
                  >
                    {`เช็กอิน ${item.checkins.toLocaleString("th-TH")}`}
                  </span>
                </div>
              );
            })}
          </div>
        )
      )}
    </Card>
  );
}
