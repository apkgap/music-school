"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
import { useSchoolData } from "@/hooks/useSchoolData";
import {
  fetchFinanceAnalytics,
  type FinanceAnalytics,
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

const INSTRUMENT_THAI_NAMES: Record<string, string> = {
  Piano: "เปียโน",
  Guitar: "กีตาร์",
  Vocal: "ร้องเพลง",
  Drum: "กลอง",
  Violin: "ไวโอลิน",
};

const PIE_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
  "var(--color-chart-6)",
  "var(--color-chart-7)",
];

interface InstrumentRow {
  name: string;
  activeStudents: number;
  teacherCount: number;
}

interface SignupMonthRow {
  label: string;
  new_student_count: number;
  renewal_count: number;
  renewal_rate: number;
}

function displayInstrument(raw: string | undefined): string {
  const name = (raw ?? "").trim();
  if (!name) return "ไม่ระบุ";
  const lower = name.toLowerCase();
  for (const [english, thai] of Object.entries(INSTRUMENT_THAI_NAMES)) {
    if (english.toLowerCase() === lower) return thai;
  }
  return name;
}

function specialtyMatchesInstrument(
  specialty: string | undefined,
  instrument: string
): boolean {
  const spec = (specialty ?? "").trim().toLowerCase();
  if (!spec) return false;
  const target = instrument.trim().toLowerCase();
  if (!target || target === "ไม่ระบุ") return false;
  const candidates = new Set<string>([target]);
  for (const [english, thai] of Object.entries(INSTRUMENT_THAI_NAMES)) {
    if (english.toLowerCase() === target) candidates.add(thai.toLowerCase());
    if (thai.toLowerCase() === target) candidates.add(english.toLowerCase());
  }
  for (const candidate of candidates) {
    if (spec === candidate || spec.includes(candidate) || candidate.includes(spec)) {
      return true;
    }
  }
  return false;
}

function thMonthLabel(month: string): string {
  const [yearText, monthText] = month.split("-");
  const monthIndex = Number(monthText) - 1;
  const buddhistYear = (Number(yearText) + 543) % 100;
  const shortName = THAI_SHORT_MONTHS[monthIndex] ?? monthText;
  return `${shortName} ${String(buddhistYear).padStart(2, "0")}`;
}

function peopleLabel(value: number | string): string {
  return `${Number(value).toLocaleString("th-TH")} คน`;
}

function renewalRatePercent(rate: number): number {
  return Math.round(rate <= 1 ? rate * 100 : rate);
}

const signupConfig: ChartConfig = {
  new_student_count: {
    label: "นักเรียนใหม่",
    color: "var(--color-chart-1)",
    formatter: peopleLabel,
  },
  renewal_count: {
    label: "ต่อคอร์ส",
    color: "var(--color-chart-3)",
    formatter: peopleLabel,
  },
};

export default function CourseBreakdown({ year }: { year: number }) {
  const yearScope = year === 0 ? "ตลอดทุกปี" : `ในปี ${year}`;
  const { data, loading: schoolLoading, error: schoolError } = useSchoolData();
  const [analytics, setAnalytics] = useState<FinanceAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchFinanceAnalytics({ year });
      if (request !== requestRef.current) return;
      setAnalytics(result);
    } catch (err) {
      if (request !== requestRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : "ไม่สามารถโหลดข้อมูลการสมัครเรียนได้"
      );
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    void load();
  }, [load]);

  const teachers = useMemo(
    () => data.users.filter((user) => user.role === "teacher" && user.is_active),
    [data.users]
  );

  const rows = useMemo<InstrumentRow[]>(() => {
    const instrumentByCourse = new Map<string, string>();
    for (const course of data.courses) {
      instrumentByCourse.set(course.id, displayInstrument(course.instrument));
    }
    const studentsByInstrument = new Map<string, Set<string>>();
    for (const pkg of data.packages) {
      if (pkg.status !== "active") continue;
      const name = instrumentByCourse.get(pkg.course_id) ?? "ไม่ระบุ";
      const students = studentsByInstrument.get(name) ?? new Set<string>();
      students.add(pkg.student_id);
      studentsByInstrument.set(name, students);
    }
    return Array.from(studentsByInstrument.entries())
      .map(([name, students]) => ({
        name,
        activeStudents: students.size,
        teacherCount: teachers.filter((teacher) =>
          specialtyMatchesInstrument(teacher.specialty, name)
        ).length,
      }))
      .filter((row) => row.activeStudents > 0)
      .sort(
        (a, b) =>
          b.activeStudents - a.activeStudents || a.name.localeCompare(b.name, "th")
      );
  }, [data.courses, data.packages, teachers]);

  const donutConfig = useMemo<ChartConfig>(() => {
    const config: ChartConfig = {};
    rows.forEach((row, index) => {
      config[row.name] = {
        label: row.name,
        color: PIE_COLORS[index % PIE_COLORS.length],
        formatter: (value, entry) => {
          const teacherCount = Number(
            (entry as { payload?: { teacherCount?: number } } | undefined)?.payload
              ?.teacherCount ?? 0
          );
          return `${peopleLabel(value)} · ครู ${teacherCount.toLocaleString("th-TH")} คน`;
        },
      };
    });
    return config;
  }, [rows]);

  const months = useMemo<SignupMonthRow[]>(
    () =>
      (analytics?.monthly ?? [])
        .filter((row) => /^\d{4}-\d{2}$/.test(row.month))
        .map((row) => ({
          label: thMonthLabel(row.month),
          new_student_count: row.new_students,
          renewal_count: row.renewals,
          renewal_rate: row.renewal_rate,
        })),
    [analytics]
  );

  return (
    <section
      id="music-school-dash-course"
      className="music-school-dash-course grid gap-5 lg:grid-cols-2"
    >
      <Card
        id="music-school-dash-course-donut-card"
        className="music-school-dash-course__donut-card p-5"
      >
        <div
          id="music-school-dash-course-donut-heading"
          className="music-school-dash-course__donut-heading"
        >
          <h3
            id="music-school-dash-course-donut-title"
            className="music-school-dash-course__donut-title text-base font-normal text-[#f5f5f5]"
          >
            สัดส่วนนักเรียนตามเครื่องดนตรี
          </h3>
          <p
            id="music-school-dash-course-donut-desc"
            className="music-school-dash-course__donut-desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
          >
            นับนักเรียนที่ไม่ซ้ำกันจากคอร์สสถานะ active พร้อมจำนวนครูที่ถนัดแต่ละเครื่องดนตรี
          </p>
        </div>
        {schoolError && (
          <p
            id="music-school-dash-course-donut-error"
            role="alert"
            className="music-school-dash-course__donut-error mt-3 rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs text-[#f8285a] lg:text-sm"
          >
            {schoolError}
          </p>
        )}
        {schoolLoading && rows.length === 0 ? (
          <div
            id="music-school-dash-course-donut-pulse"
            className="music-school-dash-course__donut-pulse mt-4 flex h-[300px] animate-pulse items-center justify-center"
            aria-hidden="true"
          >
            <div
              id="music-school-dash-course-donut-pulse-block"
              className="music-school-dash-course__donut-pulse-block h-44 w-44 rounded-full bg-[#16181f]"
            />
          </div>
        ) : rows.length === 0 ? (
          <p
            id="music-school-dash-course-donut-empty"
            className="music-school-dash-course__donut-empty mt-4 rounded-lg bg-[#16181f] px-4 py-8 text-center text-xs text-[#6b6e7f] lg:text-sm"
          >
            ยังไม่มีนักเรียนที่ถือคอร์สสถานะ active แยกตามเครื่องดนตรี
          </p>
        ) : (
          <ChartContainer
            id="music-school-dash-course-donut-chart"
            config={donutConfig}
            className="music-school-dash-course__donut-chart mt-4 aspect-auto h-[300px] w-full"
          >
            <PieChart
              id="music-school-dash-course-donut-piechart"
              className="music-school-dash-course__donut-piechart"
              margin={{ top: 4, right: 4, bottom: 4, left: 4 }}
            >
              <ChartTooltip
                content={<ChartTooltipContent nameKey="name" hideLabel />}
              />
              <ChartLegend content={<ChartLegendContent nameKey="name" />} />
              <Pie
                id="music-school-dash-course-donut-pie"
                className="music-school-dash-course__donut-pie"
                data={rows}
                dataKey="activeStudents"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={85}
                paddingAngle={2}
              >
                {rows.map((row, _idx) => (
                  <Cell
                    key={row.name}
                    id={`music-school-dash-course-donut-slice-${_idx}`}
                    className="music-school-dash-course__donut-slice"
                    fill={PIE_COLORS[_idx % PIE_COLORS.length]}
                  />
                ))}
              </Pie>
            </PieChart>
          </ChartContainer>
        )}
      </Card>

      <Card
        id="music-school-dash-course-signup-card"
        className="music-school-dash-course__signup-card p-5"
      >
        <div
          id="music-school-dash-course-signup-heading"
          className="music-school-dash-course__signup-heading"
        >
          <h3
            id="music-school-dash-course-signup-title"
            className="music-school-dash-course__signup-title text-base font-normal text-[#f5f5f5]"
          >
            สมัครใหม่ vs ต่อคอร์สรายเดือน
          </h3>
          <p
            id="music-school-dash-course-signup-desc"
            className="music-school-dash-course__signup-desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
          >
            จำนวนนักเรียนใหม่ที่สมัครเทียบกับการต่อคอร์สในแต่ละเดือนของ
            {year === 0 ? "ตลอดทุกปี" : `ปี ${year}`}
          </p>
        </div>
        {error && (
          <p
            id="music-school-dash-course-signup-error"
            role="alert"
            className="music-school-dash-course__signup-error mt-3 rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs text-[#f8285a] lg:text-sm"
          >
            {error}
          </p>
        )}
        {loading && analytics === null ? (
          <div
            id="music-school-dash-course-signup-pulse"
            className="music-school-dash-course__signup-pulse mt-4 h-[300px] animate-pulse rounded-lg bg-[#16181f]"
            aria-hidden="true"
          />
        ) : months.length === 0 ? (
          <p
            id="music-school-dash-course-signup-empty"
            className="music-school-dash-course__signup-empty mt-4 rounded-lg bg-[#16181f] px-4 py-8 text-center text-xs text-[#6b6e7f] lg:text-sm"
          >
            ยังไม่มีข้อมูลการสมัครและการต่อคอร์ส{yearScope}
          </p>
        ) : (
          <ChartContainer
            id="music-school-dash-course-signup-chart"
            config={signupConfig}
            className="music-school-dash-course__signup-chart mt-4 aspect-auto h-[300px] w-full"
          >
            <BarChart
              id="music-school-dash-course-signup-barchart"
              className="music-school-dash-course__signup-barchart"
              data={months}
              margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
            >
              <CartesianGrid
                id="music-school-dash-course-signup-grid"
                className="music-school-dash-course__signup-grid"
                vertical={false}
              />
              <XAxis
                id="music-school-dash-course-signup-x"
                className="music-school-dash-course__signup-x"
                dataKey="label"
                interval={0}
                tickLine={false}
                axisLine={false}
                tick={{ fill: "#6b6e7f", fontSize: 10 }}
              />
              <YAxis
                id="music-school-dash-course-signup-y"
                className="music-school-dash-course__signup-y"
                width={36}
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tick={{ fill: "#6b6e7f", fontSize: 11 }}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(label, payload) => {
                      const rate = Number(
                        payload?.[0]?.payload?.renewal_rate ?? 0
                      );
                      return `${String(label ?? "")} · อัตราต่อคอร์ส ${renewalRatePercent(rate)}%`;
                    }}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar
                id="music-school-dash-course-signup-new"
                className="music-school-dash-course__signup-new"
                dataKey="new_student_count"
                stackId="a"
                fill="var(--color-chart-1)"
                maxBarSize={26}
              />
              <Bar
                id="music-school-dash-course-signup-renewal"
                className="music-school-dash-course__signup-renewal"
                dataKey="renewal_count"
                stackId="a"
                fill="var(--color-chart-3)"
                radius={[4, 4, 0, 0]}
                maxBarSize={26}
              />
            </BarChart>
          </ChartContainer>
        )}
      </Card>
    </section>
  );
}
