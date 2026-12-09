"use client";

import { useEffect, useMemo, useState } from "react";
import Modal from "@/components/Modal";
import PaySlipSheet from "@/components/payroll/PaySlipSheet";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  fetchAnnualIncome,
  fetchSSReport,
  fetchWithholdingReport,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import type {
  AnnualIncomeRow,
  SSReportRow,
  WithholdingRow,
} from "@/types/models";

type ReportsTab = "ss" | "withholding" | "annual";

interface ReportsTabConfig {
  key: ReportsTab;
  label: string;
  icon: string;
}

const TABS: ReportsTabConfig[] = [
  { key: "ss", label: "สปส.1-10", icon: "ri-shield-check-line" },
  { key: "withholding", label: "ภ.ง.ด.1 / 1ก", icon: "ri-percent-line" },
  { key: "annual", label: "50 ทวิ", icon: "ri-file-text-line" },
];

const YEARS = [2025, 2026, 2027];

const THAI_MONTHS = [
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

const amountLabel = (amount: number): string =>
  `฿${amount.toLocaleString("th-TH")}`;

const thaiYear = new Intl.DateTimeFormat("th-TH", {
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

const RUN_STATUS: Record<string, { label: string; className: string }> = {
  draft: {
    label: "ร่าง",
    className: "border-transparent bg-[#f6c000]/15 text-[#f6c000]",
  },
  approved: {
    label: "รอจ่าย",
    className: "border-transparent bg-[#1b84ff]/15 text-[#1b84ff]",
  },
  paid: {
    label: "จ่ายแล้ว",
    className: "border-transparent bg-[#17c653]/15 text-[#17c653]",
  },
  voided: {
    label: "ยกเลิก",
    className: "border-transparent bg-[#f8285a]/15 text-[#f8285a]",
  },
};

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

const now = new Date();
const defaultYear = Math.min(
  Math.max(now.getFullYear(), YEARS[0]),
  YEARS[YEARS.length - 1]
);
const defaultMonth = now.getMonth() + 1;
const defaultPeriod = `${defaultYear}-${String(defaultMonth).padStart(2, "0")}`;

export default function PayrollReportsSection() {
  const { notify } = useConfirm();
  const [activeTab, setActiveTab] = useState<ReportsTab>("ss");

  const [ssPeriod, setSsPeriod] = useState(defaultPeriod);
  const [ssRows, setSsRows] = useState<SSReportRow[]>([]);
  const [ssRunStatus, setSsRunStatus] = useState<string | null>(null);
  const [ssLoading, setSsLoading] = useState(false);
  const [ssError, setSsError] = useState<string | null>(null);

  const [whYear, setWhYear] = useState(String(defaultYear));
  const [whMonth, setWhMonth] = useState(String(defaultMonth));
  const [whScope, setWhScope] = useState<"pnd1" | "pnd1k">("pnd1");
  const [whRows, setWhRows] = useState<WithholdingRow[]>([]);
  const [whLoading, setWhLoading] = useState(false);
  const [whError, setWhError] = useState<string | null>(null);

  const [annualYear, setAnnualYear] = useState(String(defaultYear));
  const [annualRows, setAnnualRows] = useState<AnnualIncomeRow[]>([]);
  const [annualLoading, setAnnualLoading] = useState(false);
  const [annualError, setAnnualError] = useState<string | null>(null);
  const [annualSheet, setAnnualSheet] = useState<AnnualIncomeRow | null>(null);

  const ssParts = useMemo(() => {
    const matched = /^(\d{4})-(\d{2})$/.exec(ssPeriod);
    if (!matched) return null;
    const year = Number(matched[1]);
    const month = Number(matched[2]);
    if (month < 1 || month > 12) return null;
    return { year, month };
  }, [ssPeriod]);

  const ssTotals = useMemo(
    () =>
      ssRows.reduce(
        (acc, row) => ({
          wageActual: acc.wageActual + row.wage_actual,
          wageBase: acc.wageBase + row.wage_base,
          employee: acc.employee + row.ss_employee,
          employer: acc.employer + row.ss_employer,
        }),
        { wageActual: 0, wageBase: 0, employee: 0, employer: 0 }
      ),
    [ssRows]
  );

  const whTotals = useMemo(
    () =>
      whRows.reduce(
        (acc, row) => ({
          income: acc.income + row.income,
          tax: acc.tax + row.tax,
        }),
        { income: 0, tax: 0 }
      ),
    [whRows]
  );

  useEffect(() => {
    if (activeTab !== "ss" || !ssParts) return;
    let cancelled = false;
    setSsLoading(true);
    setSsError(null);
    fetchSSReport(ssParts)
      .then((result) => {
        if (cancelled) return;
        setSsRows(result.rows);
        setSsRunStatus(result.run_status);
      })
      .catch((err) => {
        if (!cancelled) {
          setSsRows([]);
          setSsRunStatus(null);
          setSsError(
            err instanceof Error ? err.message : "โหลดรายงาน สปส.1-10 ไม่สำเร็จ"
          );
        }
      })
      .finally(() => {
        if (!cancelled) setSsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, ssParts]);

  useEffect(() => {
    if (activeTab !== "withholding") return;
    let cancelled = false;
    setWhLoading(true);
    setWhError(null);
    fetchWithholdingReport({
      year: Number(whYear),
      month: whScope === "pnd1k" ? 0 : Number(whMonth),
      scope: whScope,
    })
      .then((rows) => {
        if (!cancelled) setWhRows(rows);
      })
      .catch((err) => {
        if (!cancelled) {
          setWhRows([]);
          setWhError(
            err instanceof Error
              ? err.message
              : "โหลดรายงาน ภ.ง.ด.1 / 1ก ไม่สำเร็จ"
          );
        }
      })
      .finally(() => {
        if (!cancelled) setWhLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, whYear, whMonth, whScope]);

  useEffect(() => {
    if (activeTab !== "annual") return;
    let cancelled = false;
    setAnnualLoading(true);
    setAnnualError(null);
    fetchAnnualIncome({ year: Number(annualYear) })
      .then((rows) => {
        if (!cancelled) setAnnualRows(rows);
      })
      .catch((err) => {
        if (!cancelled) {
          setAnnualRows([]);
          setAnnualError(
            err instanceof Error ? err.message : "โหลดข้อมูล 50 ทวิ ไม่สำเร็จ"
          );
        }
      })
      .finally(() => {
        if (!cancelled) setAnnualLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, annualYear]);

  const handleSsYearChange = (year: string) => {
    const monthPart = ssPeriod.slice(5, 7) || "01";
    setSsPeriod(`${year}-${monthPart}`);
  };

  const handleExportSsCsv = () => {
    const rows: (string | number)[][] = [
      ["พนักงาน", "ค่าจ้างจริง", "ค่าจ้างฐาน", "หักลูกจ้าง", "สมทบนายจ้าง"],
      ...ssRows.map((row) => [
        row.employee_name,
        row.wage_actual,
        row.wage_base,
        row.ss_employee,
        row.ss_employer,
      ]),
      [
        "รวม",
        ssTotals.wageActual,
        ssTotals.wageBase,
        ssTotals.employee,
        ssTotals.employer,
      ],
    ];
    exportCsv(`music-school-ss1-10-${ssPeriod}.csv`, rows);
    void notify({
      tone: "success",
      title: "ส่งออก CSV แล้ว",
      description: `บันทึก สปส.1-10 งวด ${ssPeriod} ถูกดาวน์โหลดแล้ว`,
    });
  };

  const handleExportWhCsv = () => {
    const rows: (string | number)[][] = [
      ["พนักงาน", "เงินได้", "ภาษีหัก ณ ที่จ่าย"],
      ...whRows.map((row) => [row.employee_name, row.income, row.tax]),
      ["รวม", whTotals.income, whTotals.tax],
    ];
    exportCsv(`music-school-${whScope}-${whYear}.csv`, rows);
    void notify({
      tone: "success",
      title: "ส่งออก CSV แล้ว",
      description: `รายการ${
        whScope === "pnd1k" ? " ภ.ง.ด.1ก ทั้งปี" : " ภ.ง.ด.1 รายเดือน"
      } ถูกดาวน์โหลดแล้ว`,
    });
  };

  const ssStatusMeta = ssRunStatus ? RUN_STATUS[ssRunStatus] : null;
  const whPeriodText =
    whScope === "pnd1k"
      ? `ทั้งปี ${thaiYear.format(new Date(Number(whYear), 0, 1))}`
      : `${THAI_MONTHS[Number(whMonth) - 1]} ${thaiYear.format(
          new Date(Number(whYear), 0, 1)
        )}`;

  return (
    <div
      id="music-school-payroll-reports"
      className="music-school-payroll-reports space-y-4"
    >
      <div
        id="music-school-payroll-reports-header"
        className="music-school-payroll-reports__header"
      >
        <h2
          id="music-school-payroll-reports-title"
          className="music-school-payroll-reports__title text-base font-normal text-[#f5f5f5]"
        >
          แบบนำส่งและรายงานภาษี
        </h2>
        <p
          id="music-school-payroll-reports-desc"
          className="music-school-payroll-reports__desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
        >
          สรุปข้อมูลจากสลิปเงินเดือนเพื่อใช้ยื่น สปส.1-10 และ ภ.ง.ด.1 / 1ก
          พร้อมออกหนังสือรับรอง 50 ทวิ ให้พนักงาน
        </p>
      </div>

      <div
        id="music-school-payroll-reports-tabs"
        role="tablist"
        className="music-school-payroll-reports__tabs flex flex-wrap gap-1.5 rounded-xl border border-[#1e2028] bg-[#111217] p-1.5"
      >
        {TABS.map((tab) => {
          const isActive = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              id={`music-school-payroll-reports-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "music-school-payroll-reports__tab inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-normal transition lg:text-sm",
                isActive
                  ? "music-school-payroll-reports__tab--active bg-[#1b84ff] text-white"
                  : "text-[#9a9cae] hover:bg-[#16181f] hover:text-[#f5f5f5]"
              )}
            >
              <i
                id={`music-school-payroll-reports-tab-icon-${tab.key}`}
                className={`music-school-payroll-reports__tab-icon ${tab.icon}`}
                aria-hidden="true"
              />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "ss" && (
        <div
          id="music-school-payroll-reports-ss"
          className="music-school-payroll-reports__ss space-y-4"
        >
          <div
            id="music-school-payroll-reports-ss-toolbar"
            className="music-school-payroll-reports__ss-toolbar flex flex-wrap items-end gap-2.5 rounded-xl border border-[#1e2028] bg-[#111217] p-3.5"
          >
            <div
              id="music-school-payroll-reports-ss-year-wrap"
              className="music-school-payroll-reports__ss-year-wrap"
            >
              <Label
                id="music-school-payroll-reports-ss-year-label"
                htmlFor="music-school-payroll-reports-ss-year"
                className="music-school-payroll-reports__ss-year-label block text-[#9a9cae]"
              >
                ปี
              </Label>
              <select
                id="music-school-payroll-reports-ss-year"
                value={ssParts ? String(ssParts.year) : String(defaultYear)}
                onChange={(e) => handleSsYearChange(e.target.value)}
                className="music-school-payroll-reports__ss-year mt-1 h-9 rounded-lg border border-[#1e2028] bg-[#16181f] px-2 text-xs text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none lg:text-sm"
              >
                {YEARS.map((year) => (
                  <option
                    key={year}
                    id={`music-school-payroll-reports-ss-year-option-${year}`}
                    className="music-school-payroll-reports__ss-year-option"
                    value={String(year)}
                  >
                    {thaiYear.format(new Date(year, 0, 1))} ({year})
                  </option>
                ))}
              </select>
            </div>
            <div
              id="music-school-payroll-reports-ss-month-wrap"
              className="music-school-payroll-reports__ss-month-wrap"
            >
              <Label
                id="music-school-payroll-reports-ss-month-label"
                htmlFor="music-school-payroll-reports-ss-month"
                className="music-school-payroll-reports__ss-month-label block text-[#9a9cae]"
              >
                เดือน
              </Label>
              <Input
                id="music-school-payroll-reports-ss-month"
                type="month"
                required
                value={ssPeriod}
                onChange={(e) => setSsPeriod(e.target.value)}
                className="music-school-payroll-reports__ss-month mt-1 h-9 w-48 border-[#1e2028] bg-[#16181f]"
              />
            </div>
            <Button
              id="music-school-payroll-reports-ss-csv-btn"
              type="button"
              variant="outline"
              disabled={ssRows.length === 0}
              onClick={handleExportSsCsv}
              className="music-school-payroll-reports__ss-csv-btn h-9 gap-1.5 border-[#1e2028] text-[#9a9cae]"
            >
              <i
                id="music-school-payroll-reports-ss-csv-icon"
                className="music-school-payroll-reports__ss-csv-icon ri-download-line"
                aria-hidden="true"
              />
              ส่งออก CSV
            </Button>
            <div
              id="music-school-payroll-reports-ss-status"
              className="music-school-payroll-reports__ss-status ml-auto flex items-center gap-2"
            >
              <p
                id="music-school-payroll-reports-ss-status-label"
                className="music-school-payroll-reports__ss-status-label text-xs text-[#6b6e7f]"
              >
                สถานะรอบเงินเดือน
              </p>
              <Badge
                id="music-school-payroll-reports-ss-status-badge"
                variant="secondary"
                className={cn(
                  "music-school-payroll-reports__ss-status-badge",
                  ssStatusMeta
                    ? ssStatusMeta.className
                    : "border-transparent bg-[#16181f] text-[#6b6e7f]"
                )}
              >
                {ssStatusMeta
                  ? ssStatusMeta.label
                  : ssLoading
                    ? "กำลังโหลด..."
                    : "ยังไม่มีรอบ"}
              </Badge>
            </div>
          </div>

          <p
            id="music-school-payroll-reports-ss-helper"
            className="music-school-payroll-reports__ss-helper flex items-center gap-1.5 text-xs text-[#6b6e7f]"
          >
            <i
              id="music-school-payroll-reports-ss-helper-icon"
              className="music-school-payroll-reports__ss-helper-icon ri-information-line"
              aria-hidden="true"
            />
            นำส่งภายในวันที่ 15 ของเดือนถัดไป
          </p>

          {ssError && (
            <p
              id="music-school-payroll-reports-ss-error"
              role="alert"
              className="music-school-payroll-reports__ss-error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs text-[#f8285a] lg:text-sm"
            >
              {ssError}
            </p>
          )}

          {ssLoading ? (
            <div
              id="music-school-payroll-reports-ss-loading"
              className="music-school-payroll-reports__ss-loading rounded-xl border border-[#1e2028] bg-[#111217] py-10 text-center text-xs text-[#9a9cae] lg:text-sm"
            >
              กำลังโหลดข้อมูล สปส.1-10...
            </div>
          ) : ssRows.length === 0 ? (
            <div
              id="music-school-payroll-reports-ss-empty"
              className="music-school-payroll-reports__ss-empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
            >
              <i
                id="music-school-payroll-reports-ss-empty-icon"
                className="music-school-payroll-reports__ss-empty-icon ri-shield-check-line text-3xl text-[#6b6e7f]"
                aria-hidden="true"
              />
              <p
                id="music-school-payroll-reports-ss-empty-text"
                className="music-school-payroll-reports__ss-empty-text mt-2 text-xs font-normal text-[#f5f5f5] lg:text-sm"
              >
                {ssParts
                  ? "ยังไม่มีสลิปเงินเดือนในงวดนี้ — ออกสลิปจากหน้ารอบจ่ายเงินก่อน"
                  : "เลือกรูปแบบเดือน (YYYY-MM) ให้ถูกต้องเพื่อดูข้อมูลนำส่ง"}
              </p>
            </div>
          ) : (
            <div
              id="music-school-payroll-reports-ss-table-wrap"
              className="music-school-payroll-reports__ss-table-wrap overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
            >
              <Table
                id="music-school-payroll-reports-ss-table"
                className="music-school-payroll-reports__ss-table min-w-[760px] border-collapse"
              >
                <TableHeader
                  id="music-school-payroll-reports-ss-thead"
                  className="music-school-payroll-reports__ss-thead"
                >
                  <TableRow
                    id="music-school-payroll-reports-ss-head-row"
                    className="music-school-payroll-reports__ss-head-row hover:bg-transparent"
                  >
                    <TableHead
                      id="music-school-payroll-reports-ss-th-name"
                      className="music-school-payroll-reports__ss-th py-3"
                    >
                      พนักงาน
                    </TableHead>
                    <TableHead
                      id="music-school-payroll-reports-ss-th-wage-actual"
                      className="music-school-payroll-reports__ss-th-2 py-3 text-right"
                    >
                      ค่าจ้างจริง
                    </TableHead>
                    <TableHead
                      id="music-school-payroll-reports-ss-th-wage-base"
                      className="music-school-payroll-reports__ss-th-3 py-3 text-right"
                    >
                      ค่าจ้างฐาน
                    </TableHead>
                    <TableHead
                      id="music-school-payroll-reports-ss-th-employee"
                      className="music-school-payroll-reports__ss-th-4 py-3 text-right"
                    >
                      หักลูกจ้าง
                    </TableHead>
                    <TableHead
                      id="music-school-payroll-reports-ss-th-employer"
                      className="music-school-payroll-reports__ss-th-5 py-3 text-right"
                    >
                      สมทบนายจ้าง
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody
                  id="music-school-payroll-reports-ss-tbody"
                  className="music-school-payroll-reports__ss-tbody"
                >
                  {ssRows.map((row) => (
                    <TableRow
                      key={row.employee_id}
                      id={`music-school-payroll-reports-ss-row-${row.employee_id}`}
                      className="music-school-payroll-reports__ss-row"
                    >
                      <TableCell
                        id={`music-school-payroll-reports-ss-cell-name-${row.employee_id}`}
                        className="music-school-payroll-reports__ss-cell whitespace-nowrap font-normal text-[#f5f5f5]"
                      >
                        {row.employee_name}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-reports-ss-cell-wage-actual-${row.employee_id}`}
                        className="music-school-payroll-reports__ss-cell-2 text-right tabular-nums whitespace-nowrap text-[#9a9cae]"
                      >
                        {amountLabel(row.wage_actual)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-reports-ss-cell-wage-base-${row.employee_id}`}
                        className="music-school-payroll-reports__ss-cell-3 text-right tabular-nums whitespace-nowrap text-[#9a9cae]"
                      >
                        {amountLabel(row.wage_base)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-reports-ss-cell-employee-${row.employee_id}`}
                        className="music-school-payroll-reports__ss-cell-4 text-right tabular-nums whitespace-nowrap text-[#9a9cae]"
                      >
                        {amountLabel(row.ss_employee)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-reports-ss-cell-employer-${row.employee_id}`}
                        className="music-school-payroll-reports__ss-cell-5 text-right tabular-nums whitespace-nowrap text-[#9a9cae]"
                      >
                        {amountLabel(row.ss_employer)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <tfoot
                  id="music-school-payroll-reports-ss-tfoot"
                  className="music-school-payroll-reports__ss-tfoot border-t border-[#1e2028] bg-[#16181f]"
                >
                  <tr
                    id="music-school-payroll-reports-ss-total-row"
                    className="music-school-payroll-reports__ss-total-row"
                  >
                    <td
                      id="music-school-payroll-reports-ss-total-name"
                      className="music-school-payroll-reports__ss-total-name px-4 py-3 font-normal text-[#f5f5f5]"
                    >
                      รวม {ssRows.length} คน
                    </td>
                    <td
                      id="music-school-payroll-reports-ss-total-wage-actual"
                      className="music-school-payroll-reports__ss-total-wage-actual px-4 py-3 text-right font-normal tabular-nums text-[#f5f5f5]"
                    >
                      {amountLabel(ssTotals.wageActual)}
                    </td>
                    <td
                      id="music-school-payroll-reports-ss-total-wage-base"
                      className="music-school-payroll-reports__ss-total-wage-base px-4 py-3 text-right font-normal tabular-nums text-[#f5f5f5]"
                    >
                      {amountLabel(ssTotals.wageBase)}
                    </td>
                    <td
                      id="music-school-payroll-reports-ss-total-employee"
                      className="music-school-payroll-reports__ss-total-employee px-4 py-3 text-right font-normal tabular-nums text-[#f5f5f5]"
                    >
                      {amountLabel(ssTotals.employee)}
                    </td>
                    <td
                      id="music-school-payroll-reports-ss-total-employer"
                      className="music-school-payroll-reports__ss-total-employer px-4 py-3 text-right font-normal tabular-nums text-[#f5f5f5]"
                    >
                      {amountLabel(ssTotals.employer)}
                    </td>
                  </tr>
                </tfoot>
              </Table>
            </div>
          )}
        </div>
      )}

      {activeTab === "withholding" && (
        <div
          id="music-school-payroll-reports-wh"
          className="music-school-payroll-reports__wh space-y-4"
        >
          <div
            id="music-school-payroll-reports-wh-toolbar"
            className="music-school-payroll-reports__wh-toolbar flex flex-wrap items-end gap-2.5 rounded-xl border border-[#1e2028] bg-[#111217] p-3.5"
          >
            <div
              id="music-school-payroll-reports-wh-year-wrap"
              className="music-school-payroll-reports__wh-year-wrap"
            >
              <Label
                id="music-school-payroll-reports-wh-year-label"
                htmlFor="music-school-payroll-reports-wh-year"
                className="music-school-payroll-reports__wh-year-label block text-[#9a9cae]"
              >
                ปี
              </Label>
              <select
                id="music-school-payroll-reports-wh-year"
                value={whYear}
                onChange={(e) => setWhYear(e.target.value)}
                className="music-school-payroll-reports__wh-year mt-1 h-9 rounded-lg border border-[#1e2028] bg-[#16181f] px-2 text-xs text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none lg:text-sm"
              >
                {YEARS.map((year) => (
                  <option
                    key={year}
                    id={`music-school-payroll-reports-wh-year-option-${year}`}
                    className="music-school-payroll-reports__wh-year-option"
                    value={String(year)}
                  >
                    {thaiYear.format(new Date(year, 0, 1))} ({year})
                  </option>
                ))}
              </select>
            </div>
            <div
              id="music-school-payroll-reports-wh-month-wrap"
              className="music-school-payroll-reports__wh-month-wrap"
            >
              <Label
                id="music-school-payroll-reports-wh-month-label"
                htmlFor="music-school-payroll-reports-wh-month"
                className="music-school-payroll-reports__wh-month-label block text-[#9a9cae]"
              >
                เดือน
              </Label>
              <select
                id="music-school-payroll-reports-wh-month"
                value={whMonth}
                disabled={whScope === "pnd1k"}
                onChange={(e) => setWhMonth(e.target.value)}
                className="music-school-payroll-reports__wh-month mt-1 h-9 rounded-lg border border-[#1e2028] bg-[#16181f] px-2 text-xs text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 lg:text-sm"
              >
                {THAI_MONTHS.map((month, _idx) => (
                  <option
                    key={month}
                    id={`music-school-payroll-reports-wh-month-option-${_idx}`}
                    className="music-school-payroll-reports__wh-month-option"
                    value={String(_idx + 1)}
                  >
                    {month}
                  </option>
                ))}
              </select>
            </div>
            <div
              id="music-school-payroll-reports-wh-scope-wrap"
              className="music-school-payroll-reports__wh-scope-wrap"
            >
              <Label
                id="music-school-payroll-reports-wh-scope-label"
                htmlFor="music-school-payroll-reports-wh-scope"
                className="music-school-payroll-reports__wh-scope-label block text-[#9a9cae]"
              >
                แบบนำส่ง
              </Label>
              <select
                id="music-school-payroll-reports-wh-scope"
                value={whScope}
                onChange={(e) =>
                  setWhScope(e.target.value as "pnd1" | "pnd1k")
                }
                className="music-school-payroll-reports__wh-scope mt-1 h-9 rounded-lg border border-[#1e2028] bg-[#16181f] px-2 text-xs text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none lg:text-sm"
              >
                <option
                  id="music-school-payroll-reports-wh-scope-pnd1"
                  className="music-school-payroll-reports__wh-scope-option"
                  value="pnd1"
                >
                  ภ.ง.ด.1 (รายเดือน)
                </option>
                <option
                  id="music-school-payroll-reports-wh-scope-pnd1k"
                  className="music-school-payroll-reports__wh-scope-option"
                  value="pnd1k"
                >
                  ภ.ง.ด.1ก (ทั้งปี)
                </option>
              </select>
            </div>
            <Button
              id="music-school-payroll-reports-wh-csv-btn"
              type="button"
              variant="outline"
              disabled={whRows.length === 0}
              onClick={handleExportWhCsv}
              className="music-school-payroll-reports__wh-csv-btn h-9 gap-1.5 border-[#1e2028] text-[#9a9cae]"
            >
              <i
                id="music-school-payroll-reports-wh-csv-icon"
                className="music-school-payroll-reports__wh-csv-icon ri-download-line"
                aria-hidden="true"
              />
              ส่งออก CSV
            </Button>
            <p
              id="music-school-payroll-reports-wh-period-text"
              className="music-school-payroll-reports__wh-period-text ml-auto pb-2 text-xs text-[#6b6e7f]"
            >
              {whPeriodText}
            </p>
          </div>

          <p
            id="music-school-payroll-reports-wh-helper"
            className="music-school-payroll-reports__wh-helper flex items-center gap-1.5 text-xs text-[#6b6e7f]"
          >
            <i
              id="music-school-payroll-reports-wh-helper-icon"
              className="music-school-payroll-reports__wh-helper-icon ri-information-line"
              aria-hidden="true"
            />
            ภ.ง.ด.1 ส่งภายใน 7 วันของเดือนถัดไป · 1ก ยื่นภายใน ก.พ. ปีถัดไป
            (รวมทุกคนแม้ไม่ถึงเกณฑ์)
          </p>

          {whError && (
            <p
              id="music-school-payroll-reports-wh-error"
              role="alert"
              className="music-school-payroll-reports__wh-error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs text-[#f8285a] lg:text-sm"
            >
              {whError}
            </p>
          )}

          {whLoading ? (
            <div
              id="music-school-payroll-reports-wh-loading"
              className="music-school-payroll-reports__wh-loading rounded-xl border border-[#1e2028] bg-[#111217] py-10 text-center text-xs text-[#9a9cae] lg:text-sm"
            >
              กำลังโหลดข้อมูลหัก ณ ที่จ่าย...
            </div>
          ) : whRows.length === 0 ? (
            <div
              id="music-school-payroll-reports-wh-empty"
              className="music-school-payroll-reports__wh-empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
            >
              <i
                id="music-school-payroll-reports-wh-empty-icon"
                className="music-school-payroll-reports__wh-empty-icon ri-percent-line text-3xl text-[#6b6e7f]"
                aria-hidden="true"
              />
              <p
                id="music-school-payroll-reports-wh-empty-text"
                className="music-school-payroll-reports__wh-empty-text mt-2 text-xs font-normal text-[#f5f5f5] lg:text-sm"
              >
                ยังไม่มีข้อมูลหัก ณ ที่จ่ายในช่วงเวลานี้ —
                ต้องมีการจ่ายเงินเดือนที่อนุมัติแล้วก่อน
              </p>
            </div>
          ) : (
            <div
              id="music-school-payroll-reports-wh-table-wrap"
              className="music-school-payroll-reports__wh-table-wrap overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
            >
              <Table
                id="music-school-payroll-reports-wh-table"
                className="music-school-payroll-reports__wh-table min-w-[620px] border-collapse"
              >
                <TableHeader
                  id="music-school-payroll-reports-wh-thead"
                  className="music-school-payroll-reports__wh-thead"
                >
                  <TableRow
                    id="music-school-payroll-reports-wh-head-row"
                    className="music-school-payroll-reports__wh-head-row hover:bg-transparent"
                  >
                    <TableHead
                      id="music-school-payroll-reports-wh-th-name"
                      className="music-school-payroll-reports__wh-th py-3"
                    >
                      พนักงาน
                    </TableHead>
                    <TableHead
                      id="music-school-payroll-reports-wh-th-income"
                      className="music-school-payroll-reports__wh-th-2 py-3 text-right"
                    >
                      เงินได้
                    </TableHead>
                    <TableHead
                      id="music-school-payroll-reports-wh-th-tax"
                      className="music-school-payroll-reports__wh-th-3 py-3 text-right"
                    >
                      ภาษีหัก ณ ที่จ่าย
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody
                  id="music-school-payroll-reports-wh-tbody"
                  className="music-school-payroll-reports__wh-tbody"
                >
                  {whRows.map((row) => (
                    <TableRow
                      key={row.employee_id}
                      id={`music-school-payroll-reports-wh-row-${row.employee_id}`}
                      className="music-school-payroll-reports__wh-row"
                    >
                      <TableCell
                        id={`music-school-payroll-reports-wh-cell-name-${row.employee_id}`}
                        className="music-school-payroll-reports__wh-cell whitespace-nowrap font-normal text-[#f5f5f5]"
                      >
                        {row.employee_name}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-reports-wh-cell-income-${row.employee_id}`}
                        className="music-school-payroll-reports__wh-cell-2 text-right tabular-nums whitespace-nowrap text-[#9a9cae]"
                      >
                        {amountLabel(row.income)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-reports-wh-cell-tax-${row.employee_id}`}
                        className="music-school-payroll-reports__wh-cell-3 text-right tabular-nums whitespace-nowrap text-[#9a9cae]"
                      >
                        {amountLabel(row.tax)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <tfoot
                  id="music-school-payroll-reports-wh-tfoot"
                  className="music-school-payroll-reports__wh-tfoot border-t border-[#1e2028] bg-[#16181f]"
                >
                  <tr
                    id="music-school-payroll-reports-wh-total-row"
                    className="music-school-payroll-reports__wh-total-row"
                  >
                    <td
                      id="music-school-payroll-reports-wh-total-name"
                      className="music-school-payroll-reports__wh-total-name px-4 py-3 font-normal text-[#f5f5f5]"
                    >
                      รวม {whRows.length} คน
                    </td>
                    <td
                      id="music-school-payroll-reports-wh-total-income"
                      className="music-school-payroll-reports__wh-total-income px-4 py-3 text-right font-normal tabular-nums text-[#f5f5f5]"
                    >
                      {amountLabel(whTotals.income)}
                    </td>
                    <td
                      id="music-school-payroll-reports-wh-total-tax"
                      className="music-school-payroll-reports__wh-total-tax px-4 py-3 text-right font-normal tabular-nums text-[#f5f5f5]"
                    >
                      {amountLabel(whTotals.tax)}
                    </td>
                  </tr>
                </tfoot>
              </Table>
            </div>
          )}
        </div>
      )}

      {activeTab === "annual" && (
        <div
          id="music-school-payroll-reports-annual"
          className="music-school-payroll-reports__annual space-y-4"
        >
          <div
            id="music-school-payroll-reports-annual-toolbar"
            className="music-school-payroll-reports__annual-toolbar flex flex-wrap items-end gap-2.5 rounded-xl border border-[#1e2028] bg-[#111217] p-3.5"
          >
            <div
              id="music-school-payroll-reports-annual-year-wrap"
              className="music-school-payroll-reports__annual-year-wrap"
            >
              <Label
                id="music-school-payroll-reports-annual-year-label"
                htmlFor="music-school-payroll-reports-annual-year"
                className="music-school-payroll-reports__annual-year-label block text-[#9a9cae]"
              >
                ปีภาษี
              </Label>
              <select
                id="music-school-payroll-reports-annual-year"
                value={annualYear}
                onChange={(e) => setAnnualYear(e.target.value)}
                className="music-school-payroll-reports__annual-year mt-1 h-9 rounded-lg border border-[#1e2028] bg-[#16181f] px-2 text-xs text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none lg:text-sm"
              >
                {YEARS.map((year) => (
                  <option
                    key={year}
                    id={`music-school-payroll-reports-annual-year-option-${year}`}
                    className="music-school-payroll-reports__annual-year-option"
                    value={String(year)}
                  >
                    {thaiYear.format(new Date(year, 0, 1))} ({year})
                  </option>
                ))}
              </select>
            </div>
            <p
              id="music-school-payroll-reports-annual-helper"
              className="music-school-payroll-reports__annual-helper flex items-center gap-1.5 pb-2 text-xs text-[#6b6e7f]"
            >
              <i
                id="music-school-payroll-reports-annual-helper-icon"
                className="music-school-payroll-reports__annual-helper-icon ri-information-line"
                aria-hidden="true"
              />
              เปิดใบ 50 ทวิ รายบุคคลเพื่อดูรายการเงินได้ทั้งปีและพิมพ์
            </p>
          </div>

          {annualError && (
            <p
              id="music-school-payroll-reports-annual-error"
              role="alert"
              className="music-school-payroll-reports__annual-error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs text-[#f8285a] lg:text-sm"
            >
              {annualError}
            </p>
          )}

          {annualLoading ? (
            <div
              id="music-school-payroll-reports-annual-loading"
              className="music-school-payroll-reports__annual-loading rounded-xl border border-[#1e2028] bg-[#111217] py-10 text-center text-xs text-[#9a9cae] lg:text-sm"
            >
              กำลังโหลดข้อมูลเงินได้ทั้งปี...
            </div>
          ) : annualRows.length === 0 ? (
            <div
              id="music-school-payroll-reports-annual-empty"
              className="music-school-payroll-reports__annual-empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
            >
              <i
                id="music-school-payroll-reports-annual-empty-icon"
                className="music-school-payroll-reports__annual-empty-icon ri-file-text-line text-3xl text-[#6b6e7f]"
                aria-hidden="true"
              />
              <p
                id="music-school-payroll-reports-annual-empty-text"
                className="music-school-payroll-reports__annual-empty-text mt-2 text-xs font-normal text-[#f5f5f5] lg:text-sm"
              >
                ยังไม่มีข้อมูลเงินได้ทั้งปีของปีภาษีนี้ —
                ต้องมีการจ่ายเงินเดือนในปีนั้นก่อน
              </p>
            </div>
          ) : (
            <div
              id="music-school-payroll-reports-annual-table-wrap"
              className="music-school-payroll-reports__annual-table-wrap overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
            >
              <Table
                id="music-school-payroll-reports-annual-table"
                className="music-school-payroll-reports__annual-table min-w-[900px] border-collapse"
              >
                <TableHeader
                  id="music-school-payroll-reports-annual-thead"
                  className="music-school-payroll-reports__annual-thead"
                >
                  <TableRow
                    id="music-school-payroll-reports-annual-head-row"
                    className="music-school-payroll-reports__annual-head-row hover:bg-transparent"
                  >
                    <TableHead
                      id="music-school-payroll-reports-annual-th-name"
                      className="music-school-payroll-reports__annual-th py-3"
                    >
                      พนักงาน
                    </TableHead>
                    <TableHead
                      id="music-school-payroll-reports-annual-th-taxable"
                      className="music-school-payroll-reports__annual-th-2 py-3 text-right"
                    >
                      เงินได้ 40(1) ทั้งปี
                    </TableHead>
                    <TableHead
                      id="music-school-payroll-reports-annual-th-exempt"
                      className="music-school-payroll-reports__annual-th-3 py-3 text-right"
                    >
                      เงินได้ยกเว้น
                    </TableHead>
                    <TableHead
                      id="music-school-payroll-reports-annual-th-tax"
                      className="music-school-payroll-reports__annual-th-4 py-3 text-right"
                    >
                      ภาษีหักไว้
                    </TableHead>
                    <TableHead
                      id="music-school-payroll-reports-annual-th-ss"
                      className="music-school-payroll-reports__annual-th-5 py-3 text-right"
                    >
                      ประกันสังคม
                    </TableHead>
                    <TableHead
                      id="music-school-payroll-reports-annual-th-months"
                      className="music-school-payroll-reports__annual-th-6 py-3 text-right"
                    >
                      เดือนที่จ่าย
                    </TableHead>
                    <TableHead
                      id="music-school-payroll-reports-annual-th-action"
                      className="music-school-payroll-reports__annual-th-7 py-3"
                    >
                      50 ทวิ
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody
                  id="music-school-payroll-reports-annual-tbody"
                  className="music-school-payroll-reports__annual-tbody"
                >
                  {annualRows.map((row) => (
                    <TableRow
                      key={row.employee_id}
                      id={`music-school-payroll-reports-annual-row-${row.employee_id}`}
                      className="music-school-payroll-reports__annual-row"
                    >
                      <TableCell
                        id={`music-school-payroll-reports-annual-cell-name-${row.employee_id}`}
                        className="music-school-payroll-reports__annual-cell whitespace-nowrap font-normal text-[#f5f5f5]"
                      >
                        {row.employee_name}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-reports-annual-cell-taxable-${row.employee_id}`}
                        className="music-school-payroll-reports__annual-cell-2 text-right tabular-nums whitespace-nowrap text-[#9a9cae]"
                      >
                        {amountLabel(row.taxable_income)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-reports-annual-cell-exempt-${row.employee_id}`}
                        className="music-school-payroll-reports__annual-cell-3 text-right tabular-nums whitespace-nowrap text-[#9a9cae]"
                      >
                        {amountLabel(row.exempt_income)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-reports-annual-cell-tax-${row.employee_id}`}
                        className="music-school-payroll-reports__annual-cell-4 text-right tabular-nums whitespace-nowrap text-[#9a9cae]"
                      >
                        {amountLabel(row.tax_paid)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-reports-annual-cell-ss-${row.employee_id}`}
                        className="music-school-payroll-reports__annual-cell-5 text-right tabular-nums whitespace-nowrap text-[#9a9cae]"
                      >
                        {amountLabel(row.ss_employee)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-reports-annual-cell-months-${row.employee_id}`}
                        className="music-school-payroll-reports__annual-cell-6 text-right tabular-nums whitespace-nowrap text-[#9a9cae]"
                      >
                        {row.months_paid} เดือน
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-reports-annual-cell-action-${row.employee_id}`}
                        className="music-school-payroll-reports__annual-cell-7 whitespace-nowrap"
                      >
                        <Button
                          id={`music-school-payroll-reports-annual-open-btn-${row.employee_id}`}
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setAnnualSheet(row)}
                          className="music-school-payroll-reports__annual-open-btn h-7 gap-1 border-[#1e2028] px-2.5 text-xs text-[#9a9cae] lg:text-sm"
                        >
                          <i
                            id={`music-school-payroll-reports-annual-open-icon-${row.employee_id}`}
                            className="music-school-payroll-reports__annual-open-icon ri-file-text-line"
                            aria-hidden="true"
                          />
                          เปิดใบ 50 ทวิ
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}

      <Modal
        open={annualSheet !== null}
        title={`ใบ 50 ทวิ — ${annualSheet?.employee_name ?? ""}`}
        onClose={() => setAnnualSheet(null)}
        maxWidthClass="max-w-2xl"
      >
        <div
          id="music-school-payroll-reports-annual-sheet"
          className="music-school-payroll-reports__annual-sheet space-y-4"
        >
          {annualSheet && (
            <PaySlipSheet
              mode="withholding"
              annual={annualSheet}
              periodLabel={`รอบปีภาษี ${thaiYear.format(
                new Date(Number(annualYear), 0, 1)
              )}`}
            />
          )}
          <div
            id="music-school-payroll-reports-annual-sheet-actions"
            className="music-school-payroll-reports__annual-sheet-actions flex justify-end gap-2 border-t border-[#1e2028] pt-4"
          >
            <Button
              id="music-school-payroll-reports-annual-sheet-close-btn"
              type="button"
              variant="outline"
              onClick={() => setAnnualSheet(null)}
              className="music-school-payroll-reports__annual-sheet-close-btn h-9 border-[#1e2028] text-[#9a9cae]"
            >
              ปิด
            </Button>
            <Button
              id="music-school-payroll-reports-annual-sheet-print-btn"
              type="button"
              onClick={() => window.print()}
              className="music-school-payroll-reports__annual-sheet-print-btn h-9 gap-1.5"
            >
              <i
                id="music-school-payroll-reports-annual-sheet-print-icon"
                className="music-school-payroll-reports__annual-sheet-print-icon ri-printer-line"
                aria-hidden="true"
              />
              พิมพ์
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
