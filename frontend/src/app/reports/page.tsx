"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import PageSkeleton from "@/components/PageSkeleton";
import PercentBar from "@/components/PercentBar";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import DatePicker from "@/components/ui/DatePicker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  endOfMonth,
  endOfYear,
  format,
  startOfMonth,
  startOfYear,
  subMonths,
} from "date-fns";
import {
  fetchReportsAttendance,
  fetchReportsRevenue,
  fetchReportsSummary,
} from "@/lib/api";
import type {
  ReportsAttendanceByTeacher,
  ReportsRevenuePoint,
  ReportsSummary,
} from "@/types/models";

type PresetKey = "this_month" | "last_month" | "last_3_months" | "this_year" | "custom";

const PRESET_OPTIONS: { value: Exclude<PresetKey, "custom">; label: string }[] = [
  { value: "this_month", label: "เดือนนี้" },
  { value: "last_month", label: "เดือนก่อนหน้า" },
  { value: "last_3_months", label: "3 เดือนล่าสุด" },
  { value: "this_year", label: "ปีนี้" },
];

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

const DATE_FMT = "yyyy-MM-dd";

function rangeForPreset(preset: Exclude<PresetKey, "custom">): {
  from: string;
  to: string;
} {
  const now = new Date();
  switch (preset) {
    case "last_month": {
      const prev = subMonths(now, 1);
      return {
        from: format(startOfMonth(prev), DATE_FMT),
        to: format(endOfMonth(prev), DATE_FMT),
      };
    }
    case "last_3_months":
      return {
        from: format(startOfMonth(subMonths(now, 2)), DATE_FMT),
        to: format(endOfMonth(now), DATE_FMT),
      };
    case "this_year":
      return {
        from: format(startOfYear(now), DATE_FMT),
        to: format(endOfYear(now), DATE_FMT),
      };
    case "this_month":
    default:
      return {
        from: format(startOfMonth(now), DATE_FMT),
        to: format(endOfMonth(now), DATE_FMT),
      };
  }
}

function monthLabel(month: string): string {
  const [yearText, monthText] = month.split("-");
  const monthIndex = Number(monthText) - 1;
  const shortName = THAI_SHORT_MONTHS[monthIndex] ?? monthText;
  return `${shortName} ${Number(yearText) + 543}`;
}

const bahtLabel = (amount: number): string => `฿${amount.toLocaleString("th-TH")}`;

function exportCsv(filename: string, rows: (string | number)[][]): void {
  const escapeCell = (cell: string | number) =>
    `"${String(cell).replace(/"/g, '""')}"`;
  const content = rows.map((row) => row.map(escapeCell).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${content}`], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const { user } = useCurrentUser();
  const initialRange = rangeForPreset("this_month");
  const [preset, setPreset] = useState<PresetKey>("this_month");
  const [fromDate, setFromDate] = useState(initialRange.from);
  const [toDate, setToDate] = useState(initialRange.to);

  const [summary, setSummary] = useState<ReportsSummary | null>(null);
  const [revenue, setRevenue] = useState<ReportsRevenuePoint[]>([]);
  const [attendance, setAttendance] = useState<ReportsAttendanceByTeacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const loadReports = useCallback(async () => {
    if (!fromDate || !toDate) return;
    const request = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const [summaryData, revenueData, attendanceData] = await Promise.all([
        fetchReportsSummary(fromDate, toDate),
        fetchReportsRevenue(fromDate, toDate),
        fetchReportsAttendance(fromDate, toDate),
      ]);
      if (request !== requestRef.current) return;
      setSummary(summaryData);
      setRevenue(revenueData.items);
      setAttendance(attendanceData.items);
    } catch (err) {
      if (request !== requestRef.current) return;
      setError(
        err instanceof Error ? err.message : "ไม่สามารถโหลดข้อมูลรายงานได้"
      );
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const applyPreset = (next: Exclude<PresetKey, "custom">) => {
    const range = rangeForPreset(next);
    setPreset(next);
    setFromDate(range.from);
    setToDate(range.to);
  };

  const attendanceTotals = summary
    ? summary.attendance.present +
    summary.attendance.absent +
    summary.attendance.late +
    summary.attendance.excused
    : 0;
  const maxRevenue = Math.max(1, ...revenue.map((point) => point.total));

  const handleExportRevenueCsv = () => {
    exportCsv(`music-school-revenue-${fromDate}-${toDate}.csv`, [
      ["เดือน", "รายได้ (บาท)"],
      ...revenue.map((point) => [point.month, point.total]),
    ]);
  };

  const handleExportAttendanceCsv = () => {
    exportCsv(`music-school-attendance-${fromDate}-${toDate}.csv`, [
      ["ครูผู้สอน", "มาเรียน", "ขาดเรียน", "มาสาย", "ลา", "% มาเรียน"],
      ...attendance.map((row) => {
        const total = row.present + row.absent + row.late + row.excused;
        const pct = total > 0 ? Math.round((row.present / total) * 100) : 0;
        return [row.teacher_name, row.present, row.absent, row.late, row.excused, pct];
      }),
    ]);
  };

  if (loading && summary === null) {
    return <PageSkeleton variant="dashboard" />;
  }

  return (
    <div
      id="music-school-reports"
      className="music-school-reports mx-auto max-w-7xl space-y-5"
    >
      {/* Header */}
      <div
        id="music-school-reports-header"
        className="music-school-reports__header flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div
          id="music-school-reports-header-info"
          className="music-school-reports__header-info"
        >
          <h1
            id="music-school-reports-title"
            className="music-school-reports__title text-xl font-normal text-[#f5f5f5] lg:text-2xl"
          >
            รายงาน
          </h1>
          <p
            id="music-school-reports-subtitle"
            className="music-school-reports__subtitle mt-1 text-xs text-[#9a9cae] lg:text-sm"
          >
            สรุปภาพรวมการเงิน การเข้าเรียน และตารางเรียนตามช่วงเวลา พร้อมส่งออก CSV
          </p>
        </div>

        <div
          id="music-school-reports-period-controls"
          className="music-school-reports__period-controls flex flex-wrap items-center gap-2.5"
        >
          <select
            id="music-school-reports-preset"
            value={preset}
            onChange={(e) => {
              const value = e.target.value as Exclude<PresetKey, "custom">;
              applyPreset(value);
            }}
            aria-label="ช่วงเวลาของรายงาน"
            className="music-school-reports__preset h-9 rounded-lg border border-[#1e2028] bg-[#16181f] px-3 text-xs lg:text-sm text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none"
          >
            {PRESET_OPTIONS.map((opt) => (
              <option
                key={opt.value}
                id={`music-school-reports-preset-option-${opt.value}`}
                className="music-school-reports__preset-option"
                value={opt.value}
              >
                {opt.label}
              </option>
            ))}
            <option
              id="music-school-reports-preset-option-custom"
              className="music-school-reports__preset-option-2"
              value="custom"
              disabled
            >
              ช่วงกำหนดเอง
            </option>
          </select>
          <DatePicker
            id="music-school-reports-from"
            value={fromDate}
            onChange={(val) => {
              setFromDate(val);
              setPreset("custom");
            }}
            placeholder="ตั้งแต่วันที่"
            className="music-school-reports__period-from"
          />
          <i
            id="music-school-reports-period-arrow"
            className="music-school-reports__period-arrow ri-arrow-right-line text-xs lg:text-sm text-[#6b6e7f]"
            aria-hidden="true"
          />
          <DatePicker
            id="music-school-reports-to"
            value={toDate}
            onChange={(val) => {
              setToDate(val);
              setPreset("custom");
            }}
            placeholder="ถึงวันที่"
            className="music-school-reports__period-to"
          />
        </div>
      </div>

      {error && (
        <p
          id="music-school-reports-error"
          role="alert"
          className="music-school-reports__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
        >
          {error}
        </p>
      )}

      {/* Summary stat cards */}
      <div
        id="music-school-reports-stats"
        className="music-school-reports__stats grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Card
          id="music-school-reports-stat-revenue"
          className="music-school-reports__stat flex items-center gap-3.5 bg-[#111217] p-4"
        >
          <div
            id="music-school-reports-stat-revenue-icon-wrap"
            className="music-school-reports__stat-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1b84ff]/15 text-[#1b84ff]"
          >
            <i
              id="music-school-reports-stat-revenue-icon"
              className="music-school-reports__stat-icon ri-money-dollar-circle-line text-lg"
              aria-hidden="true"
            />
          </div>
          <div id="music-school-reports-stat-revenue-body" className="music-school-reports__stat-body min-w-0">
            <p
              id="music-school-reports-stat-revenue-label"
              className="music-school-reports__stat-label text-xs text-[#9a9cae] lg:text-sm"
            >
              รายรับรวมในช่วง
            </p>
            <p
              id="music-school-reports-stat-revenue-value"
              className="music-school-reports__stat-value truncate text-lg font-normal text-[#f5f5f5] lg:text-xl"
            >
              {bahtLabel(summary?.revenue_total ?? 0)}
            </p>
          </div>
        </Card>

        <Card
          id="music-school-reports-stat-payments"
          className="music-school-reports__stat flex items-center gap-3.5 bg-[#111217] p-4"
        >
          <div
            id="music-school-reports-stat-payments-icon-wrap"
            className="music-school-reports__stat-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1b84ff]/15 text-[#1b84ff]"
          >
            <i
              id="music-school-reports-stat-payments-icon"
              className="music-school-reports__stat-icon ri-bank-card-line text-lg"
              aria-hidden="true"
            />
          </div>
          <div id="music-school-reports-stat-payments-body" className="music-school-reports__stat-body min-w-0">
            <p
              id="music-school-reports-stat-payments-label"
              className="music-school-reports__stat-label text-xs text-[#9a9cae] lg:text-sm"
            >
              รายการชำระเงิน
            </p>
            <p
              id="music-school-reports-stat-payments-value"
              className="music-school-reports__stat-value text-lg font-normal text-[#f5f5f5] lg:text-xl"
            >
              {summary?.payments_count ?? 0} รายการ
            </p>
          </div>
        </Card>

        <Card
          id="music-school-reports-stat-attendance"
          className="music-school-reports__stat flex items-center gap-3.5 bg-[#111217] p-4"
        >
          <div
            id="music-school-reports-stat-attendance-icon-wrap"
            className="music-school-reports__stat-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1b84ff]/15 text-[#1b84ff]"
          >
            <i
              id="music-school-reports-stat-attendance-icon"
              className="music-school-reports__stat-icon ri-user-received-2-line text-lg"
              aria-hidden="true"
            />
          </div>
          <div id="music-school-reports-stat-attendance-body" className="music-school-reports__stat-body min-w-0">
            <p
              id="music-school-reports-stat-attendance-label"
              className="music-school-reports__stat-label text-xs text-[#9a9cae] lg:text-sm"
            >
              มาเรียน {summary?.attendance.present ?? 0} ครั้ง
            </p>
            <p
              id="music-school-reports-stat-attendance-value"
              className="music-school-reports__stat-value text-lg font-normal text-[#f5f5f5] lg:text-xl"
            >
              ขาด{" "}
              {summary?.attendance.absent ?? 0}
            </p>
            <p
              id="music-school-reports-stat-attendance-note"
              className="music-school-reports__stat-note text-xs text-[#6b6e7f] lg:text-sm"
            >
              สาย {summary?.attendance.late ?? 0} • ลา{" "}
              {summary?.attendance.excused ?? 0}
              {attendanceTotals > 0
                ? ` • คิดเป็น ${Math.round(
                  ((summary?.attendance.present ?? 0) / attendanceTotals) * 100
                )}% ของการลงเวลา`
                : ""}
            </p>
          </div>
        </Card>

        <Card
          id="music-school-reports-stat-schedules"
          className="music-school-reports__stat flex items-center gap-3.5 bg-[#111217] p-4"
        >
          <div
            id="music-school-reports-stat-schedules-icon-wrap"
            className="music-school-reports__stat-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1b84ff]/15 text-[#1b84ff]"
          >
            <i
              id="music-school-reports-stat-schedules-icon"
              className="music-school-reports__stat-icon ri-calendar-schedule-line text-lg"
              aria-hidden="true"
            />
          </div>
          <div id="music-school-reports-stat-schedules-body" className="music-school-reports__stat-body min-w-0">
            <p
              id="music-school-reports-stat-schedules-label"
              className="music-school-reports__stat-label text-xs text-[#9a9cae] lg:text-sm"
            >
              คาบที่รอเรียน
            </p>
            <p
              id="music-school-reports-stat-schedules-value"
              className="music-school-reports__stat-value text-lg font-normal text-[#f5f5f5] lg:text-xl"
            >
              {summary?.schedules.upcoming ?? 0} คาบ
            </p>
            <p
              id="music-school-reports-stat-schedules-note"
              className="music-school-reports__stat-note text-xs text-[#6b6e7f] lg:text-sm"
            >
              เรียนแล้ว {summary?.schedules.completed ?? 0} • ยกเลิก{" "}
              {summary?.schedules.cancelled ?? 0}
            </p>
          </div>
        </Card>

        <Card
          id="music-school-reports-stat-packages"
          className="music-school-reports__stat flex items-center gap-3.5 bg-[#111217] p-4"
        >
          <div
            id="music-school-reports-stat-packages-icon-wrap"
            className="music-school-reports__stat-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1b84ff]/15 text-[#1b84ff]"
          >
            <i
              id="music-school-reports-stat-packages-icon"
              className="music-school-reports__stat-icon ri-box-3-line text-lg"
              aria-hidden="true"
            />
          </div>
          <div id="music-school-reports-stat-packages-body" className="music-school-reports__stat-body min-w-0">
            <p
              id="music-school-reports-stat-packages-label"
              className="music-school-reports__stat-label text-xs text-[#9a9cae] lg:text-sm"
            >
              แพ็กเกจใช้งานอยู่
            </p>
            <p
              id="music-school-reports-stat-packages-value"
              className="music-school-reports__stat-value text-lg font-normal text-[#f5f5f5] lg:text-xl"
            >
              {summary?.active_packages ?? 0} แพ็กเกจ
            </p>
          </div>
        </Card>

        <Card
          id="music-school-reports-stat-expiring"
          className="music-school-reports__stat flex items-center gap-3.5 bg-[#111217] p-4"
        >
          <div
            id="music-school-reports-stat-expiring-icon-wrap"
            className="music-school-reports__stat-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1b84ff]/15 text-[#1b84ff]"
          >
            <i
              id="music-school-reports-stat-expiring-icon"
              className="music-school-reports__stat-icon ri-timer-flash-line text-lg"
              aria-hidden="true"
            />
          </div>
          <div id="music-school-reports-stat-expiring-body" className="music-school-reports__stat-body min-w-0">
            <p
              id="music-school-reports-stat-expiring-label"
              className="music-school-reports__stat-label text-xs text-[#9a9cae] lg:text-sm"
            >
              แพ็กเกจใกล้หมดอายุ
            </p>
            <p
              id="music-school-reports-stat-expiring-value"
              className="music-school-reports__stat-value text-lg font-normal text-[#f5f5f5] lg:text-xl"
            >
              {summary?.expiring_packages ?? 0} แพ็กเกจ
            </p>
          </div>
        </Card>

        <Card
          id="music-school-reports-stat-new-students"
          className="music-school-reports__stat flex items-center gap-3.5 bg-[#111217] p-4"
        >
          <div
            id="music-school-reports-stat-new-students-icon-wrap"
            className="music-school-reports__stat-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1b84ff]/15 text-[#1b84ff]"
          >
            <i
              id="music-school-reports-stat-new-students-icon"
              className="music-school-reports__stat-icon ri-user-add-line text-lg"
              aria-hidden="true"
            />
          </div>
          <div
            id="music-school-reports-stat-new-students-body"
            className="music-school-reports__stat-body min-w-0"
          >
            <p
              id="music-school-reports-stat-new-students-label"
              className="music-school-reports__stat-label text-xs text-[#9a9cae] lg:text-sm"
            >
              นักเรียนใหม่ในช่วง
            </p>
            <p
              id="music-school-reports-stat-new-students-value"
              className="music-school-reports__stat-value text-lg font-normal text-[#f5f5f5] lg:text-xl"
            >
              {summary?.new_students ?? 0} คน
            </p>
          </div>
        </Card>

        <Card
          id="music-school-reports-stat-loading"
          className="music-school-reports__stat flex items-center justify-center bg-[#111217] p-4"
        >
          <p
            id="music-school-reports-stat-loading-note"
            className="music-school-reports__stat-note flex items-center gap-1.5 text-xs text-[#6b6e7f] lg:text-sm"
          >
            <i
              id="music-school-reports-stat-loading-icon"
              className="music-school-reports__stat-loading-icon ri-bar-chart-2-line text-[#1b84ff]"
              aria-hidden="true"
            />
            {loading ? "กำลังอัปเดตข้อมูล..." : "ข้อมูลอัปเดตล่าสุดแล้ว"}
          </p>
        </Card>
      </div>

      {/* Monthly revenue chart */}
      <Card
        id="music-school-reports-revenue-card"
        className="music-school-reports__revenue-card p-5"
      >
        <div
          id="music-school-reports-revenue-header"
          className="music-school-reports__revenue-header flex flex-wrap items-center justify-between gap-2"
        >
          <div id="music-school-reports-revenue-heading" className="music-school-reports__revenue-heading">
            <h2
              id="music-school-reports-revenue-title"
              className="music-school-reports__revenue-title text-base font-normal text-[#f5f5f5]"
            >
              รายได้รายเดือน
            </h2>
            <p
              id="music-school-reports-revenue-desc"
              className="music-school-reports__revenue-desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
            >
              แสดงรายได้รายเดือนจากข้อมูลรายงานที่ดึงมาจาก API (สร้างด้วย div ล้วน ไม่ต้องใช้ไลบรารีกราฟ)
            </p>
          </div>
          <Button
            id="music-school-reports-revenue-csv-btn"
            type="button"
            size="sm"
            variant="outline"
            disabled={revenue.length === 0}
            onClick={handleExportRevenueCsv}
            className="music-school-reports__csv-btn h-8 gap-1.5 text-[#1b84ff]"
          >
            <i
              id="music-school-reports-revenue-csv-icon"
              className="music-school-reports__csv-icon ri-download-2-line"
              aria-hidden="true"
            />
            ส่งออก CSV
          </Button>
        </div>

        {revenue.length === 0 ? (
          <p
            id="music-school-reports-revenue-empty"
            className="music-school-reports__revenue-empty mt-6 rounded-lg bg-[#16181f] px-4 py-8 text-center text-xs text-[#6b6e7f] lg:text-sm"
          >
            ยังไม่มีรายการชำระเงินในช่วงเวลานี้
          </p>
        ) : (
          <div
            id="music-school-reports-revenue-chart"
            className="music-school-reports__revenue-chart mt-6 flex items-end gap-3 overflow-x-auto pb-1"
          >
            {revenue.map((point, _idx) => {
              const heightPct = Math.max(3, Math.round((point.total / maxRevenue) * 100));
              return (
                <div
                  key={point.month}
                  id={`music-school-reports-revenue-col-${_idx}`}
                  className="music-school-reports__revenue-col flex min-w-[64px] flex-1 flex-col items-center gap-1.5"
                  title={`${monthLabel(point.month)} — ${bahtLabel(point.total)}`}
                >
                  <span
                    id={`music-school-reports-revenue-amount-${_idx}`}
                    className="music-school-reports__revenue-amount whitespace-nowrap text-xs text-[#9a9cae] lg:text-sm"
                  >
                    {bahtLabel(point.total)}
                  </span>
                  <div
                    id={`music-school-reports-revenue-bar-track-${_idx}`}
                    className="music-school-reports__revenue-bar-track flex h-40 w-full items-end"
                  >
                    <div
                      id={`music-school-reports-revenue-bar-${_idx}`}
                      className="music-school-reports__revenue-bar w-full rounded-t-lg bg-[#1b84ff]/80 transition-all duration-300 hover:bg-[#1b84ff]"
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    id={`music-school-reports-revenue-month-${_idx}`}
                    className="music-school-reports__revenue-month whitespace-nowrap text-xs text-[#6b6e7f] lg:text-sm"
                  >
                    {monthLabel(point.month)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Attendance by teacher */}
      <Card
        id="music-school-reports-attendance-card"
        className="music-school-reports__attendance-card p-5"
      >
        <div
          id="music-school-reports-attendance-header"
          className="music-school-reports__attendance-header flex flex-wrap items-center justify-between gap-2"
        >
          <div id="music-school-reports-attendance-heading" className="music-school-reports__attendance-heading">
            <h2
              id="music-school-reports-attendance-title"
              className="music-school-reports__attendance-title text-base font-normal text-[#f5f5f5]"
            >
              การเข้าเรียนแยกตามครูผู้สอน
            </h2>
            <p
              id="music-school-reports-attendance-desc"
              className="music-school-reports__attendance-desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
            >
              นับจากการลงเวลาเรียนทั้งหมดในช่วงเวลาที่เลือก
            </p>
          </div>
          <Button
            id="music-school-reports-attendance-csv-btn"
            type="button"
            size="sm"
            variant="outline"
            disabled={attendance.length === 0}
            onClick={handleExportAttendanceCsv}
            className="music-school-reports__csv-btn-2 h-8 gap-1.5 text-[#1b84ff]"
          >
            <i
              id="music-school-reports-attendance-csv-icon"
              className="music-school-reports__csv-icon-2 ri-download-2-line"
              aria-hidden="true"
            />
            ส่งออก CSV
          </Button>
        </div>

        {attendance.length === 0 ? (
          <p
            id="music-school-reports-attendance-empty"
            className="music-school-reports__attendance-empty mt-6 rounded-lg bg-[#16181f] px-4 py-8 text-center text-xs text-[#6b6e7f] lg:text-sm"
          >
            ยังไม่มีข้อมูลการเข้าเรียนในช่วงเวลานี้
          </p>
        ) : (
          <div
            id="music-school-reports-attendance-table-wrap"
            className="music-school-reports__attendance-table-wrap mt-4 overflow-x-auto rounded-xl border border-[#1e2028]"
          >
            <Table
              id="music-school-reports-attendance-table"
              className="music-school-reports__attendance-table min-w-[760px] border-collapse"
            >
              <TableHeader
                id="music-school-reports-attendance-thead"
                className="music-school-reports__attendance-thead"
              >
                <TableRow
                  id="music-school-reports-attendance-head-row"
                  className="music-school-reports__attendance-head-row hover:bg-transparent"
                >
                  <TableHead
                    id="music-school-reports-attendance-th-teacher"
                    className="music-school-reports__attendance-th py-3"
                  >
                    ครูผู้สอน
                  </TableHead>
                  <TableHead
                    id="music-school-reports-attendance-th-present"
                    className="music-school-reports__attendance-th-2 py-3"
                  >
                    มาเรียน
                  </TableHead>
                  <TableHead
                    id="music-school-reports-attendance-th-absent"
                    className="music-school-reports__attendance-th-3 py-3"
                  >
                    ขาด
                  </TableHead>
                  <TableHead
                    id="music-school-reports-attendance-th-late"
                    className="music-school-reports__attendance-th-4 py-3"
                  >
                    สาย
                  </TableHead>
                  <TableHead
                    id="music-school-reports-attendance-th-excused"
                    className="music-school-reports__attendance-th-5 py-3"
                  >
                    ลา
                  </TableHead>
                  <TableHead
                    id="music-school-reports-attendance-th-rate"
                    className="music-school-reports__attendance-th-6 py-3"
                  >
                    % เข้าทำงาน
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody
                id="music-school-reports-attendance-tbody"
                className="music-school-reports__attendance-tbody"
              >
                {attendance.map((row, _idx) => {
                  const total = row.present + row.absent + row.late + row.excused;
                  const pct = total > 0 ? Math.round((row.present / total) * 100) : 0;
                  return (
                    <TableRow
                      key={row.teacher_id}
                      id={`music-school-reports-attendance-row-${row.teacher_id}`}
                      className="music-school-reports__attendance-row"
                    >
                      <TableCell
                        id={`music-school-reports-attendance-cell-teacher-${_idx}`}
                        className="music-school-reports__attendance-cell font-normal text-[#f5f5f5]"
                      >
                        {row.teacher_name}
                      </TableCell>
                      <TableCell
                        id={`music-school-reports-attendance-cell-present-${_idx}`}
                        className="music-school-reports__attendance-cell-2 tabular-nums text-[#17c653]"
                      >
                        {row.present}
                      </TableCell>
                      <TableCell
                        id={`music-school-reports-attendance-cell-absent-${_idx}`}
                        className="music-school-reports__attendance-cell-3 tabular-nums text-[#f8285a]"
                      >
                        {row.absent}
                      </TableCell>
                      <TableCell
                        id={`music-school-reports-attendance-cell-late-${_idx}`}
                        className="music-school-reports__attendance-cell-4 tabular-nums text-[#f6c000]"
                      >
                        {row.late}
                      </TableCell>
                      <TableCell
                        id={`music-school-reports-attendance-cell-excused-${_idx}`}
                        className="music-school-reports__attendance-cell-5 tabular-nums text-[#9a9cae]"
                      >
                        {row.excused}
                      </TableCell>
                      <TableCell
                        id={`music-school-reports-attendance-cell-rate-${_idx}`}
                        className="music-school-reports__attendance-cell-6 min-w-[140px]"
                      >
                        <PercentBar
                          id={`music-school-reports-attendance-bar-${row.teacher_id}`}
                          percent={pct}
                          label={`${pct}%`}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      <div
        id="music-school-reports-analytics-links"
        className="music-school-reports__analytics-links grid gap-3 sm:grid-cols-2"
      >
        <Link
          id="music-school-reports-performance-link"
          href="/performance"
          className="music-school-reports__performance-link flex items-center justify-between gap-3 rounded-xl border border-[#1e2028] bg-[#111217] p-4 transition hover:border-[#1b84ff]/50"
        >
          <div
            id="music-school-reports-performance-info"
            className="music-school-reports__performance-info flex items-center gap-3"
          >
            <span
              id="music-school-reports-performance-icon"
              className="music-school-reports__performance-icon inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1b84ff]/15 text-[#1b84ff]"
            >
              <i
                id="music-school-reports-performance-glyph"
                className="music-school-reports__performance-glyph ri-fund-line text-lg"
                aria-hidden="true"
              />
            </span>
            <div
              id="music-school-reports-performance-text"
              className="music-school-reports__performance-text"
            >
              <p
                id="music-school-reports-performance-title"
                className="music-school-reports__performance-title text-sm font-normal text-[#f5f5f5]"
              >
                ผลประกอบการ
              </p>
              <p
                id="music-school-reports-performance-desc"
                className="music-school-reports__performance-desc mt-0.5 text-xs text-[#6b6e7f] lg:text-sm"
              >
                รายได้เทียบต้นทุน กำไรสุทธิ สัดส่วนรายรับ และค่าตอบแทนครู
              </p>
            </div>
          </div>
          <i
            id="music-school-reports-performance-arrow"
            className="music-school-reports__performance-arrow ri-arrow-right-s-line text-lg text-[#6b6e7f]"
            aria-hidden="true"
          />
        </Link>
        {user?.role === "admin" && (
          <Link
            id="music-school-reports-staff-link"
            href="/payroll/staff-analytics"
            className="music-school-reports__staff-link flex items-center justify-between gap-3 rounded-xl border border-[#1e2028] bg-[#111217] p-4 transition hover:border-[#1b84ff]/50"
          >
            <div
              id="music-school-reports-staff-info"
              className="music-school-reports__staff-info flex items-center gap-3"
            >
              <span
                id="music-school-reports-staff-icon"
                className="music-school-reports__staff-icon inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#17c653]/15 text-[#17c653]"
              >
                <i
                  id="music-school-reports-staff-glyph"
                  className="music-school-reports__staff-glyph ri-user-chart-line text-lg"
                  aria-hidden="true"
                />
              </span>
              <div
                id="music-school-reports-staff-text"
                className="music-school-reports__staff-text"
              >
                <p
                  id="music-school-reports-staff-title"
                  className="music-school-reports__staff-title text-sm font-normal text-[#f5f5f5]"
                >
                  วิเคราะห์พนักงาน
                </p>
                <p
                  id="music-school-reports-staff-desc"
                  className="music-school-reports__staff-desc mt-0.5 text-xs text-[#6b6e7f] lg:text-sm"
                >
                  อายุเฉลี่ย การกระจายช่วงอายุ ประเภทจ้าง และตำแหน่งเทียบเงินเดือน
                </p>
              </div>
            </div>
            <i
              id="music-school-reports-staff-arrow"
              className="music-school-reports__staff-arrow ri-arrow-right-s-line text-lg text-[#6b6e7f]"
              aria-hidden="true"
            />
          </Link>
        )}
      </div>
    </div>
  );
}
