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

const LOADING_CHIP_KEYS = ["total", "age", "median", "recent"] as const;

interface KpiChip {
  key: "total" | "age" | "median" | "recent";
  label: string;
  value: string;
  icon: string;
}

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

export default function StudentInsights() {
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

  const kpiChips: KpiChip[] = [
    {
      key: "total",
      label: "ทั้งหมด",
      value: `${data?.total ?? 0} คน`,
      icon: "ri-group-line",
    },
    {
      key: "age",
      label: "อายุเฉลี่ย",
      value: `${ageAvgText} ปี`,
      icon: "ri-cake-2-line",
    },
    {
      key: "median",
      label: "มัธยฐาน",
      value: `${data?.age_median ?? 0} ปี`,
      icon: "ri-scales-3-line",
    },
    {
      key: "recent",
      label: "เข้าใหม่เดือนล่าสุด",
      value: `${lastMonthNew} คน`,
      icon: "ri-user-add-line",
    },
  ];

  const ageConfig: ChartConfig = {
    count: {
      label: "นักเรียน",
      color: "var(--color-chart-1)",
      formatter: (value, entry) => {
        const top = (
          entry as { payload?: { top_instrument?: string } } | undefined
        )?.payload?.top_instrument;
        return `${value} คน${top ? ` · นิยมสุด ${top}` : ""}`;
      },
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

  return (
    <div
      id="music-school-dash-students"
      className="music-school-dash-students space-y-4"
    >
      <Card
        id="music-school-dash-students-header-card"
        className="music-school-dash-students__header-card bg-[#111217] p-4 lg:p-5"
      >
        <div
          id="music-school-dash-students-header"
          className="music-school-dash-students__header flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
        >
          <div
            id="music-school-dash-students-heading"
            className="music-school-dash-students__heading"
          >
            <h2
              id="music-school-dash-students-title"
              className="music-school-dash-students__title text-base font-normal text-[#f5f5f5] lg:text-lg"
            >
              วิเคราะห์นักเรียน
            </h2>
            <p
              id="music-school-dash-students-desc"
              className="music-school-dash-students__desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
            >
              ภาพรวมอายุ เพศ ระดับ และแนวโน้มการเติบโตของนักเรียน
            </p>
          </div>
          <Button
            id="music-school-dash-students-refresh-btn"
            className="music-school-dash-students__refresh-btn h-9 shrink-0 gap-1.5 border-[#1e2028] text-[#9a9cae]"
            variant="outline"
            type="button"
            disabled={loading}
            onClick={() => {
              void loadAnalytics();
            }}
          >
            <i
              id="music-school-dash-students-refresh-icon"
              className="music-school-dash-students__refresh-icon ri-refresh-line"
              aria-hidden="true"
            />
            รีเฟรช
          </Button>
        </div>
      </Card>

      {error ? (
        <p
          id="music-school-dash-students-error"
          className="music-school-dash-students__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs text-[#f8285a] lg:text-sm"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {loading && data === null ? (
        <div
          id="music-school-dash-students-loading"
          className="music-school-dash-students__loading animate-pulse"
          aria-hidden="true"
        >
          <div
            id="music-school-dash-students-loading-chips"
            className="music-school-dash-students__loading-chips grid grid-cols-2 gap-2.5 lg:grid-cols-4"
          >
            {LOADING_CHIP_KEYS.map((item, _idx) => (
              <div
                key={item}
                id={`music-school-dash-students-loading-chip-${_idx}`}
                className="music-school-dash-students__loading-chip h-[58px] rounded-xl border border-[#1e2028] bg-[#111217]"
              />
            ))}
          </div>
          <div
            id="music-school-dash-students-loading-chart"
            className="music-school-dash-students__loading-chart mt-4 h-[340px] rounded-xl border border-[#1e2028] bg-[#111217]"
          />
        </div>
      ) : null}

      {data && data.total === 0 ? (
        <div
          id="music-school-dash-students-empty"
          className="music-school-dash-students__empty rounded-xl border border-[#1e2028] bg-[#111217] px-4 py-12 text-center"
        >
          <i
            id="music-school-dash-students-empty-icon"
            className="music-school-dash-students__empty-icon ri-inbox-line inline-block text-2xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p
            id="music-school-dash-students-empty-title"
            className="music-school-dash-students__empty-title mt-3 text-sm text-[#f5f5f5]"
          >
            ยังไม่มีข้อมูลนักเรียน
          </p>
          <p
            id="music-school-dash-students-empty-desc"
            className="music-school-dash-students__empty-desc mt-1 text-xs text-[#6b6e7f] lg:text-sm"
          >
            เพิ่มนักเรียนคนแรกเพื่อดูภาพรวมอายุ เพศ ระดับ และแนวโน้มการเติบโต
          </p>
          <Link
            id="music-school-dash-students-empty-link"
            className="music-school-dash-students__empty-link mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1b84ff] px-4 text-xs font-normal text-white lg:text-sm"
            href="/students/new"
          >
            <i
              id="music-school-dash-students-empty-link-icon"
              className="music-school-dash-students__empty-link-icon ri-user-add-line"
              aria-hidden="true"
            />
            เพิ่มนักเรียน
          </Link>
        </div>
      ) : null}

      {data && data.total > 0 ? (
        <>
          <div
            id="music-school-dash-students-kpis"
            className="music-school-dash-students__kpis grid grid-cols-2 gap-2.5 lg:grid-cols-4"
          >
            {kpiChips.map((chip) => (
              <div
                key={chip.key}
                id={`music-school-dash-students-kpi-${chip.key}`}
                className="music-school-dash-students__kpi flex items-center gap-2.5 rounded-xl border border-[#1e2028] bg-[#111217] px-3.5 py-2.5"
              >
                <div
                  id={`music-school-dash-students-kpi-icon-wrap-${chip.key}`}
                  className="music-school-dash-students__kpi-icon-wrap flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1b84ff]/15 text-[#1b84ff]"
                >
                  <i
                    id={`music-school-dash-students-kpi-icon-${chip.key}`}
                    className={`music-school-dash-students__kpi-icon text-base ${chip.icon}`}
                    aria-hidden="true"
                  />
                </div>
                <div
                  id={`music-school-dash-students-kpi-body-${chip.key}`}
                  className="music-school-dash-students__kpi-body min-w-0"
                >
                  <p
                    id={`music-school-dash-students-kpi-label-${chip.key}`}
                    className="music-school-dash-students__kpi-label truncate text-[11px] text-[#9a9cae] lg:text-xs"
                  >
                    {chip.label}
                  </p>
                  <p
                    id={`music-school-dash-students-kpi-value-${chip.key}`}
                    className="music-school-dash-students__kpi-value truncate text-sm font-normal text-[#f5f5f5] lg:text-base"
                  >
                    {chip.value}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div
            id="music-school-dash-students-chart-tabs"
            className="music-school-dash-students__chart-tabs inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#1e2028] bg-[#111217] p-1"
          >
            {CHART_TABS.map((tab) => {
              const active = chartTab === tab.key;
              return (
                <button
                  key={tab.key}
                  id={`music-school-dash-students-chart-tab-${tab.key}`}
                  className={`music-school-dash-students__chart-tab inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-normal transition lg:text-sm ${
                    active
                      ? "bg-[#1b84ff] text-white"
                      : "text-[#9a9cae] hover:text-[#f5f5f5]"
                  }`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setChartTab(tab.key)}
                >
                  <i
                    id={`music-school-dash-students-chart-tab-icon-${tab.key}`}
                    className={`music-school-dash-students__chart-tab-icon text-base ${tab.icon}`}
                    aria-hidden="true"
                  />
                  <span
                    id={`music-school-dash-students-chart-tab-label-${tab.key}`}
                    className="music-school-dash-students__chart-tab-label"
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>

          {chartTab === "age" ? (
            <Card
              id="music-school-dash-students-ages-card"
              className="music-school-dash-students__ages-card bg-[#111217] p-4 lg:p-5"
            >
              <h2
                id="music-school-dash-students-ages-title"
                className="music-school-dash-students__ages-title text-sm font-normal text-[#f5f5f5]"
              >
                ช่วงอายุนักเรียน
              </h2>
              <p
                id="music-school-dash-students-ages-desc"
                className="music-school-dash-students__ages-desc mt-0.5 text-xs text-[#6b6e7f]"
              >
                จำนวนนักเรียนแยกตามกลุ่มอายุ 4-6 / 7-12 / 13-18 / 19-25 / 26+ ปี
              </p>
              <ChartContainer
                id="music-school-dash-students-ages-chart"
                className="music-school-dash-students__ages-chart aspect-auto h-[340px] w-full"
                config={ageConfig}
              >
                <BarChart
                  id="music-school-dash-students-ages-plot"
                  className="music-school-dash-students__ages-plot"
                  data={data.age_buckets}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    id="music-school-dash-students-ages-grid"
                    className="music-school-dash-students__ages-grid"
                    vertical={false}
                    stroke="#1e2028"
                  />
                  <XAxis
                    id="music-school-dash-students-ages-x"
                    className="music-school-dash-students__ages-x"
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                  />
                  <YAxis
                    id="music-school-dash-students-ages-y"
                    className="music-school-dash-students__ages-y"
                    allowDecimals={false}
                    width={34}
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                  />
                  <ChartTooltip
                    cursor={false}
                    content={
                      <ChartTooltipContent
                        labelFormatter={(_label, payload) => {
                          const bucket = payload[0]?.payload as
                            | { label?: string; sub?: string }
                            | undefined;
                          const label = String(bucket?.label ?? _label ?? "");
                          return bucket?.sub ? `${label} (${bucket.sub})` : label;
                        }}
                      />
                    }
                  />
                  <Bar
                    id="music-school-dash-students-ages-bar"
                    className="music-school-dash-students__ages-bar"
                    dataKey="count"
                    fill="var(--color-chart-1)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ChartContainer>
              <p
                id="music-school-dash-students-ages-note"
                className="music-school-dash-students__ages-note mt-2 text-xs text-[#6b6e7f]"
              >
                {`นับเฉพาะที่มีข้อมูลวันเกิด (${bucketTotal}/${data.total})`}
              </p>
            </Card>
          ) : null}

          {chartTab === "gender" ? (
            <Card
              id="music-school-dash-students-genders-card"
              className="music-school-dash-students__genders-card bg-[#111217] p-4 lg:p-5"
            >
              <h2
                id="music-school-dash-students-genders-title"
                className="music-school-dash-students__genders-title text-sm font-normal text-[#f5f5f5]"
              >
                สัดส่วนเพศ
              </h2>
              <p
                id="music-school-dash-students-genders-desc"
                className="music-school-dash-students__genders-desc mt-0.5 text-xs text-[#6b6e7f]"
              >
                สัดส่วนนักเรียนแต่ละเพศคิดเป็นเปอร์เซ็นต์ทั้งหมด
              </p>
              <ChartContainer
                id="music-school-dash-students-genders-chart"
                className="music-school-dash-students__genders-chart aspect-auto h-[340px] w-full"
                config={genderConfig}
              >
                <PieChart
                  id="music-school-dash-students-genders-plot"
                  className="music-school-dash-students__genders-plot"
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
                    id="music-school-dash-students-genders-pie"
                    className="music-school-dash-students__genders-pie"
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
                        id={`music-school-dash-students-genders-cell-${item.key}`}
                        className="music-school-dash-students__genders-cell"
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
              id="music-school-dash-students-tiers-card"
              className="music-school-dash-students__tiers-card bg-[#111217] p-4 lg:p-5"
            >
              <h2
                id="music-school-dash-students-tiers-title"
                className="music-school-dash-students__tiers-title text-sm font-normal text-[#f5f5f5]"
              >
                ระดับความสามารถ (Tier)
              </h2>
              <p
                id="music-school-dash-students-tiers-desc"
                className="music-school-dash-students__tiers-desc mt-0.5 text-xs text-[#6b6e7f]"
              >
                จำนวนนักเรียนแต่ละระดับ เรียงจาก D ถึง SSS
              </p>
              <ChartContainer
                id="music-school-dash-students-tiers-chart"
                className="music-school-dash-students__tiers-chart aspect-auto h-[340px] w-full"
                config={tierConfig}
              >
                <BarChart
                  id="music-school-dash-students-tiers-plot"
                  className="music-school-dash-students__tiers-plot"
                  data={tierRows}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
                >
                  <CartesianGrid
                    id="music-school-dash-students-tiers-grid"
                    className="music-school-dash-students__tiers-grid"
                    horizontal={false}
                    stroke="#1e2028"
                  />
                  <XAxis
                    id="music-school-dash-students-tiers-x"
                    className="music-school-dash-students__tiers-x"
                    type="number"
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                  />
                  <YAxis
                    id="music-school-dash-students-tiers-y"
                    className="music-school-dash-students__tiers-y"
                    type="category"
                    dataKey="label"
                    width={44}
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                  />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                  <Bar
                    id="music-school-dash-students-tiers-bar"
                    className="music-school-dash-students__tiers-bar"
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
              id="music-school-dash-students-trend-card"
              className="music-school-dash-students__trend-card bg-[#111217] p-4 lg:p-5"
            >
              <h2
                id="music-school-dash-students-trend-title"
                className="music-school-dash-students__trend-title text-sm font-normal text-[#f5f5f5]"
              >
                นักเรียนเข้าใหม่รายเดือน
              </h2>
              <p
                id="music-school-dash-students-trend-desc"
                className="music-school-dash-students__trend-desc mt-0.5 text-xs text-[#6b6e7f]"
              >
                แนวโน้มจำนวนนักเรียนที่เข้าใหม่แต่ละเดือนในช่วง 12 เดือนล่าสุด
              </p>
              <ChartContainer
                id="music-school-dash-students-trend-chart"
                className="music-school-dash-students__trend-chart aspect-auto h-[340px] w-full"
                config={trendConfig}
              >
                <AreaChart
                  id="music-school-dash-students-trend-plot"
                  className="music-school-dash-students__trend-plot"
                  data={monthRows}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <defs
                    id="music-school-dash-students-trend-defs"
                    className="music-school-dash-students__trend-defs"
                  >
                    <linearGradient
                      id="music-school-dash-students-trend-gradient"
                      className="music-school-dash-students__trend-gradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        id="music-school-dash-students-trend-stop-start"
                        className="music-school-dash-students__trend-stop-start"
                        offset="5%"
                        stopColor="#1b84ff"
                        stopOpacity={0.35}
                      />
                      <stop
                        id="music-school-dash-students-trend-stop-end"
                        className="music-school-dash-students__trend-stop-end"
                        offset="95%"
                        stopColor="#1b84ff"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    id="music-school-dash-students-trend-grid"
                    className="music-school-dash-students__trend-grid"
                    vertical={false}
                    stroke="#1e2028"
                  />
                  <XAxis
                    id="music-school-dash-students-trend-x"
                    className="music-school-dash-students__trend-x"
                    dataKey="label"
                    interval={0}
                    minTickGap={4}
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                  />
                  <YAxis
                    id="music-school-dash-students-trend-y"
                    className="music-school-dash-students__trend-y"
                    allowDecimals={false}
                    width={34}
                    tickLine={false}
                    axisLine={false}
                    tick={AXIS_TICK}
                  />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                  <Area
                    id="music-school-dash-students-trend-area"
                    className="music-school-dash-students__trend-area"
                    type="monotone"
                    dataKey="count"
                    stroke="#1b84ff"
                    strokeWidth={2}
                    fill="url(#music-school-dash-students-trend-gradient)"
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
