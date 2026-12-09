"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
} from "recharts";
import PageSkeleton from "@/components/PageSkeleton";
import dynamic from "next/dynamic";
import EnrollmentHeatmap from "@/components/analytics/EnrollmentHeatmap";

const ScheduleHeatmap = dynamic(() => import("@/components/analytics/ScheduleHeatmap"), {
  ssr: false,
  loading: () => <ChartChunkSkeleton />,
});
const CourseBreakdown = dynamic(() => import("@/components/analytics/CourseBreakdown"), {
  ssr: false,
  loading: () => <ChartChunkSkeleton />,
});
const StudentInsights = dynamic(() => import("@/components/analytics/StudentInsights"), {
  ssr: false,
  loading: () => <ChartChunkSkeleton />,
});
const FinanceAnalyticsSection = dynamic(() => import("@/components/reports/FinanceAnalyticsSection"), {
  ssr: false,
  loading: () => <ChartChunkSkeleton />,
});
const StaffAnalyticsSection = dynamic(() => import("@/components/reports/StaffAnalyticsSection"), {
  ssr: false,
  loading: () => <ChartChunkSkeleton />,
});

function ChartChunkSkeleton() {
  return (
    <div
      id="music-school-dash-chunk-skeleton"
      className="music-school-dash__chunk-skeleton h-40 animate-pulse rounded-xl bg-[#15171e]"
    />
  );
}
import { Card } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useSchoolData } from "@/hooks/useSchoolData";
import {
  fetchEnrollmentHeatmap,
  fetchFinanceAnalytics,
  type EnrollmentHeatmap as EnrollmentHeatmapData,
  type FinanceAnalytics,
  type FinanceMonthPoint,
} from "@/lib/api";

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

const THAI_INSTRUMENT_LABELS: Record<string, string> = {
  Piano: "เปียโน",
  Guitar: "กีตาร์",
  Vocal: "ร้องเพลง",
  Drum: "กลอง",
  Violin: "ไวโอลิน",
};

const YEAR_OPTIONS = [2024, 2025, 2026];

const AXIS_TICK = { fill: "#6b6e7f", fontSize: 11 };

type TabKey =
  | "overview"
  | "calendar"
  | "schedule"
  | "students"
  | "finance"
  | "staff";

const DASHBOARD_TABS: {
  key: TabKey;
  label: string;
  icon: string;
  adminOnly?: boolean;
}[] = [
  { key: "overview", label: "ภาพรวม", icon: "ri-dashboard-line" },
  { key: "calendar", label: "ปฏิทินสมัครเรียน", icon: "ri-calendar-line" },
  { key: "schedule", label: "ตารางเรียน", icon: "ri-grid-line" },
  { key: "students", label: "นักเรียน", icon: "ri-group-line" },
  { key: "finance", label: "ผลประกอบการ", icon: "ri-fund-line" },
  {
    key: "staff",
    label: "พนักงาน",
    icon: "ri-user-chart-line",
    adminOnly: true,
  },
];

function isTabKey(value: string | null | undefined): value is TabKey {
  return value !== undefined && DASHBOARD_TABS.some((tab) => tab.key === value);
}

const baht = (value: number): string => `฿${value.toLocaleString("th-TH")}`;

const formatNumber = (value: number): string =>
  Number.isInteger(value) ? value.toLocaleString("th-TH") : value.toFixed(1);

function instrumentLabel(name: string): string {
  return THAI_INSTRUMENT_LABELS[name] ?? name;
}

function thDateLabel(date: string): string {
  const [dateYear, dateMonth, dateDay] = date.split("-");
  const shortName = THAI_SHORT_MONTHS[Number(dateMonth) - 1] ?? dateMonth;
  return `${Number(dateDay)} ${shortName} ${Number(dateYear) + 543}`;
}

interface MomInfo {
  text: string;
  tone: "positive" | "negative" | "default";
}

function momInfo(
  current: number | null | undefined,
  previous: number | null | undefined
): MomInfo {
  if (current === null || current === undefined) {
    return { text: "ยังไม่มีข้อมูลในช่วงนี้", tone: "default" };
  }
  if (previous === null || previous === undefined || previous === 0) {
    return { text: "เทียบเดือนก่อนไม่ได้", tone: "default" };
  }
  const pct = ((current - previous) / previous) * 100;
  if (pct === 0) {
    return { text: "เท่าเดิมเทียบเดือนก่อน", tone: "default" };
  }
  return {
    text: `${pct > 0 ? "+" : ""}${pct.toFixed(1)}% เทียบเดือนก่อน`,
    tone: pct > 0 ? "positive" : "negative",
  };
}

interface KpiSpec {
  key: "students" | "revenue" | "renewal" | "recent";
  label: string;
  value: string;
  icon: string;
  note: string;
  tone: "positive" | "negative" | "default";
}

const financeComboConfig: ChartConfig = {
  revenue: {
    label: "รายรับรวม",
    color: "var(--color-chart-1)",
    formatter: (value) => baht(Number(value)),
  },
  teacher_net: {
    label: "ค่าตอบแทนครูสุทธิ",
    color: "var(--color-chart-4)",
    formatter: (value) => baht(Number(value)),
  },
  staff_cost: {
    label: "เงินเดือนพนักงาน",
    color: "var(--color-chart-5)",
    formatter: (value) => baht(Number(value)),
  },
  net_profit: {
    label: "กำไรสุทธิ",
    color: "var(--color-chart-2)",
    formatter: (value) => baht(Number(value)),
  },
};

const financeComboTick = (value: number | string): string => {
  const num = Number(value);
  if (num >= 1000) return `${Math.round(num / 1000)}k฿`;
  return String(num);
};

function DashboardBody() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: userLoading } = useCurrentUser();
  const isAdmin = user?.role === "admin";

  const { data: schoolData } = useSchoolData();

  const [tab, setTab] = useState<TabKey>(() => {
    const requested = isTabKey(searchParams?.get("tab"))
      ? (searchParams.get("tab") as TabKey)
      : "overview";
    return requested;
  });

  useEffect(() => {
    if (tab === "staff" && !userLoading && !isAdmin) {
      setTab("overview");
    }
  }, [isAdmin, tab, userLoading]);

  const selectTab = useCallback(
    (key: TabKey) => {
      setTab(key);
      router.replace(`/analytics?tab=${key}`);
    },
    [router]
  );

  const visibleTabs = useMemo(
    () => DASHBOARD_TABS.filter((item) => !item.adminOnly || isAdmin),
    [isAdmin]
  );

  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState<"all" | number>("all");
  const [instrument, setInstrument] = useState<string>("all");

  const [finance, setFinance] = useState<FinanceAnalytics | null>(null);
  const [heatmap, setHeatmap] = useState<EnrollmentHeatmapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const loadAnalytics = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const [financeData, heatmapData] = await Promise.all([
        fetchFinanceAnalytics({ year }),
        fetchEnrollmentHeatmap({ year }),
      ]);
      if (request !== requestRef.current) return;
      setFinance(financeData);
      setHeatmap(heatmapData);
    } catch (err) {
      if (request !== requestRef.current) return;
      setError(
        err instanceof Error ? err.message : "ไม่สามารถโหลดข้อมูลแดชบอร์ดได้"
      );
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const activeStudents = useMemo(
    () =>
      schoolData.users.filter(
        (item) => item.role === "student" && item.is_active
      ).length,
    [schoolData.users]
  );

  const instrumentOptions = useMemo(() => {
    const names = new Set<string>();
    for (const course of schoolData.courses) {
      if (course.instrument) names.add(course.instrument);
    }
    return Array.from(names)
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ value: name, label: instrumentLabel(name) }));
  }, [schoolData.courses]);

  const financeMonths = useMemo(
    () =>
      [...(finance?.monthly ?? [])].sort((a, b) => a.month.localeCompare(b.month)),
    [finance]
  );

  const financeComboRows = useMemo(
    () =>
      financeMonths.map((item) => {
        const [monthYear, monthNumber] = item.month.split("-");
        const shortName =
          THAI_SHORT_MONTHS[Number(monthNumber) - 1] ?? monthNumber;
        const label = `${shortName} ${String((Number(monthYear) + 543) % 100).padStart(2, "0")}`;
        return {
          monthKey: item.month,
          label,
          revenue: item.revenue,
          teacher_net: item.teacher_net,
          staff_cost: item.staff_cost,
          net_profit: item.net_profit,
          margin:
            item.revenue > 0
              ? Math.round((item.net_profit / item.revenue) * 1000) / 10
              : null,
        };
      }),
    [financeMonths]
  );

  const financeComboMargin = useMemo(() => {
    const gross = financeComboRows.reduce((sum, row) => sum + row.revenue, 0);
    const net = financeComboRows.reduce((sum, row) => sum + row.net_profit, 0);
    return gross > 0 ? Math.round((net / gross) * 1000) / 10 : null;
  }, [financeComboRows]);

  const financeComboEmpty =
    financeComboRows.length === 0 ||
    financeComboRows.every(
      (row) =>
        row.revenue === 0 &&
        row.teacher_net === 0 &&
        row.staff_cost === 0 &&
        row.net_profit === 0
    );

  const selectedMonth = useMemo<FinanceMonthPoint | null>(() => {
    if (month === "all") return null;
    const key = `${year}-${String(month).padStart(2, "0")}`;
    return financeMonths.find((item) => item.month === key) ?? null;
  }, [financeMonths, month, year]);

  const basisMonth = useMemo<FinanceMonthPoint | null>(() => {
    if (month !== "all") return selectedMonth;
    return financeMonths.length > 0
      ? financeMonths[financeMonths.length - 1]
      : null;
  }, [financeMonths, month, selectedMonth]);

  const previousMonth = useMemo<FinanceMonthPoint | null>(() => {
    if (month === "all") {
      return financeMonths.length >= 2
        ? financeMonths[financeMonths.length - 2]
        : null;
    }
    if (month <= 1) return null;
    const key = `${year}-${String(month - 1).padStart(2, "0")}`;
    return financeMonths.find((item) => item.month === key) ?? null;
  }, [financeMonths, month, year]);

  const momStudents = momInfo(
    basisMonth?.new_students,
    previousMonth?.new_students
  );
  const momRevenue = momInfo(basisMonth?.revenue, previousMonth?.revenue);

  const recentStats = useMemo(() => {
    const days = [...(heatmap?.days ?? [])].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    const last7 = days.slice(-7);
    return {
      total: last7.reduce((sum, day) => sum + day.enrollments, 0),
      lastDate: last7.length > 0 ? last7[last7.length - 1].date : null,
    };
  }, [heatmap]);

  const kpis = useMemo<KpiSpec[]>(() => {
    const revenueValue =
      month === "all"
        ? finance?.totals.revenue ?? 0
        : selectedMonth?.revenue ?? 0;
    const renewalValue =
      month === "all"
        ? finance?.totals.renewal_rate ?? 0
        : selectedMonth?.renewal_rate ?? 0;
    const renewalCount =
      month === "all"
        ? finance?.totals.renewals ?? 0
        : selectedMonth?.renewals ?? 0;
    return [
      {
        key: "students",
        label: "นักเรียนที่กำลังเรียนอยู่",
        value: `${activeStudents.toLocaleString("th-TH")} คน`,
        icon: "ri-graduation-cap-line",
        note: momStudents.text,
        tone: momStudents.tone,
      },
      {
        key: "revenue",
        label:
          month === "all"
            ? year === 0
              ? "รายรับรวมทุกปี"
              : "รายรับรวมทั้งปี"
            : "รายรับรวมเดือนนี้",
        value: baht(revenueValue),
        icon: "ri-money-dollar-circle-line",
        note: momRevenue.text,
        tone: momRevenue.tone,
      },
      {
        key: "renewal",
        label: "อัตราการต่อคอร์ส",
        value: `${formatNumber(renewalValue)}%`,
        icon: "ri-repeat-line",
        note: `ต่อคอร์ส ${renewalCount.toLocaleString("th-TH")} ครั้ง`,
        tone: "default",
      },
      {
        key: "recent",
        label: "สมัครใหม่ 7 วันล่าสุด",
        value: `${recentStats.total.toLocaleString("th-TH")} คน`,
        icon: "ri-user-add-line",
        note: recentStats.lastDate
          ? `ข้อมูลถึง ${thDateLabel(recentStats.lastDate)}`
          : "ยังไม่มีข้อมูลการสมัคร",
        tone: "default",
      },
    ];
  }, [
    activeStudents,
    finance,
    momRevenue,
    momStudents,
    month,
    recentStats,
    selectedMonth,
  ]);

  if (loading && finance === null && heatmap === null) {
    return <PageSkeleton variant="dashboard" />;
  }

  return (
    <div
      id="music-school-dash"
      className="music-school-dash mx-auto max-w-7xl space-y-5"
    >
      <div
        id="music-school-dash-header"
        className="music-school-dash__header flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div
          id="music-school-dash-heading"
          className="music-school-dash__heading"
        >
          <h1
            id="music-school-dash-title"
            className="music-school-dash__title text-xl font-normal text-[#f5f5f5] lg:text-2xl"
          >
            แดชบอร์ดวิเคราะห์
          </h1>
          <p
            id="music-school-dash-subtitle"
            className="music-school-dash__subtitle mt-1 text-xs text-[#9a9cae] lg:text-sm"
          >
            วิเคราะห์แนวโน้มการสมัครเรียน ตารางเรียน ความนิยมคอร์ส และผลประกอบการของโรงเรียนดนตรี
          </p>
        </div>
      </div>

      {error && (
        <p
          id="music-school-dash-error"
          role="alert"
          className="music-school-dash__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
        >
          {error}
        </p>
      )}

      <div
        id="music-school-dash-filters"
        className="music-school-dash__filters flex flex-wrap items-end gap-3 rounded-xl border border-[#1e2028] bg-[#111217] p-4"
      >
        <div
          id="music-school-dash-filter-year-wrap"
          className="music-school-dash__filter-year-wrap flex flex-col gap-1"
        >
          <label
            id="music-school-dash-filter-year-label"
            htmlFor="music-school-dash-filter-year"
            className="music-school-dash__filter-label text-xs text-[#9a9cae]"
          >
            ปี
          </label>
          <select
            id="music-school-dash-filter-year"
            value={String(year)}
            onChange={(event) => {
              const value = Number(event.target.value);
              setYear(value);
              if (value === 0) setMonth("all");
            }}
            aria-label="เลือกปี"
            className="music-school-dash__filter-select h-9 min-w-[110px] rounded-lg border border-[#1e2028] bg-[#16181f] px-3 text-xs lg:text-sm text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none"
          >
            <option
              id="music-school-dash-filter-year-option-all"
              className="music-school-dash__filter-option"
              value="0"
            >
              ทุกปี
            </option>
            {YEAR_OPTIONS.map((optionYear) => (
              <option
                key={optionYear}
                id={`music-school-dash-filter-year-option-${optionYear}`}
                className="music-school-dash__filter-option"
                value={String(optionYear)}
              >
                {optionYear}
              </option>
            ))}
          </select>
        </div>

        <div
          id="music-school-dash-filter-month-wrap"
          className="music-school-dash__filter-month-wrap flex flex-col gap-1"
          title={year === 0 ? "เลือกเดือนได้เมื่อระบุปี" : undefined}
        >
          <label
            id="music-school-dash-filter-month-label"
            htmlFor="music-school-dash-filter-month"
            className="music-school-dash__filter-label text-xs text-[#9a9cae]"
          >
            เดือน
          </label>
          <select
            id="music-school-dash-filter-month"
            value={month === "all" ? "all" : String(month)}
            onChange={(event) => {
              const value = event.target.value;
              setMonth(value === "all" ? "all" : Number(value));
            }}
            aria-label="เลือกเดือน"
            disabled={year === 0}
            className={`music-school-dash__filter-select h-9 min-w-[130px] rounded-lg border border-[#1e2028] bg-[#16181f] px-3 text-xs lg:text-sm text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none disabled:cursor-not-allowed disabled:opacity-45`}
          >
            <option
              id="music-school-dash-filter-month-option-all"
              className="music-school-dash__filter-option"
              value="all"
            >
              ทั้งหมด
            </option>
            {THAI_SHORT_MONTHS.map((label, index) => (
              <option
                key={label}
                id={`music-school-dash-filter-month-option-${index + 1}`}
                className="music-school-dash__filter-option"
                value={String(index + 1)}
              >
                {label}
              </option>
            ))}
          </select>
        </div>

        <div
          id="music-school-dash-filter-instrument-wrap"
          className="music-school-dash__filter-instrument-wrap flex flex-col gap-1"
        >
          <label
            id="music-school-dash-filter-instrument-label"
            htmlFor="music-school-dash-filter-instrument"
            className="music-school-dash__filter-label text-xs text-[#9a9cae]"
          >
            เครื่องดนตรี
          </label>
          <select
            id="music-school-dash-filter-instrument"
            value={instrument}
            onChange={(event) => setInstrument(event.target.value)}
            aria-label="เลือกเครื่องดนตรี"
            className="music-school-dash__filter-select h-9 min-w-[150px] rounded-lg border border-[#1e2028] bg-[#16181f] px-3 text-xs lg:text-sm text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none"
          >
            <option
              id="music-school-dash-filter-instrument-option-all"
              className="music-school-dash__filter-option"
              value="all"
            >
              ทั้งหมด
            </option>
            {instrumentOptions.map((option) => (
              <option
                key={option.value}
                id={`music-school-dash-filter-instrument-option-${option.value}`}
                className="music-school-dash__filter-option"
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        id="music-school-dash-tabs"
        role="tablist"
        aria-label="มุมมองแดชบอร์ด"
        className="music-school-dash__tabs flex flex-wrap gap-1 rounded-xl border border-[#1e2028] bg-[#111217] p-1"
      >
        {visibleTabs.map((item) => {
          const active = item.key === tab;
          return (
            <button
              key={item.key}
              id={`music-school-dash-tab-${item.key}`}
              className={`music-school-dash__tab inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-normal transition lg:text-sm ${
                active
                  ? "bg-[#1b84ff] text-white"
                  : "text-[#9a9cae] hover:text-[#f5f5f5]"
              }`}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectTab(item.key)}
            >
              <i
                id={`music-school-dash-tab-icon-${item.key}`}
                className={`music-school-dash__tab-icon ${item.icon}`}
                aria-hidden="true"
              />
              <span
                id={`music-school-dash-tab-label-${item.key}`}
                className="music-school-dash__tab-label"
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      {tab === "overview" ? (
        <>
          <div
            id="music-school-dash-kpis"
            className="music-school-dash__kpis grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            {kpis.map((card) => (
              <Card
                key={card.key}
                id={`music-school-dash-kpi-${card.key}`}
                className="music-school-dash__kpi flex items-center gap-3.5 bg-[#111217] p-4"
              >
                <div
                  id={`music-school-dash-kpi-icon-wrap-${card.key}`}
                  className="music-school-dash__kpi-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1b84ff]/15 text-[#1b84ff]"
                >
                  <i
                    id={`music-school-dash-kpi-icon-${card.key}`}
                    className={`music-school-dash__kpi-icon ${card.icon} text-lg`}
                    aria-hidden="true"
                  />
                </div>
                <div
                  id={`music-school-dash-kpi-body-${card.key}`}
                  className="music-school-dash__kpi-body min-w-0"
                >
                  <p
                    id={`music-school-dash-kpi-label-${card.key}`}
                    className="music-school-dash__kpi-label text-xs text-[#9a9cae] lg:text-sm"
                  >
                    {card.label}
                  </p>
                  <p
                    id={`music-school-dash-kpi-value-${card.key}`}
                    className="music-school-dash__kpi-value truncate text-lg font-normal text-[#f5f5f5] lg:text-xl"
                  >
                    {card.value}
                  </p>
                  <p
                    id={`music-school-dash-kpi-note-${card.key}`}
                    className={`music-school-dash__kpi-note text-xs lg:text-sm ${
                      card.tone === "positive"
                        ? "text-[#17c653]"
                        : card.tone === "negative"
                          ? "text-[#f8285a]"
                          : "text-[#6b6e7f]"
                    }`}
                  >
                    {card.note}
                  </p>
                </div>
              </Card>
            ))}
          </div>

          <Card
            id="music-school-dash-finance-card"
            className="music-school-dash__finance-card bg-[#111217] p-4 lg:p-5"
          >
            <div
              id="music-school-dash-finance-heading"
              className="music-school-dash__finance-heading"
            >
              <h2
                id="music-school-dash-finance-title"
                className="music-school-dash__finance-title text-base font-normal text-[#f5f5f5]"
              >
                ภาพรวมการเงิน
              </h2>
              <p
                id="music-school-dash-finance-desc"
                className="music-school-dash__finance-desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
              >
                รายรับรวมเทียบกำไรสุทธิหลังหักค่าตอบแทนครูและเงินเดือนพนักงาน รายเดือน
              </p>
            </div>
            {financeComboEmpty ? (
              <p
                id="music-school-dash-finance-empty"
                className="music-school-dash__finance-empty mt-6 rounded-lg bg-[#16181f] px-4 py-8 text-center text-xs text-[#6b6e7f] lg:text-sm"
              >
                ยังไม่มีข้อมูลรายรับและกำไรสุทธิในช่วงนี้
              </p>
            ) : (
              <ChartContainer
                id="music-school-dash-finance-chart"
                config={financeComboConfig}
                className="music-school-dash__finance-chart mt-4 aspect-auto h-[320px] w-full"
              >
                <ComposedChart
                  id="music-school-dash-finance-plot"
                  className="music-school-dash__finance-plot"
                  data={financeComboRows}
                  margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                >
                  <CartesianGrid
                    id="music-school-dash-finance-grid"
                    className="music-school-dash__finance-grid"
                    vertical={false}
                  />
                  <XAxis
                    id="music-school-dash-finance-x"
                    className="music-school-dash__finance-x"
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                  />
                  <YAxis
                    id="music-school-dash-finance-y"
                    className="music-school-dash__finance-y"
                    width={56}
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                    tickFormatter={financeComboTick}
                  />
                  <ChartTooltip
                    cursor={false}
                    content={
                      <ChartTooltipContent
                        labelFormatter={(label, payload) => {
                          const row = payload[0]?.payload;
                          const [tipYear, tipMonth] = String(
                            row?.monthKey ?? ""
                          ).split("-");
                          const fullName =
                            THAI_FULL_MONTHS[Number(tipMonth) - 1];
                          if (!fullName) return String(label ?? "");
                          return `${fullName} ${Number(tipYear) + 543}`;
                        }}
                      />
                    }
                  />
                  <Bar
                    id="music-school-dash-finance-bar"
                    className="music-school-dash__finance-bar"
                    dataKey="revenue"
                    fill="var(--color-chart-1)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    id="music-school-dash-finance-bar-teacher"
                    className="music-school-dash__finance-bar-teacher"
                    dataKey="teacher_net"
                    stackId="cost"
                    fill="var(--color-chart-4)"
                    maxBarSize={32}
                  />
                  <Bar
                    id="music-school-dash-finance-bar-staff"
                    className="music-school-dash__finance-bar-staff"
                    dataKey="staff_cost"
                    stackId="cost"
                    fill="var(--color-chart-5)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                  />
                  <Line
                    id="music-school-dash-finance-line-net"
                    className="music-school-dash__finance-line-net"
                    type="monotone"
                    dataKey="net_profit"
                    stroke="var(--color-chart-2)"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ChartContainer>
            )}
            {financeComboRows.length > 0 && financeComboMargin !== null ? (
              <p
                id="music-school-dash-finance-caption"
                className="music-school-dash__finance-caption mt-2 text-xs text-[#6b6e7f]"
              >
                {`อัตรากำไร${year === 0 ? "สะสมทุกปี" : "ทั้งปี"} ${formatNumber(financeComboMargin)}%`}
              </p>
            ) : null}
          </Card>
        </>
      ) : null}

      {tab === "calendar" ? (
        <EnrollmentHeatmap year={year} instrument={instrument} />
      ) : null}

      {tab === "schedule" ? <ScheduleHeatmap year={year} /> : null}

      {tab === "students" ? (
        <div
          id="music-school-dash-students-tab"
          className="music-school-dash__students-tab space-y-5"
        >
          <StudentInsights />
          <CourseBreakdown year={year} />
        </div>
      ) : null}

      {tab === "finance" ? <FinanceAnalyticsSection /> : null}

      {tab === "staff" && isAdmin ? <StaffAnalyticsSection /> : null}
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="dashboard" />}>
      <DashboardBody />
    </Suspense>
  );
}
