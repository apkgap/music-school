"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  BarChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  ApiRequestError,
  fetchStaffAnalytics,
  type StaffAnalytics,
} from "@/lib/api";

const PIE_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
];

const CHART_TABS = [
  { key: "age", icon: "ri-bar-chart-2-line", label: "ช่วงอายุ" },
  { key: "type", icon: "ri-pie-chart-2-line", label: "ประเภทจ้าง" },
  { key: "position", icon: "ri-building-line", label: "ตำแหน่ง" },
] as const;

const personLabel = (value: number | string): string =>
  `${Number(value).toLocaleString("th-TH")} คน`;

const salaryLabel = (value: number | string): string =>
  `฿${Number(value).toLocaleString("th-TH")}`;

const kBahtTick = (value: number | string): string =>
  `${Math.round(Number(value) / 1000)}k฿`;

const ageConfig: ChartConfig = {
  count: {
    label: "จำนวนพนักงาน",
    color: "var(--color-chart-1)",
    formatter: personLabel,
  },
};

const positionConfig: ChartConfig = {
  count: {
    label: "จำนวนพนักงาน",
    color: "var(--color-chart-1)",
    formatter: personLabel,
  },
  avg: {
    label: "เงินเดือนเฉลี่ย",
    color: "var(--color-chart-6)",
    formatter: salaryLabel,
  },
};

interface StaffKpiCard {
  key: "age" | "total" | "active";
  label: string;
  value: string;
  note: string | null;
}

export default function StaffAnalyticsSection() {
  const [data, setData] = useState<StaffAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chartTab, setChartTab] = useState<"age" | "type" | "position">("age");

  useEffect(() => {
    let active = true;
    fetchStaffAnalytics()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiRequestError && err.status === 403) {
          setHidden(true);
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "ไม่สามารถโหลดข้อมูลพนักงานได้"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const ageData = useMemo(() => data?.age_buckets ?? [], [data]);
  const typeData = useMemo(() => data?.by_type ?? [], [data]);
  const positionData = useMemo(
    () =>
      (data?.by_position ?? []).map((row) => ({
        label: row.label,
        count: row.count,
        avg: row.avg ?? 0,
      })),
    [data]
  );

  const typeConfig = useMemo<ChartConfig>(() => {
    const config: ChartConfig = {};
    typeData.forEach((row, index) => {
      config[row.label] = {
        label: row.label,
        color: PIE_COLORS[index % PIE_COLORS.length],
        formatter: personLabel,
      };
    });
    return config;
  }, [typeData]);

  const kpiCards = useMemo<StaffKpiCard[]>(() => {
    if (!data) return [];
    return [
      {
        key: "age",
        label: "อายุเฉลี่ย",
        value: `${Math.round(data.age_avg)} ปี`,
        note: `${data.total} คน / ทำงานอยู่ ${data.active} คน`,
      },
      {
        key: "total",
        label: "พนักงานทั้งหมด",
        value: `${data.total} คน`,
        note: null,
      },
      {
        key: "active",
        label: "พนักงานที่ทำงานอยู่",
        value: `${data.active} คน`,
        note:
          data.total - data.active > 0
            ? `หยุดกิจกรรม ${data.total - data.active} คน`
            : null,
      },
    ];
  }, [data]);

  if (hidden) return null;

  if (loading && data === null) {
    return (
      <section
        id="music-school-reports-staff"
        className="music-school-reports-staff space-y-4"
      >
        <div
          id="music-school-reports-staff-loading"
          className="music-school-reports-staff__loading h-28 animate-pulse rounded-xl border border-[#1e2028] bg-[#111217]"
        />
      </section>
    );
  }

  return (
    <section
      id="music-school-reports-staff"
      className="music-school-reports-staff space-y-5"
    >
      <div
        id="music-school-reports-staff-header"
        className="music-school-reports-staff__header"
      >
        <h2
          id="music-school-reports-staff-title"
          className="music-school-reports-staff__title text-base font-normal text-[#f5f5f5] lg:text-lg"
        >
          ประชาศาสตร์พนักงาน
        </h2>
        <p
          id="music-school-reports-staff-desc"
          className="music-school-reports-staff__desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
        >
          โครงสร้างอายุ ประเภทการจ้าง และเงินเดือนเฉลี่ยของทีม
          {data ? ` (อายุเฉลี่ย ${Math.round(data.age_avg)} ปี, ${data.total} คน / ทำงานอยู่ ${data.active} คน)` : ""}
        </p>
      </div>

      {error && (
        <p
          id="music-school-reports-staff-error"
          role="alert"
          className="music-school-reports-staff__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
        >
          {error}
        </p>
      )}

      <div
        id="music-school-reports-staff-kpis"
        className="music-school-reports-staff__kpis grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        {kpiCards.map((card) => (
          <Card
            key={card.key}
            id={`music-school-reports-staff-kpi-${card.key}`}
            className="music-school-reports-staff__kpi bg-[#111217] p-4"
          >
            <p
              id={`music-school-reports-staff-kpi-label-${card.key}`}
              className="music-school-reports-staff__kpi-label text-xs text-[#9a9cae] lg:text-sm"
            >
              {card.label}
            </p>
            <p
              id={`music-school-reports-staff-kpi-value-${card.key}`}
              className="music-school-reports-staff__kpi-value mt-1 text-lg font-normal text-[#f5f5f5] lg:text-xl"
            >
              {card.value}
            </p>
            {card.note && (
              <p
                id={`music-school-reports-staff-kpi-note-${card.key}`}
                className="music-school-reports-staff__kpi-note mt-0.5 text-xs text-[#6b6e7f] lg:text-sm"
              >
                {card.note}
              </p>
            )}
          </Card>
        ))}
      </div>

      <div
        id="music-school-reports-staff-chart-tabs"
        className="music-school-reports-staff__chart-tabs inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#1e2028] bg-[#111217] p-1"
      >
        {CHART_TABS.map((tab) => {
          const active = chartTab === tab.key;
          return (
            <button
              key={tab.key}
              id={`music-school-reports-staff-chart-tab-${tab.key}`}
              className={`music-school-reports-staff__chart-tab inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-normal transition lg:text-sm ${
                active
                  ? "bg-[#1b84ff] text-white"
                  : "text-[#9a9cae] hover:text-[#f5f5f5]"
              }`}
              type="button"
              aria-pressed={active}
              onClick={() => setChartTab(tab.key)}
            >
              <i
                id={`music-school-reports-staff-chart-tab-icon-${tab.key}`}
                className={`music-school-reports-staff__chart-tab-icon ${tab.icon} shrink-0`}
                aria-hidden="true"
              />
              <span
                id={`music-school-reports-staff-chart-tab-label-${tab.key}`}
                className="music-school-reports-staff__chart-tab-label"
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {chartTab === "age" && (
        <Card
          id="music-school-reports-staff-age-card"
          className="music-school-reports-staff__age-card p-5"
        >
          <div
            id="music-school-reports-staff-age-heading"
            className="music-school-reports-staff__age-heading"
          >
            <h3
              id="music-school-reports-staff-age-title"
              className="music-school-reports-staff__age-title text-base font-normal text-[#f5f5f5]"
            >
              ช่วงอายุพนักงาน
            </h3>
            <p
              id="music-school-reports-staff-age-desc"
              className="music-school-reports-staff__age-desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
            >
              จำนวนพนักงานแบ่งตามกลุ่มอายุ
            </p>
          </div>
          {ageData.length === 0 ? (
            <p
              id="music-school-reports-staff-age-empty"
              className="music-school-reports-staff__age-empty mt-6 rounded-lg bg-[#16181f] px-4 py-8 text-center text-xs text-[#6b6e7f] lg:text-sm"
            >
              ยังไม่มีข้อมูลอายุพนักงาน
            </p>
          ) : (
            <ChartContainer
              id="music-school-reports-staff-age-chart"
              config={ageConfig}
              className="music-school-reports-staff__age-chart mt-4 aspect-auto h-[340px] w-full"
            >
              <BarChart
                id="music-school-reports-staff-age-barchart"
                className="music-school-reports-staff__age-barchart"
                data={ageData}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  id="music-school-reports-staff-age-grid"
                  className="music-school-reports-staff__age-grid"
                  vertical={false}
                />
                <XAxis
                  id="music-school-reports-staff-age-x"
                  className="music-school-reports-staff__age-x"
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#6b6e7f", fontSize: 11 }}
                />
                <YAxis
                  id="music-school-reports-staff-age-y"
                  className="music-school-reports-staff__age-y"
                  width={32}
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#6b6e7f", fontSize: 11 }}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar
                  id="music-school-reports-staff-age-bar"
                  className="music-school-reports-staff__age-bar"
                  dataKey="count"
                  fill="var(--color-chart-1)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                />
              </BarChart>
            </ChartContainer>
          )}
        </Card>
      )}

      {chartTab === "type" && (
        <Card
          id="music-school-reports-staff-type-card"
          className="music-school-reports-staff__type-card p-5"
        >
          <div
            id="music-school-reports-staff-type-heading"
            className="music-school-reports-staff__type-heading"
          >
            <h3
              id="music-school-reports-staff-type-title"
              className="music-school-reports-staff__type-title text-base font-normal text-[#f5f5f5]"
            >
              ประเภทการจ้าง
            </h3>
            <p
              id="music-school-reports-staff-type-desc"
              className="music-school-reports-staff__type-desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
            >
              สัดส่วนพนักงานตามรูปแบบการจ้างงาน
            </p>
          </div>
          {typeData.length === 0 ? (
            <p
              id="music-school-reports-staff-type-empty"
              className="music-school-reports-staff__type-empty mt-6 rounded-lg bg-[#16181f] px-4 py-8 text-center text-xs text-[#6b6e7f] lg:text-sm"
            >
              ยังไม่มีข้อมูลประเภทการจ้าง
            </p>
          ) : (
            <ChartContainer
              id="music-school-reports-staff-type-chart"
              config={typeConfig}
              className="music-school-reports-staff__type-chart mt-4 aspect-auto h-[340px] w-full"
            >
              <PieChart
                id="music-school-reports-staff-type-piechart"
                className="music-school-reports-staff__type-piechart"
                margin={{ top: 4, right: 4, bottom: 4, left: 4 }}
              >
                <ChartTooltip
                  content={<ChartTooltipContent nameKey="name" hideLabel />}
                />
                <ChartLegend content={<ChartLegendContent nameKey="name" />} />
                <Pie
                  id="music-school-reports-staff-type-pie"
                  className="music-school-reports-staff__type-pie"
                  data={typeData}
                  dataKey="count"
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
                  {typeData.map((row, index) => (
                    <Cell
                      key={row.key}
                      id={`music-school-reports-staff-type-slice-${row.key}`}
                      className="music-school-reports-staff__type-slice"
                      fill={PIE_COLORS[index % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>
          )}
        </Card>
      )}

      {chartTab === "position" && (
        <Card
          id="music-school-reports-staff-position-card"
          className="music-school-reports-staff__position-card p-5"
        >
          <div
            id="music-school-reports-staff-position-heading"
            className="music-school-reports-staff__position-heading"
          >
            <h3
              id="music-school-reports-staff-position-title"
              className="music-school-reports-staff__position-title text-base font-normal text-[#f5f5f5]"
            >
              ตำแหน่ง vs เงินเดือนเฉลี่ย
            </h3>
            <p
              id="music-school-reports-staff-position-desc"
              className="music-school-reports-staff__position-desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
            >
              เปรียบเทียบจำนวนพนักงานแต่ละตำแหน่งกับเงินเดือนเฉลี่ย (แกนขวาหน่วย k฿)
            </p>
          </div>
          {positionData.length === 0 ? (
            <p
              id="music-school-reports-staff-position-empty"
              className="music-school-reports-staff__position-empty mt-6 rounded-lg bg-[#16181f] px-4 py-8 text-center text-xs text-[#6b6e7f] lg:text-sm"
            >
              ยังไม่มีข้อมูลตำแหน่งพนักงาน
            </p>
          ) : (
            <ChartContainer
              id="music-school-reports-staff-position-chart"
              config={positionConfig}
              className="music-school-reports-staff__position-chart mt-4 aspect-auto h-[340px] w-full"
            >
              <ComposedChart
                id="music-school-reports-staff-position-composed"
                className="music-school-reports-staff__position-composed"
                data={positionData}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  id="music-school-reports-staff-position-grid"
                  className="music-school-reports-staff__position-grid"
                  vertical={false}
                />
                <XAxis
                  id="music-school-reports-staff-position-x"
                  className="music-school-reports-staff__position-x"
                  dataKey="label"
                  interval={0}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#9a9cae", fontSize: 10 }}
                />
                <YAxis
                  id="music-school-reports-staff-position-y-left"
                  className="music-school-reports-staff__position-y-left"
                  yAxisId="left"
                  width={32}
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#6b6e7f", fontSize: 11 }}
                />
                <YAxis
                  id="music-school-reports-staff-position-y-right"
                  className="music-school-reports-staff__position-y-right"
                  yAxisId="right"
                  orientation="right"
                  width={48}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#6b6e7f", fontSize: 11 }}
                  tickFormatter={kBahtTick}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar
                  id="music-school-reports-staff-position-count"
                  className="music-school-reports-staff__position-count"
                  yAxisId="left"
                  dataKey="count"
                  fill="var(--color-chart-1)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
                <Line
                  id="music-school-reports-staff-position-avg"
                  className="music-school-reports-staff__position-avg"
                  yAxisId="right"
                  type="monotone"
                  dataKey="avg"
                  stroke="var(--color-chart-6)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ChartContainer>
          )}
        </Card>
      )}
    </section>
  );
}
