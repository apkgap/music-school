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

const EMPTY_CELL_CLASS = "bg-[#dcdde3] dark:bg-[#f5f5f5]";

const HEAT_CELL_CLASSES = [
  "bg-[#bbf7d0]",
  "bg-[#4ade80]",
  "bg-[#16a34a]",
  "bg-[#166534]",
];

const LEVEL_BG = [EMPTY_CELL_CLASS, ...HEAT_CELL_CLASSES];

const LEGEND_BG = LEVEL_BG;

const GOLD_CELL_CLASSES = [
  "bg-[#fde047]",
  "bg-[#f6c000]",
  "bg-[#b45309]",
  "bg-[#713f12]",
];

const RAMP_HEAT = [EMPTY_CELL_CLASS, ...HEAT_CELL_CLASSES];
const RAMP_GOLD = [EMPTY_CELL_CLASS, ...GOLD_CELL_CLASSES];

const MONTH_TEXT_CLASS = [
  "text-[#15171e]",
  "text-[#15171e]",
  "text-[#15171e]",
  "text-[#ffffff]",
  "text-[#ffffff]",
];

const CELL_HOVER_HEAT = "hover:shadow-[0_0_12px_rgba(22,163,74,0.45)]";
const CELL_HOVER_GOLD = "hover:shadow-[0_0_12px_rgba(246,192,0,0.45)]";

const METRIC_OPTIONS: { key: "activity" | "revenue"; label: string; icon: string }[] = [
  { key: "activity", label: "กิจกรรม", icon: "ri-activity-line" },
  { key: "revenue", label: "รายรับ", icon: "ri-money-dollar-circle-line" },
];

const CELL_SIZE = 13;
const CELL_GAP = 3;
const CELL_PITCH = CELL_SIZE + CELL_GAP;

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
  if (total >= 8) return 4;
  if (total >= 5) return 3;
  if (total >= 3) return 2;
  if (total >= 1) return 1;
  return 0;
}

function ratioLevel(total: number, max: number): number {
  if (total <= 0 || max <= 0) return 0;
  const ratio = total / max;
  if (ratio >= 0.8) return 4;
  if (ratio >= 0.55) return 3;
  if (ratio >= 0.3) return 2;
  return 1;
}

interface TipState {
  title: string;
  enrollments: number;
  revenue: number;
  checkins: number;
  topCourse: string | null;
  x: number;
  top: number;
  bottom: number;
  flip: boolean;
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
  const [metric, setMetric] = useState<"activity" | "revenue">("activity");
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
    const hasRange = year === 0 && days.length > 0;
    const first = hasRange
      ? parseUTCDate(days[0].date)
      : new Date(Date.UTC(year === 0 ? new Date().getUTCFullYear() : year, 0, 1));
    const last = hasRange
      ? parseUTCDate(days[days.length - 1].date)
      : new Date(Date.UTC(year === 0 ? new Date().getUTCFullYear() : year, 11, 31));
    const start = addDaysUTC(first, -mondayIndex(first));
    const span = Math.round((last.getTime() - start.getTime()) / 86400000) + 1;
    const weekCount = Math.max(Math.ceil(span / 7), 1);
    const slots = Array.from(
      { length: weekCount * 7 },
      (_, index) => addDaysUTC(start, index)
    );
    const ticks: {
      monthIndex: number;
      column: number;
      label: string;
      key: string;
    }[] = [];
    const cursor = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1)
    );
    while (cursor.getTime() <= last.getTime()) {
      ticks.push({
        monthIndex: cursor.getUTCMonth(),
        key: `${cursor.getUTCFullYear()}-${cursor.getUTCMonth()}`,
        column: Math.round(
          (cursor.getTime() - start.getTime()) / 86400000 / 7
        ),
        label:
          year === 0
            ? thShortMonth(cursor)
            : THAI_SHORT_MONTHS[cursor.getUTCMonth()],
      });
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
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

  const summary = useMemo(() => {
    const days = data?.days ?? [];
    let enrollments = 0;
    let checkins = 0;
    let peakTotal = 0;
    let peakIndex = -1;
    for (let index = 0; index < days.length; index += 1) {
      const day = days[index];
      enrollments += day.enrollments;
      checkins += day.checkins;
      const total = day.enrollments + day.checkins;
      if (total > peakTotal) {
        peakTotal = total;
        peakIndex = index;
      }
    }
    const peakDate = peakIndex >= 0 ? parseUTCDate(days[peakIndex].date) : null;
    return { enrollments, checkins, peakTotal, peakDate };
  }, [data]);

  const revenuePeaks = useMemo(() => {
    const days = data?.days ?? [];
    const months = data?.months ?? [];
    let total = 0;
    let dayMax = 0;
    let peakIndex = -1;
    let peakRevenue = 0;
    for (let index = 0; index < days.length; index += 1) {
      const day = days[index];
      total += day.revenue;
      if (day.revenue > dayMax) dayMax = day.revenue;
      if (day.revenue > peakRevenue) {
        peakRevenue = day.revenue;
        peakIndex = index;
      }
    }
    let monthMax = 0;
    for (const month of months) {
      if (month.revenue > monthMax) monthMax = month.revenue;
    }
    const peakDate = peakIndex >= 0 ? parseUTCDate(days[peakIndex].date) : null;
    return { total, dayMax, monthMax, peakRevenue, peakDate };
  }, [data]);

  const cellRamp = metric === "revenue" ? RAMP_GOLD : RAMP_HEAT;
  const cellHoverClass = metric === "revenue" ? CELL_HOVER_GOLD : CELL_HOVER_HEAT;

  const showTip = useCallback((payload: TipPayload, element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    const half = 130;
    const viewportWidth =
      typeof window === "undefined" ? 1200 : window.innerWidth;
    const x = Math.min(
      Math.max(rect.left + rect.width / 2, half),
      Math.max(viewportWidth - half, half)
    );
    setTip({
      title: payload.title,
      enrollments: payload.enrollments,
      revenue: payload.revenue,
      checkins: payload.checkins,
      topCourse: payload.top_course ?? null,
      x,
      top: rect.top,
      bottom: rect.bottom,
      flip: rect.top < 160,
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
          className="music-school-dash-enroll__loading-title h-5 w-52 animate-pulse rounded-lg bg-muted"
        />
        <div
          id="music-school-dash-enroll-loading-grid"
          className="music-school-dash-enroll__loading-grid h-44 animate-pulse rounded-xl bg-muted"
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
        className="music-school-dash-enroll__tooltip pointer-events-none fixed z-50 w-max max-w-[260px]"
        style={{
          left: tip.x,
          top: tip.flip ? tip.bottom + 12 : tip.top - 12,
          transform: tip.flip
            ? "translate(-50%, 0)"
            : "translate(-50%, -100%)",
        }}
      >
        <div
          id="music-school-dash-enroll-tooltip-card"
          className="music-school-dash-enroll__tooltip-card relative min-w-[210px] rounded-xl border border-border bg-popover px-3.5 py-2.5 shadow-xl"
        >
          <p
            id="music-school-dash-enroll-tooltip-title"
            className="music-school-dash-enroll__tooltip-title text-xs text-popover-foreground"
          >
            {tip.title}
          </p>
          <div
            id="music-school-dash-enroll-tooltip-enroll"
            className="music-school-dash-enroll__tooltip-enroll mt-1.5 flex items-center gap-1.5"
          >
            <span
              id="music-school-dash-enroll-tooltip-enroll-dot"
              className="music-school-dash-enroll__tooltip-dot h-1.5 w-1.5 shrink-0 rounded-full bg-[#4ade80]"
            />
            <span
              id="music-school-dash-enroll-tooltip-enroll-label"
              className="music-school-dash-enroll__tooltip-label text-[11px] text-muted-foreground"
            >
              สมัครใหม่
            </span>
            <span
              id="music-school-dash-enroll-tooltip-enroll-value"
              className="music-school-dash-enroll__tooltip-value ml-auto pl-4 text-[11px] text-popover-foreground"
            >
              {`${tip.enrollments.toLocaleString("th-TH")} คน`}
            </span>
          </div>
          <div
            id="music-school-dash-enroll-tooltip-checkin"
            className="music-school-dash-enroll__tooltip-checkin mt-1 flex items-center gap-1.5"
          >
            <span
              id="music-school-dash-enroll-tooltip-checkin-dot"
              className="music-school-dash-enroll__tooltip-dot h-1.5 w-1.5 shrink-0 rounded-full bg-[#d9f9e7]"
            />
            <span
              id="music-school-dash-enroll-tooltip-checkin-label"
              className="music-school-dash-enroll__tooltip-label text-[11px] text-muted-foreground"
            >
              เช็กอิน
            </span>
            <span
              id="music-school-dash-enroll-tooltip-checkin-value"
              className="music-school-dash-enroll__tooltip-value ml-auto pl-4 text-[11px] text-popover-foreground"
            >
              {`${tip.checkins.toLocaleString("th-TH")} ครั้ง`}
            </span>
          </div>
          <div
            id="music-school-dash-enroll-tooltip-course"
            className="music-school-dash-enroll__tooltip-course mt-1 flex items-center gap-1.5"
          >
            <span
              id="music-school-dash-enroll-tooltip-course-dot"
              className="music-school-dash-enroll__tooltip-dot h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground"
            />
            <span
              id="music-school-dash-enroll-tooltip-course-label"
              className="music-school-dash-enroll__tooltip-label text-[11px] text-muted-foreground"
            >
              คอร์สฮิต
            </span>
            <span
              id="music-school-dash-enroll-tooltip-course-value"
              className="music-school-dash-enroll__tooltip-value ml-auto max-w-[120px] truncate pl-4 text-right text-[11px] text-muted-foreground"
            >
              {tip.topCourse ?? "—"}
            </span>
          </div>
          <div
            id="music-school-dash-enroll-tooltip-revenue"
            className="music-school-dash-enroll__tooltip-revenue mt-1.5 flex items-center gap-1.5"
          >
            <span
              id="music-school-dash-enroll-tooltip-revenue-dot"
              className="music-school-dash-enroll__tooltip-dot h-1.5 w-1.5 shrink-0 rounded-full bg-[#f6c000]"
            />
            <span
              id="music-school-dash-enroll-tooltip-revenue-label"
              className="music-school-dash-enroll__tooltip-label text-[11px] text-muted-foreground"
            >
              ยอดเงิน
            </span>
            <span
              id="music-school-dash-enroll-tooltip-revenue-value"
              className="music-school-dash-enroll__tooltip-value ml-auto pl-4 text-[11px] tabular-nums text-[#f6c000]"
            >
              {baht(tip.revenue)}
            </span>
          </div>
          <span
            id="music-school-dash-enroll-tooltip-arrow"
            className={`music-school-dash-enroll__tooltip-arrow absolute left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-popover ${
              tip.flip
                ? "-top-1 border-t border-l border-border"
                : "-bottom-1 border-b border-r border-border"
            }`}
          />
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
          className="music-school-dash-enroll__heading flex items-start gap-2.5"
        >
          <i
            id="music-school-dash-enroll-heading-icon"
            className="music-school-dash-enroll__heading-icon mt-0.5 text-base text-primary ri-calendar-2-line"
          />
          <div
            id="music-school-dash-enroll-heading-text"
            className="music-school-dash-enroll__heading-text"
          >
            <h2
              id="music-school-dash-enroll-title"
              className="music-school-dash-enroll__title text-base text-foreground lg:text-lg"
            >
              ปฏิทินการสมัครเรียน
            </h2>
            <p
              id="music-school-dash-enroll-desc"
              className="music-school-dash-enroll__desc mt-0.5 text-xs text-muted-foreground lg:text-sm"
            >
              {metric === "revenue"
                ? "สีเข้มขึ้นตามรายรับต่อวัน (ยกเว้นรายการที่ยกเลิก)"
                : "จุดต่อวัน = สมัครใหม่ + เช็กอินเข้าเรียน ยิ่งเข้มนี้ยิ่งคึก"}
            </p>
          </div>
        </div>
        <div
          id="music-school-dash-enroll-controls"
          className="music-school-dash-enroll__controls flex flex-col items-end gap-2"
        >
        <div
          id="music-school-dash-enroll-metrics"
          className="music-school-dash-enroll__metrics flex items-center gap-1 rounded-lg border border-border bg-secondary p-1"
        >
          {METRIC_OPTIONS.map((option) => {
            const active = metric === option.key;
            return (
              <button
                key={option.key}
                id={`music-school-dash-enroll-metric-${option.key}`}
                className={`music-school-dash-enroll__metric-btn inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setMetric(option.key);
                  setTip(null);
                }}
              >
                <i
                  id={`music-school-dash-enroll-metric-icon-${option.key}`}
                  className={`music-school-dash-enroll__metric-icon ${option.icon}`}
                  aria-hidden="true"
                />
                {option.label}
              </button>
            );
          })}
        </div>
        <div
          id="music-school-dash-enroll-views"
          className="music-school-dash-enroll__views flex items-center gap-1 rounded-lg border border-border bg-secondary p-1"
        >
          {VIEW_OPTIONS.map((option) => {
            const active = view === option.key;
            return (
              <button
                key={option.key}
                id={`music-school-dash-enroll-view-${option.key}`}
                className={`music-school-dash-enroll__view-btn inline-flex h-8 items-center rounded-md px-3 text-xs transition-colors lg:text-sm ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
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
      </div>

      {data ? (
        <div
          id="music-school-dash-enroll-summary"
          className="music-school-dash-enroll__summary grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div
            id="music-school-dash-enroll-summary-enroll"
            className="music-school-dash-enroll__summary-enroll flex items-center gap-2.5 rounded-xl border border-border bg-secondary/50 px-3 py-2"
          >
            <i
              id="music-school-dash-enroll-summary-enroll-icon"
              className="music-school-dash-enroll__summary-enroll-icon ri-user-add-line shrink-0 text-base text-primary"
            />
            <span
              id="music-school-dash-enroll-summary-enroll-label"
              className="music-school-dash-enroll__summary-enroll-label text-[10px] text-muted-foreground"
            >
              สมัครใหม่รวม
            </span>
            <span
              id="music-school-dash-enroll-summary-enroll-value"
              className="music-school-dash-enroll__summary-enroll-value ml-auto text-sm tabular-nums text-foreground"
            >
              {`${summary.enrollments.toLocaleString("th-TH")} คน`}
            </span>
          </div>
          <div
            id="music-school-dash-enroll-summary-checkin"
            className="music-school-dash-enroll__summary-checkin flex items-center gap-2.5 rounded-xl border border-border bg-secondary/50 px-3 py-2"
          >
            <i
              id="music-school-dash-enroll-summary-checkin-icon"
              className="music-school-dash-enroll__summary-checkin-icon ri-checkbox-circle-line shrink-0 text-base text-[#5eb2ff]"
            />
            <span
              id="music-school-dash-enroll-summary-checkin-label"
              className="music-school-dash-enroll__summary-checkin-label text-[10px] text-muted-foreground"
            >
              เช็กอินรวม
            </span>
            <span
              id="music-school-dash-enroll-summary-checkin-value"
              className="music-school-dash-enroll__summary-checkin-value ml-auto text-sm tabular-nums text-foreground"
            >
              {`${summary.checkins.toLocaleString("th-TH")} ครั้ง`}
            </span>
          </div>
          <div
            id="music-school-dash-enroll-summary-peak"
            className="music-school-dash-enroll__summary-peak flex items-center gap-2.5 rounded-xl border border-border bg-secondary/50 px-3 py-2"
          >
            <i
              id="music-school-dash-enroll-summary-peak-icon"
              className="music-school-dash-enroll__summary-peak-icon ri-fire-line shrink-0 text-base text-primary"
            />
            <span
              id="music-school-dash-enroll-summary-peak-label"
              className="music-school-dash-enroll__summary-peak-label text-[10px] text-muted-foreground"
            >
              วันคึกคักสุด
            </span>
            <span
              id="music-school-dash-enroll-summary-peak-value"
              className="music-school-dash-enroll__summary-peak-value ml-auto text-sm tabular-nums text-foreground"
            >
              {`${summary.peakTotal.toLocaleString("th-TH")} ครั้ง`}
            </span>
            <span
              id="music-school-dash-enroll-summary-peak-date"
              className="music-school-dash-enroll__summary-peak-date w-14 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground/70"
            >
              {summary.peakDate ? thShortMonth(summary.peakDate) : "—"}
            </span>
          </div>
          <div
            id="music-school-dash-enroll-summary-revenue"
            className="music-school-dash-enroll__summary-revenue flex items-center gap-2.5 rounded-xl border border-border bg-secondary/50 px-3 py-2"
          >
            <i
              id="music-school-dash-enroll-summary-revenue-icon"
              className="music-school-dash-enroll__summary-revenue-icon ri-money-dollar-circle-line shrink-0 text-base text-[#f6c000]"
            />
            <span
              id="music-school-dash-enroll-summary-revenue-label"
              className="music-school-dash-enroll__summary-revenue-label text-[10px] text-muted-foreground"
            >
              รายรับรวม
            </span>
            <span
              id="music-school-dash-enroll-summary-revenue-value"
              className="music-school-dash-enroll__summary-revenue-value ml-auto text-sm tabular-nums text-foreground"
            >
              {baht(revenuePeaks.total)}
            </span>
            <span
              id="music-school-dash-enroll-summary-revenue-date"
              className="music-school-dash-enroll__summary-revenue-date w-14 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground/70"
            >
              {revenuePeaks.peakDate ? thShortMonth(revenuePeaks.peakDate) : "—"}
            </span>
          </div>
        </div>
      ) : null}

      {errorBlock}

      {data && view === "day" && (
        data.days.length === 0 ? (
          <p
            id="music-school-dash-enroll-day-empty"
            className="music-school-dash-enroll__day-empty rounded-xl border border-border bg-secondary/40 px-3 py-6 text-center text-xs text-muted-foreground lg:text-sm"
          >
            {year === 0
              ? "ยังไม่มีข้อมูลการสมัครเรียนรายวันตลอดทุกปี"
              : "ยังไม่มีข้อมูลการสมัครเรียนรายวันของปีนี้"}
          </p>
        ) : (
          <div
            id="music-school-dash-enroll-day"
            className="music-school-dash-enroll__day space-y-1"
          >
            <div
              id="music-school-dash-enroll-day-body"
              className="music-school-dash-enroll__day-body flex gap-2"
            >
              <div
                id="music-school-dash-enroll-weekdays"
                className="music-school-dash-enroll__weekdays flex shrink-0 flex-col gap-[3px] pt-4"
              >
                {WEEKDAY_SHORTS.map((label, index) => (
                  <span
                    key={label}
                    id={`music-school-dash-enroll-weekday-${index}`}
                    className="music-school-dash-enroll__weekday-label flex h-[13px] w-5 items-center justify-end text-[10px] leading-[13px] text-muted-foreground"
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
                        key={tick.key}
                        id={`music-school-dash-enroll-month-tick-${tick.key}`}
                        className="music-school-dash-enroll__month-tick absolute top-0 whitespace-nowrap text-[10px] font-normal text-muted-foreground lg:text-xs"
                        style={{ left: tick.column * CELL_PITCH }}
                      >
                        {tick.label}
                      </span>
                    ))}
                  </div>
                  <div
                    id="music-school-dash-enroll-day-grid"
                    className="music-school-dash-enroll__day-grid grid grid-flow-col gap-[3px]"
                    style={{ gridTemplateRows: `repeat(7, ${CELL_SIZE}px)` }}
                  >
                    {dayGrid.slots.map((date, index) => {
                      const inYear =
                        year === 0 || date.getUTCFullYear() === year;
                      const day = inYear
                        ? dayGrid.byDate.get(toISODate(date)) ?? null
                        : null;
                      const total = day
                        ? day.enrollments + day.checkins
                        : 0;
                      const level = inYear
                        ? metric === "revenue"
                          ? ratioLevel(day ? day.revenue : 0, revenuePeaks.dayMax)
                          : dayLevel(total)
                        : -1;
                      const label = day
                        ? `${thShortMonth(date)} สมัครใหม่ ${day.enrollments} คน เช็กอิน ${day.checkins} ครั้ง`
                        : inYear
                          ? `${thShortMonth(date)} ยังไม่มีข้อมูล`
                          : `${thShortMonth(date)} นอกช่วงปี`;
                      return (
                        <div
                          key={index}
                          id={`music-school-dash-enroll-day-cell-${index}`}
                          className={`music-school-dash-enroll__day-cell relative h-[13px] w-[13px] rounded-[4px] transition-all duration-150 ${
                            level >= 0
                              ? `${cellRamp[level]} ${cellHoverClass} hover:z-10 hover:scale-[1.35] hover:ring-2 hover:ring-white/80`
                              : "pointer-events-none opacity-0"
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
                  className="music-school-dash-enroll__legend mt-2 flex items-center justify-end gap-1.5 text-[10px] text-muted-foreground"
                >
                  <span
                    id="music-school-dash-enroll-legend-low"
                    className="music-school-dash-enroll__legend-low"
                  >
                    น้อย
                  </span>
                  {(metric === "revenue" ? RAMP_GOLD : LEGEND_BG).map((bg, index) => (
                    <span
                      key={index}
                      id={`music-school-dash-enroll-legend-swatch-${index}`}
                      className={`music-school-dash-enroll__legend-swatch h-3 w-3 rounded-[4px] ${bg}`}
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
            className="music-school-dash-enroll__month-empty rounded-xl border border-border bg-secondary/40 px-3 py-6 text-center text-xs text-muted-foreground lg:text-sm"
          >
            {year === 0
              ? "ยังไม่มีข้อมูลการสมัครเรียนรายเดือนตลอดทุกปี"
              : "ยังไม่มีข้อมูลการสมัครเรียนรายเดือนของปีนี้"}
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
                className="music-school-dash-enroll__month-grid grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6"
              >
                {data.months.map((month) => {
                  const date = parseUTCDate(`${month.month}-01`);
                  const total = month.enrollments + month.checkins;
                  const level =
                    metric === "revenue"
                      ? ratioLevel(month.revenue, revenuePeaks.monthMax)
                      : ratioLevel(total, monthTotals);
                  return (
                    <div
                      key={month.month}
                      id={`music-school-dash-enroll-month-cell-${month.month}`}
                      className={`music-school-dash-enroll__month-cell flex h-24 flex-col justify-between rounded-lg p-3 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(0,0,0,0.45)] hover:ring-1 hover:ring-white/30 ${cellRamp[level]} ${MONTH_TEXT_CLASS[level]}`}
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
                        className="music-school-dash-enroll__month-label text-xs"
                      >
                        {thShortMonth(date)}
                      </span>
                      <span
                        id={`music-school-dash-enroll-month-total-${month.month}`}
                        className="music-school-dash-enroll__month-total text-lg tabular-nums"
                      >
                        {metric === "revenue"
                          ? baht(month.revenue)
                          : `+ ${total.toLocaleString("th-TH")}`}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div
                id="music-school-dash-enroll-month-legend"
                className="music-school-dash-enroll__month-legend mt-3 flex items-center justify-end gap-1.5 text-[10px] text-muted-foreground"
              >
                <span
                  id="music-school-dash-enroll-month-legend-low"
                  className="music-school-dash-enroll__month-legend-low"
                >
                  น้อย
                </span>
                {LEGEND_BG.map((bg, index) => (
                  <span
                    key={index}
                    id={`music-school-dash-enroll-month-legend-swatch-${index}`}
                    className={`music-school-dash-enroll__month-legend-swatch h-3 w-3 rounded-[4px] ${bg}`}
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
            className="music-school-dash-enroll__year-empty rounded-xl border border-border bg-secondary/40 px-3 py-6 text-center text-xs text-muted-foreground lg:text-sm"
          >
            ยังไม่มีข้อมูลภาพรวมทั้งปี
          </p>
        ) : (
          <div
            id="music-school-dash-enroll-year"
            className="music-school-dash-enroll__year divide-y divide-border overflow-hidden rounded-2xl border border-border bg-secondary/40"
          >
            <div
              id="music-school-dash-enroll-year-head"
              className="music-school-dash-enroll__year-head flex items-center gap-3 bg-muted/40 px-4 py-2.5 lg:gap-4"
            >
              <span
                id="music-school-dash-enroll-year-head-year"
                className="music-school-dash-enroll__year-head-year w-12 shrink-0 text-[10px] text-muted-foreground lg:text-xs"
              >
                ปี
              </span>
              <span
                id="music-school-dash-enroll-year-head-share"
                className="music-school-dash-enroll__year-head-share min-w-0 flex-1 text-[10px] text-muted-foreground lg:text-xs"
              >
                {metric === "revenue" ? "สัดส่วนรายรับ" : "สัดส่วนกิจกรรม"}
              </span>
              <span
                id="music-school-dash-enroll-year-head-enroll"
                className="music-school-dash-enroll__year-head-enroll w-20 shrink-0 text-right text-[10px] text-muted-foreground lg:text-xs"
              >
                สมัครใหม่
              </span>
              <span
                id="music-school-dash-enroll-year-head-checkin"
                className="music-school-dash-enroll__year-head-checkin w-20 shrink-0 text-right text-[10px] text-muted-foreground lg:text-xs"
              >
                เช็กอิน
              </span>
              <span
                id="music-school-dash-enroll-year-head-revenue"
                className="music-school-dash-enroll__year-head-revenue w-24 shrink-0 text-right text-[10px] text-muted-foreground lg:text-xs"
              >
                ยอดเงิน
              </span>
            </div>
            {data.years.map((item) => {
              const enrollPct =
                yearTotals.enrollments > 0
                  ? Math.round((item.enrollments / yearTotals.enrollments) * 100)
                  : 0;
              const revenuePct =
                yearTotals.revenue > 0
                  ? Math.round((item.revenue / yearTotals.revenue) * 100)
                  : 0;
              const sharePct = metric === "revenue" ? revenuePct : enrollPct;
              const be = item.year + 543;
              return (
                <div
                  key={item.year}
                  id={`music-school-dash-enroll-year-row-${item.year}`}
                  className="music-school-dash-enroll__year-row flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40 lg:gap-4"
                  title={`สมัครใหม่ ${item.enrollments} คน เช็กอิน ${item.checkins} ครั้ง ยอดเงิน ${baht(item.revenue)}`}
                >
                  <span
                    id={`music-school-dash-enroll-year-label-${item.year}`}
                    className="music-school-dash-enroll__year-label w-12 shrink-0 text-sm font-semibold tabular-nums text-foreground"
                  >
                    {String(be)}
                  </span>
                  <div
                    id={`music-school-dash-enroll-year-share-${item.year}`}
                    className="music-school-dash-enroll__year-share flex min-w-0 flex-1 items-center gap-2.5"
                  >
                    <div
                      id={`music-school-dash-enroll-year-track-${item.year}`}
                      className="music-school-dash-enroll__year-track h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        id={`music-school-dash-enroll-year-fill-${item.year}`}
                        className={`music-school-dash-enroll__year-fill h-full rounded-full transition-all duration-500 ${
                          metric === "revenue"
                            ? "bg-[#f6c000] shadow-[0_0_10px_rgba(246,192,0,0.35)]"
                            : "bg-[#4ade80] shadow-[0_0_10px_rgba(74,222,128,0.3)]"
                        }`}
                        style={{ width: `${Math.max(sharePct, 2)}%` }}
                      />
                    </div>
                    <span
                      id={`music-school-dash-enroll-year-pct-${item.year}`}
                      className="music-school-dash-enroll__year-pct w-9 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground/70"
                    >
                      {`${sharePct}%`}
                    </span>
                  </div>
                  <span
                    id={`music-school-dash-enroll-year-enrollments-${item.year}`}
                    className="music-school-dash-enroll__year-enrollments w-20 shrink-0 text-right text-sm tabular-nums text-foreground"
                  >
                    {item.enrollments.toLocaleString("th-TH")}
                  </span>
                  <span
                    id={`music-school-dash-enroll-year-checkins-${item.year}`}
                    className="music-school-dash-enroll__year-checkins w-20 shrink-0 text-right text-sm tabular-nums text-muted-foreground"
                  >
                    {item.checkins.toLocaleString("th-TH")}
                  </span>
                  <span
                    id={`music-school-dash-enroll-year-revenue-${item.year}`}
                    className="music-school-dash-enroll__year-revenue w-24 shrink-0 text-right text-sm tabular-nums text-[#f6c000]"
                  >
                    {baht(item.revenue)}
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
