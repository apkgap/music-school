"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import PageSkeleton from "@/components/PageSkeleton";
import { Badge } from "@/components/ui/badge";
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
import { fetchStudentAnalytics } from "@/lib/api";
import type { StudentAnalytics } from "@/lib/api";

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

const TIER_ORDER = ["D", "C", "B", "A", "S", "SS", "SSS"];

const GENDER_FILLS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
];

const AXIS_TICK = { fill: "#6b6e7f", fontSize: 12 };

const CHART_TABS = [
  { key: "age", label: "ช่วงอายุ", icon: "ri-bar-chart-2-line" },
  { key: "gender", label: "เพศ", icon: "ri-pie-chart-2-line" },
  { key: "tier", label: "ระดับ", icon: "ri-medal-line" },
  { key: "trend", label: "แนวโน้ม", icon: "ri-line-chart" },
] as const;

function monthShortLabel(month: string): string {
  const parts = month.split("-");
  const year = Number(parts[0]);
  const monthIndex = Number(parts[1]) - 1;
  const shortName = THAI_SHORT_MONTHS[monthIndex];
  if (!Number.isFinite(year) || !shortName || !Number.isFinite(monthIndex)) {
    return month;
  }
  const buddhistYear = (year + 543) % 100;
  return `${shortName} ${String(buddhistYear).padStart(2, "0")}`;
}

function tierRank(key: string): number {
  const index = TIER_ORDER.indexOf(key.toUpperCase());
  return index === -1 ? TIER_ORDER.length : index;
}

export default function StudentAnalyticsPage() {
  const [data, setData] = useState<StudentAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chartTab, setChartTab] = useState<"age" | "gender" | "tier" | "trend">(
    "age"
  );
  const requestRef = useRef(0);

  const loadAnalytics = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchStudentAnalytics();
      if (request !== requestRef.current) return;
      setData(result);
    } catch (err) {
      if (request !== requestRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : "ไม่สามารถโหลดข้อมูลวิเคราะห์นักเรียนได้"
      );
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const genderTotal = (data?.genders ?? []).reduce(
    (sum, item) => sum + item.count,
    0
  );
  const bucketTotal = (data?.age_buckets ?? []).reduce(
    (sum, item) => sum + item.count,
    0
  );
  const newMonths = data?.new_by_month ?? [];
  const lastMonthNew =
    newMonths.length > 0 ? newMonths[newMonths.length - 1].count : 0;
  const ageAvgText = data
    ? data.age_avg.toLocaleString("th-TH", { maximumFractionDigits: 1 })
    : "0";

  const tierRows = [...(data?.tiers ?? [])].sort(
    (a, b) => tierRank(a.key) - tierRank(b.key) || a.label.localeCompare(b.label)
  );
  const monthRows = newMonths.map((point) => ({
    label: monthShortLabel(point.month),
    count: point.count,
  }));

  const ageConfig: ChartConfig = {
    count: {
      label: "นักเรียน",
      color: "var(--color-chart-1)",
      formatter: (value) => `${value} คน`,
    },
  };
  const genderConfig: ChartConfig = {
    count: {
      label: "นักเรียน",
      color: "var(--color-chart-1)",
      formatter: (value) => {
        const count = Number(value) || 0;
        const pct =
          genderTotal > 0 ? Math.round((count / genderTotal) * 100) : 0;
        return `${count} คน (${pct}%)`;
      },
    },
  };
  const tierConfig: ChartConfig = {
    count: {
      label: "นักเรียน",
      color: "var(--color-chart-2)",
      formatter: (value) => `${value} คน`,
    },
  };
  const trendConfig: ChartConfig = {
    count: {
      label: "นักเรียนเข้าใหม่",
      color: "var(--color-chart-1)",
      formatter: (value) => `${value} คน`,
    },
  };

  const kpiCards = [
    {
      key: "total",
      label: "นักเรียนทั้งหมด",
      value: `${data?.total ?? 0} คน`,
      sub: `กำลังเรียน ${data?.active ?? 0} • พัก ${data?.inactive ?? 0}`,
      icon: "ri-group-line",
    },
    {
      key: "age-avg",
      label: "อายุเฉลี่ย",
      value: `${ageAvgText} ปี`,
      sub: "คำนวณจากนักเรียนที่มีข้อมูลวันเกิด",
      icon: "ri-cake-2-line",
    },
    {
      key: "age-median",
      label: "อายุมัธยฐาน",
      value: `${data?.age_median ?? 0} ปี`,
      sub: "ค่ากลางของอายุนักเรียนทั้งหมด",
      icon: "ri-scales-3-line",
    },
    {
      key: "new-30d",
      label: "เข้าใหม่ 30 วัน",
      value: `${lastMonthNew} คน`,
      sub: "จำนวนนักเรียนเข้าใหม่จากเดือนล่าสุด",
      icon: "ri-user-add-line",
    },
  ];

  if (loading && data === null) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-student-analytics"
      className="music-school-student-analytics mx-auto max-w-7xl space-y-5"
    >
      <div
        id="music-school-student-analytics-header"
        className="music-school-student-analytics__header flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div
          id="music-school-student-analytics-header-info"
          className="music-school-student-analytics__header-info"
        >
          <h1
            id="music-school-student-analytics-title"
            className="music-school-student-analytics__title text-xl font-normal text-[#f5f5f5] lg:text-2xl"
          >
            วิเคราะห์นักเรียน
          </h1>
          <p
            id="music-school-student-analytics-subtitle"
            className="music-school-student-analytics__subtitle mt-1 text-xs text-[#9a9cae] lg:text-sm"
          >
            ภาพรวมอายุ เพศ ระดับ และแนวโน้มการเติบโตของนักเรียน
          </p>
        </div>
        <div
          id="music-school-student-analytics-actions"
          className="music-school-student-analytics__actions flex flex-wrap items-center gap-2.5"
        >
          <Badge
            id="music-school-student-analytics-total-badge"
            className="music-school-student-analytics__total-badge"
            variant="secondary"
          >
            ทั้งหมด {data?.total ?? 0} คน
          </Badge>
          <Button
            id="music-school-student-analytics-refresh-btn"
            className="music-school-student-analytics__refresh-btn h-9 gap-1.5 border-[#1e2028] text-[#9a9cae]"
            variant="outline"
            type="button"
            disabled={loading}
            onClick={() => {
              void loadAnalytics();
            }}
          >
            <i
              id="music-school-student-analytics-refresh-icon"
              className="music-school-student-analytics__refresh-icon ri-refresh-line"
              aria-hidden="true"
            />
            รีเฟรช
          </Button>
        </div>
      </div>

      {error ? (
        <p
          id="music-school-student-analytics-error"
          className="music-school-student-analytics__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs text-[#f8285a] lg:text-sm"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {data && data.total === 0 ? (
        <div
          id="music-school-student-analytics-empty"
          className="music-school-student-analytics__empty rounded-xl border border-[#1e2028] bg-[#111217] px-4 py-12 text-center"
        >
          <i
            id="music-school-student-analytics-empty-icon"
            className="music-school-student-analytics__empty-icon inline-block text-2xl text-[#6b6e7f] ri-inbox-line"
            aria-hidden="true"
          />
          <p
            id="music-school-student-analytics-empty-title"
            className="music-school-student-analytics__empty-title mt-3 text-sm text-[#f5f5f5]"
          >
            ยังไม่มีข้อมูลนักเรียน
          </p>
          <p
            id="music-school-student-analytics-empty-desc"
            className="music-school-student-analytics__empty-desc mt-1 text-xs text-[#6b6e7f] lg:text-sm"
          >
            เพิ่มนักเรียนคนแรกเพื่อดูภาพรวมอายุ เพศ ระดับ และแนวโน้มการเติบโต
          </p>
          <Link
            id="music-school-student-analytics-empty-link"
            className="music-school-student-analytics__empty-link mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1b84ff] px-4 text-xs font-normal text-white lg:text-sm"
            href="/students/new"
          >
            <i
              id="music-school-student-analytics-empty-link-icon"
              className="music-school-student-analytics__empty-link-icon ri-user-add-line"
              aria-hidden="true"
            />
            เพิ่มนักเรียน
          </Link>
        </div>
      ) : null}

      {data && data.total > 0 ? (
        <>
          <div
            id="music-school-student-analytics-kpi-grid"
            className="music-school-student-analytics__kpi-grid grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            {kpiCards.map((item) => (
              <Card
                key={item.key}
                id={`music-school-student-analytics-kpi-${item.key}`}
                className={`music-school-student-analytics__kpi-${item.key} flex items-center gap-3.5 bg-[#111217] p-4`}
              >
                <div
                  id={`music-school-student-analytics-kpi-icon-wrap-${item.key}`}
                  className={`music-school-student-analytics__kpi-icon-wrap-${item.key} flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1b84ff]/15 text-[#1b84ff]`}
                >
                  <i
                    id={`music-school-student-analytics-kpi-icon-${item.key}`}
                    className={`music-school-student-analytics__kpi-icon-${item.key} text-lg ${item.icon}`}
                    aria-hidden="true"
                  />
                </div>
                <div
                  id={`music-school-student-analytics-kpi-body-${item.key}`}
                  className={`music-school-student-analytics__kpi-body-${item.key} min-w-0`}
                >
                  <p
                    id={`music-school-student-analytics-kpi-label-${item.key}`}
                    className={`music-school-student-analytics__kpi-label-${item.key} text-xs text-[#9a9cae] lg:text-sm`}
                  >
                    {item.label}
                  </p>
                  <p
                    id={`music-school-student-analytics-kpi-value-${item.key}`}
                    className={`music-school-student-analytics__kpi-value-${item.key} truncate text-lg font-normal text-[#f5f5f5] lg:text-xl`}
                  >
                    {item.value}
                  </p>
                  <p
                    id={`music-school-student-analytics-kpi-sub-${item.key}`}
                    className={`music-school-student-analytics__kpi-sub-${item.key} truncate text-xs text-[#6b6e7f] lg:text-sm`}
                  >
                    {item.sub}
                  </p>
                </div>
              </Card>
            ))}
          </div>

          <div
            id="music-school-student-analytics-chart-tabs"
            className="music-school-student-analytics__chart-tabs inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#1e2028] bg-[#111217] p-1"
          >
            {CHART_TABS.map((tab) => {
              const active = chartTab === tab.key;
              return (
                <button
                  key={tab.key}
                  id={`music-school-student-analytics-chart-tab-${tab.key}`}
                  className={`music-school-student-analytics__chart-tab-${tab.key} inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-normal transition lg:text-sm ${
                    active
                      ? "bg-[#1b84ff] text-white"
                      : "text-[#9a9cae] hover:text-[#f5f5f5]"
                  }`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setChartTab(tab.key)}
                >
                  <i
                    id={`music-school-student-analytics-chart-tab-icon-${tab.key}`}
                    className={`music-school-student-analytics__chart-tab-icon-${tab.key} text-base ${tab.icon}`}
                    aria-hidden="true"
                  />
                  <span
                    id={`music-school-student-analytics-chart-tab-label-${tab.key}`}
                    className={`music-school-student-analytics__chart-tab-label-${tab.key}`}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>

          {chartTab === "age" ? (
            <Card
              id="music-school-student-analytics-card-ages"
              className="music-school-student-analytics__card-ages bg-[#111217] p-4 lg:p-5"
            >
              <h2
                id="music-school-student-analytics-card-ages-title"
                className="music-school-student-analytics__card-ages-title text-sm font-normal text-[#f5f5f5]"
              >
                ช่วงอายุนักเรียน
              </h2>
              <p
                id="music-school-student-analytics-card-ages-desc"
                className="music-school-student-analytics__card-ages-desc mt-0.5 text-xs text-[#6b6e7f]"
              >
                จำนวนนักเรียนแยกตามกลุ่มอายุ
              </p>
              <ChartContainer
                id="music-school-student-analytics-ages-chart"
                className="music-school-student-analytics__ages-chart aspect-auto h-[340px] w-full"
                config={ageConfig}
              >
                <BarChart
                  id="music-school-student-analytics-ages-plot"
                  className="music-school-student-analytics__ages-plot"
                  data={data.age_buckets}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    id="music-school-student-analytics-ages-grid"
                    className="music-school-student-analytics__ages-grid"
                    vertical={false}
                    stroke="#1e2028"
                  />
                  <XAxis
                    id="music-school-student-analytics-ages-x"
                    className="music-school-student-analytics__ages-x"
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                  />
                  <YAxis
                    id="music-school-student-analytics-ages-y"
                    className="music-school-student-analytics__ages-y"
                    allowDecimals={false}
                    width={34}
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                  />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                  <Bar
                    id="music-school-student-analytics-ages-bar"
                    className="music-school-student-analytics__ages-bar"
                    dataKey="count"
                    fill="var(--color-chart-1)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ChartContainer>
              <p
                id="music-school-student-analytics-card-ages-note"
                className="music-school-student-analytics__card-ages-note mt-2 text-xs text-[#6b6e7f]"
              >
                {`นับเฉพาะที่มีข้อมูลวันเกิด (${bucketTotal}/${data.total})`}
              </p>
            </Card>
          ) : null}

          {chartTab === "gender" ? (
            <Card
              id="music-school-student-analytics-card-genders"
              className="music-school-student-analytics__card-genders bg-[#111217] p-4 lg:p-5"
            >
              <h2
                id="music-school-student-analytics-card-genders-title"
                className="music-school-student-analytics__card-genders-title text-sm font-normal text-[#f5f5f5]"
              >
                สัดส่วนเพศ
              </h2>
              <p
                id="music-school-student-analytics-card-genders-desc"
                className="music-school-student-analytics__card-genders-desc mt-0.5 text-xs text-[#6b6e7f]"
              >
                สัดส่วนนักเรียนแต่ละเพศคิดเป็นเปอร์เซ็นต์ทั้งหมด
              </p>
              <ChartContainer
                id="music-school-student-analytics-genders-chart"
                className="music-school-student-analytics__genders-chart aspect-auto h-[340px] w-full"
                config={genderConfig}
              >
                <PieChart
                  id="music-school-student-analytics-genders-plot"
                  className="music-school-student-analytics__genders-plot"
                  margin={{ top: 8, right: 8, left: 8, bottom: 0 }}
                >
                  <ChartTooltip
                    cursor={false}
                    content={
                      <ChartTooltipContent
                        labelFormatter={(_label, payload) =>
                          payload[0]?.name ?? _label
                        }
                      />
                    }
                  />
                  <Pie
                    id="music-school-student-analytics-genders-pie"
                    className="music-school-student-analytics__genders-pie"
                    data={data.genders}
                    dataKey="count"
                    nameKey="label"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={2}
                    cornerRadius={3}
                    stroke="none"
                  >
                    {data.genders.map((item, _idx) => (
                      <Cell
                        key={item.key}
                        id={`music-school-student-analytics-genders-cell-${item.key}`}
                        className={`music-school-student-analytics__genders-cell-${item.key}`}
                        fill={GENDER_FILLS[_idx % GENDER_FILLS.length]}
                      />
                    ))}
                  </Pie>
                  <ChartLegend
                    content={<ChartLegendContent nameKey="value" />}
                  />
                </PieChart>
              </ChartContainer>
            </Card>
          ) : null}

          {chartTab === "tier" ? (
            <Card
              id="music-school-student-analytics-card-tiers"
              className="music-school-student-analytics__card-tiers bg-[#111217] p-4 lg:p-5"
            >
              <h2
                id="music-school-student-analytics-card-tiers-title"
                className="music-school-student-analytics__card-tiers-title text-sm font-normal text-[#f5f5f5]"
              >
                ระดับความสามารถ (Tier)
              </h2>
              <p
                id="music-school-student-analytics-card-tiers-desc"
                className="music-school-student-analytics__card-tiers-desc mt-0.5 text-xs text-[#6b6e7f]"
              >
                จำนวนนักเรียนแต่ละระดับ เรียงจาก D ถึง SSS
              </p>
              <ChartContainer
                id="music-school-student-analytics-tiers-chart"
                className="music-school-student-analytics__tiers-chart aspect-auto h-[340px] w-full"
                config={tierConfig}
              >
                <BarChart
                  id="music-school-student-analytics-tiers-plot"
                  className="music-school-student-analytics__tiers-plot"
                  data={tierRows}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
                >
                  <CartesianGrid
                    id="music-school-student-analytics-tiers-grid"
                    className="music-school-student-analytics__tiers-grid"
                    horizontal={false}
                    stroke="#1e2028"
                  />
                  <XAxis
                    id="music-school-student-analytics-tiers-x"
                    className="music-school-student-analytics__tiers-x"
                    type="number"
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                  />
                  <YAxis
                    id="music-school-student-analytics-tiers-y"
                    className="music-school-student-analytics__tiers-y"
                    type="category"
                    dataKey="label"
                    width={44}
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                  />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                  <Bar
                    id="music-school-student-analytics-tiers-bar"
                    className="music-school-student-analytics__tiers-bar"
                    dataKey="count"
                    fill="var(--color-chart-2)"
                    radius={[0, 6, 6, 0]}
                    maxBarSize={24}
                  />
                </BarChart>
              </ChartContainer>
            </Card>
          ) : null}

          {chartTab === "trend" ? (
            <Card
              id="music-school-student-analytics-card-trend"
              className="music-school-student-analytics__card-trend bg-[#111217] p-4 lg:p-5"
            >
              <h2
                id="music-school-student-analytics-card-trend-title"
                className="music-school-student-analytics__card-trend-title text-sm font-normal text-[#f5f5f5]"
              >
                นักเรียนเข้าใหม่รายเดือน
              </h2>
              <p
                id="music-school-student-analytics-card-trend-desc"
                className="music-school-student-analytics__card-trend-desc mt-0.5 text-xs text-[#6b6e7f]"
              >
                แนวโน้มจำนวนนักเรียนที่เข้าใหม่แต่ละเดือนในช่วง 12 เดือนล่าสุด
              </p>
              <ChartContainer
                id="music-school-student-analytics-trend-chart"
                className="music-school-student-analytics__trend-chart aspect-auto h-[340px] w-full"
                config={trendConfig}
              >
                <AreaChart
                  id="music-school-student-analytics-trend-plot"
                  className="music-school-student-analytics__trend-plot"
                  data={monthRows}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <defs
                    id="music-school-student-analytics-trend-defs"
                    className="music-school-student-analytics__trend-defs"
                  >
                    <linearGradient
                      id="music-school-analytics-newgrad"
                      className="music-school-student-analytics__trend-gradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        id="music-school-student-analytics-trend-stop-start"
                        className="music-school-student-analytics__trend-stop-start"
                        offset="5%"
                        stopColor="#1b84ff"
                        stopOpacity={0.35}
                      />
                      <stop
                        id="music-school-student-analytics-trend-stop-end"
                        className="music-school-student-analytics__trend-stop-end"
                        offset="95%"
                        stopColor="#1b84ff"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    id="music-school-student-analytics-trend-grid"
                    className="music-school-student-analytics__trend-grid"
                    vertical={false}
                    stroke="#1e2028"
                  />
                  <XAxis
                    id="music-school-student-analytics-trend-x"
                    className="music-school-student-analytics__trend-x"
                    dataKey="label"
                    interval={0}
                    minTickGap={4}
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                  />
                  <YAxis
                    id="music-school-student-analytics-trend-y"
                    className="music-school-student-analytics__trend-y"
                    allowDecimals={false}
                    width={34}
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                  />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                  <Area
                    id="music-school-student-analytics-trend-area"
                    className="music-school-student-analytics__trend-area"
                    type="monotone"
                    dataKey="count"
                    stroke="#1b84ff"
                    strokeWidth={2}
                    fill="url(#music-school-analytics-newgrad)"
                    dot={false}
                    activeDot={{ r: 3 }}
                  />
                </AreaChart>
              </ChartContainer>
            </Card>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
