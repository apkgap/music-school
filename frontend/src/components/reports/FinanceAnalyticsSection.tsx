"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { format, subMonths } from "date-fns";
import PageSkeleton from "@/components/PageSkeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { fetchFinanceAnalytics, type FinanceAnalytics } from "@/lib/api";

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

const PIE_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
];

const PERIOD_OPTIONS: { months: 6 | 12; label: string }[] = [
  { months: 6, label: "6 เดือน" },
  { months: 12, label: "12 เดือน" },
];

const CHART_TABS: {
  key: "monthly" | "method" | "course" | "teacher";
  label: string;
  icon: string;
}[] = [
  {
    key: "monthly",
    label: "รายเดือน",
    icon: "ri-exchange-line",
  },
  {
    key: "method",
    label: "ช่องทางชำระเงิน",
    icon: "ri-pie-chart-2-line",
  },
  {
    key: "course",
    label: "ตามคอร์ส",
    icon: "ri-bar-chart-horizontal-line",
  },
  {
    key: "teacher",
    label: "ค่าตอบแทนครู",
    icon: "ri-user-star-line",
  },
];

const baht = (value: number | string): string =>
  `฿${Number(value).toLocaleString("th-TH")}`;

const compactBahtTick = (value: number | string): string => {
  const num = Number(value);
  if (Math.abs(num) < 1000) return String(num);
  return `${Math.round(num / 1000)}k฿`;
};

function thMonthLabel(month: string): string {
  const [yearText, monthText] = month.split("-");
  const monthIndex = Number(monthText) - 1;
  const buddhistYear = (Number(yearText) + 543) % 100;
  const shortName = THAI_SHORT_MONTHS[monthIndex] ?? monthText;
  return `${shortName} ${String(buddhistYear).padStart(2, "0")}`;
}

function monthRange(months: number): { from: string; to: string } {
  const now = new Date();
  return {
    from: format(subMonths(now, months - 1), "yyyy-MM"),
    to: format(now, "yyyy-MM"),
  };
}

const monthlyConfig: ChartConfig = {
  revenue: { label: "รายได้", color: "var(--color-chart-1)", formatter: baht },
  teacher_cost: {
    label: "ค่าตอบแทนครู",
    color: "var(--color-chart-4)",
    formatter: baht,
  },
  staff_cost: {
    label: "เงินเดือนพนักงาน",
    color: "var(--color-chart-5)",
    formatter: baht,
  },
  net: { label: "กำไรสุทธิ", color: "var(--color-chart-2)", formatter: baht },
};

const courseConfig: ChartConfig = {
  total: { label: "รายรับ", color: "var(--color-chart-1)", formatter: baht },
};

const teacherConfig: ChartConfig = {
  net: { label: "จ่ายสุทธิ", color: "var(--color-chart-2)", formatter: baht },
  tax: { label: "ภาษีนำส่ง", color: "var(--color-chart-3)", formatter: baht },
};

interface KpiCard {
  key: "revenue" | "teacher" | "staff" | "net";
  label: string;
  value: string;
  note: string | null;
  tone: "default" | "positive" | "negative";
  icon: string;
}

export default function FinanceAnalyticsSection() {
  const [months, setMonths] = useState<6 | 12>(6);
  const [chartTab, setChartTab] =
    useState<"monthly" | "method" | "course" | "teacher">("monthly");
  const [data, setData] = useState<FinanceAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setError(null);
    const { from, to } = monthRange(months);
    try {
      const result = await fetchFinanceAnalytics({ from, to });
      if (request !== requestRef.current) return;
      setData(result);
    } catch (err) {
      if (request !== requestRef.current) return;
      setError(
        err instanceof Error ? err.message : "ไม่สามารถโหลดข้อมูลผลประกอบการได้"
      );
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [months]);

  useEffect(() => {
    void load();
  }, [load]);

  const monthlyData = useMemo(
    () =>
      (data?.monthly ?? []).map((point) => ({
        ...point,
        label: thMonthLabel(point.month),
      })),
    [data]
  );

  const methodData = useMemo(() => data?.by_method ?? [], [data]);
  const courseData = useMemo(() => data?.by_course ?? [], [data]);
  const teacherData = useMemo(() => data?.teachers ?? [], [data]);

  const methodConfig = useMemo<ChartConfig>(() => {
    const config: ChartConfig = {};
    methodData.forEach((slice, index) => {
      config[slice.label] = {
        label: slice.label,
        color: PIE_COLORS[index % PIE_COLORS.length],
        formatter: baht,
      };
    });
    return config;
  }, [methodData]);

  const kpiCards = useMemo<KpiCard[]>(() => {
    if (!data) return [];
    return [
      {
        key: "revenue",
        label: "รายได้รวม",
        value: baht(data.revenue_total),
        note: null,
        tone: "default",
        icon: "ri-money-dollar-circle-line",
      },
      {
        key: "teacher",
        label: "ค่าตอบแทนครูสุทธิ",
        value: baht(data.teacher_cost_total),
        note: `รวมภาษีหัก ณ ที่จ่ายครู ${baht(data.withheld_tax_total)}`,
        tone: "default",
        icon: "ri-user-3-line",
      },
      {
        key: "staff",
        label: "เงินเดือนพนักงาน",
        value: baht(data.staff_cost_total),
        note: null,
        tone: "default",
        icon: "ri-team-line",
      },
      {
        key: "net",
        label: "กำไรสุทธิ",
        value: baht(data.net_total),
        note: null,
        tone: data.net_total >= 0 ? "positive" : "negative",
        icon: "ri-trend-up-line",
      },
    ];
  }, [data]);

  if (loading && data === null) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <section
      id="music-school-reports-finance"
      className="music-school-reports-finance space-y-5"
    >
      <div
        id="music-school-reports-finance-header"
        className="music-school-reports-finance__header flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
      >
        <div
          id="music-school-reports-finance-heading"
          className="music-school-reports-finance__heading"
        >
          <h2
            id="music-school-reports-finance-title"
            className="music-school-reports-finance__title text-base font-normal text-[#f5f5f5] lg:text-lg"
          >
            ผลประกอบการ
          </h2>
          <p
            id="music-school-reports-finance-desc"
            className="music-school-reports-finance__desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
          >
            รายได้เทียบรายจ่าย กำไรสุทธิ และสัดส่วนรายรับ
          </p>
        </div>
        <div
          id="music-school-reports-finance-period"
          className="music-school-reports-finance__period flex items-center gap-2"
        >
          {PERIOD_OPTIONS.map((opt) => {
            const active = months === opt.months;
            return (
              <Button
                key={opt.months}
                id={`music-school-reports-finance-period-${opt.months}`}
                className={`music-school-reports-finance__period-btn h-8 px-3 text-xs ${
                  active
                    ? "bg-[#1b84ff] text-white hover:bg-[#156fd6]"
                    : "border border-[#1e2028] bg-[#16181f] text-[#9a9cae] hover:bg-[#1b1d26]"
                }`}
                type="button"
                size="sm"
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                onClick={() => setMonths(opt.months)}
              >
                {opt.label}
              </Button>
            );
          })}
        </div>
      </div>

      {error && (
        <p
          id="music-school-reports-finance-error"
          role="alert"
          className="music-school-reports-finance__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
        >
          {error}
        </p>
      )}

      <div
        id="music-school-reports-finance-kpis"
        className="music-school-reports-finance__kpis grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {kpiCards.map((card) => (
          <Card
            key={card.key}
            id={`music-school-reports-finance-kpi-${card.key}`}
            className="music-school-reports-finance__kpi flex items-center gap-3.5 bg-[#111217] p-4"
          >
            <div
              id={`music-school-reports-finance-kpi-icon-wrap-${card.key}`}
              className="music-school-reports-finance__kpi-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1b84ff]/15 text-[#1b84ff]"
            >
              <i
                id={`music-school-reports-finance-kpi-icon-${card.key}`}
                className={`music-school-reports-finance__kpi-icon ${card.icon} text-lg`}
                aria-hidden="true"
              />
            </div>
            <div
              id={`music-school-reports-finance-kpi-body-${card.key}`}
              className="music-school-reports-finance__kpi-body min-w-0"
            >
              <p
                id={`music-school-reports-finance-kpi-label-${card.key}`}
                className="music-school-reports-finance__kpi-label text-xs text-[#9a9cae] lg:text-sm"
              >
                {card.label}
              </p>
              <p
                id={`music-school-reports-finance-kpi-value-${card.key}`}
                className={`music-school-reports-finance__kpi-value truncate text-lg font-normal lg:text-xl ${
                  card.tone === "positive"
                    ? "text-[#17c653]"
                    : card.tone === "negative"
                      ? "text-[#f8285a]"
                      : "text-[#f5f5f5]"
                }`}
              >
                {card.value}
              </p>
              {card.note && (
                <p
                  id={`music-school-reports-finance-kpi-note-${card.key}`}
                  className="music-school-reports-finance__kpi-note text-xs text-[#6b6e7f] lg:text-sm"
                >
                  {card.note}
                </p>
              )}
            </div>
          </Card>
        ))}
      </div>

      <div
        id="music-school-reports-finance-chart-tabs"
        className="music-school-reports-finance__chart-tabs flex flex-wrap gap-1 rounded-xl border border-[#1e2028] bg-[#111217] p-1"
      >
        {CHART_TABS.map((tab) => {
          const active = chartTab === tab.key;
          return (
            <button
              key={tab.key}
              id={`music-school-reports-finance-chart-tab-${tab.key}`}
              className={`music-school-reports-finance__chart-tab-btn inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-normal transition lg:text-sm ${
                active
                  ? "bg-[#1b84ff] text-white"
                  : "text-[#9a9cae] hover:text-[#f5f5f5]"
              }`}
              type="button"
              aria-pressed={active}
              onClick={() => setChartTab(tab.key)}
            >
              <i
                id={`music-school-reports-finance-chart-tab-icon-${tab.key}`}
                className={`music-school-reports-finance__chart-tab-icon ${tab.icon}`}
                aria-hidden="true"
              />
              <span
                id={`music-school-reports-finance-chart-tab-label-${tab.key}`}
                className="music-school-reports-finance__chart-tab-label"
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {chartTab === "monthly" ? (
        <Card
          id="music-school-reports-finance-monthly-card"
          className="music-school-reports-finance__monthly-card p-5"
        >
          <div
            id="music-school-reports-finance-monthly-heading"
            className="music-school-reports-finance__monthly-heading"
          >
            <h3
              id="music-school-reports-finance-monthly-title"
              className="music-school-reports-finance__monthly-title text-base font-normal text-[#f5f5f5]"
            >
              รายได้ vs รายจ่าย vs กำไร (รายเดือน)
            </h3>
            <p
              id="music-school-reports-finance-monthly-desc"
              className="music-school-reports-finance__monthly-desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
            >
              แท่งรายได้เทียบค่าใช้จ่ายที่วางซ้อนกัน (ค่าตอบแทนครู + เงินเดือนพนักงาน) พร้อมเส้นกำไรสุทธิรายเดือน
            </p>
          </div>
          {monthlyData.length === 0 ? (
            <p
              id="music-school-reports-finance-monthly-empty"
              className="music-school-reports-finance__monthly-empty mt-6 rounded-lg bg-[#16181f] px-4 py-8 text-center text-xs text-[#6b6e7f] lg:text-sm"
            >
              ยังไม่มีข้อมูลผลประกอบการในช่วงเวลานี้
            </p>
          ) : (
            <ChartContainer
              id="music-school-reports-finance-monthly-chart"
              config={monthlyConfig}
              className="music-school-reports-finance__monthly-chart mt-4 aspect-auto h-[340px] w-full"
            >
              <ComposedChart
                id="music-school-reports-finance-monthly-composed"
                className="music-school-reports-finance__monthly-composed"
                data={monthlyData}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  id="music-school-reports-finance-monthly-grid"
                  className="music-school-reports-finance__monthly-grid"
                  vertical={false}
                />
                <XAxis
                  id="music-school-reports-finance-monthly-x"
                  className="music-school-reports-finance__monthly-x"
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#6b6e7f", fontSize: 11 }}
                />
                <YAxis
                  id="music-school-reports-finance-monthly-y"
                  className="music-school-reports-finance__monthly-y"
                  width={56}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#6b6e7f", fontSize: 11 }}
                  tickFormatter={compactBahtTick}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar
                  id="music-school-reports-finance-monthly-revenue"
                  className="music-school-reports-finance__monthly-revenue"
                  dataKey="revenue"
                  fill="var(--color-chart-1)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  id="music-school-reports-finance-monthly-teacher-cost"
                  className="music-school-reports-finance__monthly-teacher-cost"
                  dataKey="teacher_cost"
                  stackId="cost"
                  fill="var(--color-chart-4)"
                  maxBarSize={28}
                />
                <Bar
                  id="music-school-reports-finance-monthly-staff-cost"
                  className="music-school-reports-finance__monthly-staff-cost"
                  dataKey="staff_cost"
                  stackId="cost"
                  fill="var(--color-chart-5)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Line
                  id="music-school-reports-finance-monthly-net"
                  className="music-school-reports-finance__monthly-net"
                  type="monotone"
                  dataKey="net"
                  stroke="var(--color-chart-2)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ChartContainer>
          )}
        </Card>
      ) : chartTab === "method" ? (
        <Card
          id="music-school-reports-finance-method-card"
          className="music-school-reports-finance__method-card p-5"
        >
          <div
            id="music-school-reports-finance-method-heading"
            className="music-school-reports-finance__method-heading"
          >
            <h3
              id="music-school-reports-finance-method-title"
              className="music-school-reports-finance__method-title text-base font-normal text-[#f5f5f5]"
            >
              รายรับตามช่องทาง
            </h3>
            <p
              id="music-school-reports-finance-method-desc"
              className="music-school-reports-finance__method-desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
            >
              สัดส่วนรายรับตามช่องทางชำระเงิน คิดเป็นเปอร์เซ็นต์ของยอดรวม
            </p>
          </div>
          {methodData.length === 0 ? (
            <p
              id="music-school-reports-finance-method-empty"
              className="music-school-reports-finance__method-empty mt-6 rounded-lg bg-[#16181f] px-4 py-8 text-center text-xs text-[#6b6e7f] lg:text-sm"
            >
              ยังไม่มีข้อมูลช่องทางชำระเงินในช่วงเวลานี้
            </p>
          ) : (
            <ChartContainer
              id="music-school-reports-finance-method-chart"
              config={methodConfig}
              className="music-school-reports-finance__method-chart mt-4 aspect-auto h-[340px] w-full"
            >
              <PieChart
                id="music-school-reports-finance-method-piechart"
                className="music-school-reports-finance__method-piechart"
                margin={{ top: 4, right: 4, bottom: 4, left: 4 }}
              >
                <ChartTooltip
                  content={<ChartTooltipContent nameKey="name" hideLabel />}
                />
                <ChartLegend content={<ChartLegendContent nameKey="name" />} />
                <Pie
                  id="music-school-reports-finance-method-pie"
                  className="music-school-reports-finance__method-pie"
                  data={methodData}
                  dataKey="total"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius="55%"
                  outerRadius="85%"
                  paddingAngle={2}
                  label={(entry: { percent?: number }) =>
                    `${Math.round((entry.percent ?? 0) * 100)}%`
                  }
                >
                  {methodData.map((slice, index) => (
                    <Cell
                      key={slice.method}
                      id={`music-school-reports-finance-method-slice-${slice.method}`}
                      className="music-school-reports-finance__method-slice"
                      fill={PIE_COLORS[index % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>
          )}
        </Card>
      ) : chartTab === "course" ? (
        <Card
          id="music-school-reports-finance-course-card"
          className="music-school-reports-finance__course-card p-5"
        >
          <div
            id="music-school-reports-finance-course-heading"
            className="music-school-reports-finance__course-heading"
          >
            <h3
              id="music-school-reports-finance-course-title"
              className="music-school-reports-finance__course-title text-base font-normal text-[#f5f5f5]"
            >
              รายรับตามคอร์ส
            </h3>
            <p
              id="music-school-reports-finance-course-desc"
              className="music-school-reports-finance__course-desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
            >
              ยอดรายรับสะสมแต่ละคอร์สในช่วงเวลาที่เลือก
            </p>
          </div>
          {courseData.length === 0 ? (
            <p
              id="music-school-reports-finance-course-empty"
              className="music-school-reports-finance__course-empty mt-6 rounded-lg bg-[#16181f] px-4 py-8 text-center text-xs text-[#6b6e7f] lg:text-sm"
            >
              ยังไม่มีข้อมูลรายรับตามคอร์สในช่วงเวลานี้
            </p>
          ) : (
            <ChartContainer
              id="music-school-reports-finance-course-chart"
              config={courseConfig}
              className="music-school-reports-finance__course-chart mt-4 aspect-auto h-[340px] w-full"
            >
              <BarChart
                id="music-school-reports-finance-course-barchart"
                className="music-school-reports-finance__course-barchart"
                data={courseData}
                layout="vertical"
                margin={{ top: 4, right: 12, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  id="music-school-reports-finance-course-grid"
                  className="music-school-reports-finance__course-grid"
                  horizontal={false}
                />
                <XAxis
                  id="music-school-reports-finance-course-x"
                  className="music-school-reports-finance__course-x"
                  type="number"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#6b6e7f", fontSize: 11 }}
                  tickFormatter={compactBahtTick}
                />
                <YAxis
                  id="music-school-reports-finance-course-y"
                  className="music-school-reports-finance__course-y"
                  type="category"
                  dataKey="course"
                  width={150}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#9a9cae", fontSize: 11 }}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar
                  id="music-school-reports-finance-course-bar"
                  className="music-school-reports-finance__course-bar"
                  dataKey="total"
                  fill="var(--color-chart-1)"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={18}
                />
              </BarChart>
            </ChartContainer>
          )}
        </Card>
      ) : (
        <Card
          id="music-school-reports-finance-teacher-card"
          className="music-school-reports-finance__teacher-card p-5"
        >
          <div
            id="music-school-reports-finance-teacher-heading"
            className="music-school-reports-finance__teacher-heading"
          >
            <h3
              id="music-school-reports-finance-teacher-title"
              className="music-school-reports-finance__teacher-title text-base font-normal text-[#f5f5f5]"
            >
              ค่าตอบแทนครู (ช่วงนี้)
            </h3>
            <p
              id="music-school-reports-finance-teacher-desc"
              className="music-school-reports-finance__teacher-desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
            >
              ยอดจ่ายสุทธิ + ภาษีนำส่ง ภ.ง.ด.3 รวมกันเป็นยอดก่อนหักภาษีของแต่ละครู
            </p>
          </div>
          {teacherData.length === 0 ? (
            <p
              id="music-school-reports-finance-teacher-empty"
              className="music-school-reports-finance__teacher-empty mt-6 rounded-lg bg-[#16181f] px-4 py-8 text-center text-xs text-[#6b6e7f] lg:text-sm"
            >
              ยังไม่มีข้อมูลค่าตอบแทนครูในช่วงเวลานี้
            </p>
          ) : (
            <ChartContainer
              id="music-school-reports-finance-teacher-chart"
              config={teacherConfig}
              className="music-school-reports-finance__teacher-chart mt-4 aspect-auto h-[340px] w-full"
            >
              <BarChart
                id="music-school-reports-finance-teacher-barchart"
                className="music-school-reports-finance__teacher-barchart"
                data={teacherData}
                layout="vertical"
                margin={{ top: 4, right: 12, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  id="music-school-reports-finance-teacher-grid"
                  className="music-school-reports-finance__teacher-grid"
                  horizontal={false}
                />
                <XAxis
                  id="music-school-reports-finance-teacher-x"
                  className="music-school-reports-finance__teacher-x"
                  type="number"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#6b6e7f", fontSize: 11 }}
                  tickFormatter={compactBahtTick}
                />
                <YAxis
                  id="music-school-reports-finance-teacher-y"
                  className="music-school-reports-finance__teacher-y"
                  type="category"
                  dataKey="teacher_name"
                  width={120}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#9a9cae", fontSize: 11 }}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelFormatter={(label, payload) => {
                        const row = payload[0]?.payload;
                        const gross = Number(row?.gross ?? 0);
                        return `${String(label)} · ยอดก่อนหักภาษี ${baht(gross)}`;
                      }}
                    />
                  }
                />
                <Bar
                  id="music-school-reports-finance-teacher-net"
                  className="music-school-reports-finance__teacher-net"
                  dataKey="net"
                  stackId="teacher"
                  fill="var(--color-chart-2)"
                  maxBarSize={20}
                />
                <Bar
                  id="music-school-reports-finance-teacher-tax"
                  className="music-school-reports-finance__teacher-tax"
                  dataKey="tax"
                  stackId="teacher"
                  fill="var(--color-chart-3)"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={20}
                />
              </BarChart>
            </ChartContainer>
          )}
        </Card>
      )}
    </section>
  );
}
