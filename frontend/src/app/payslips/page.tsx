"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Modal from "@/components/Modal";
import PageSkeleton from "@/components/PageSkeleton";
import Pagination from "@/components/Pagination";
import PaySlipSheet from "@/components/payroll/PaySlipSheet";
import { Button } from "@/components/ui/button";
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
  ApiRequestError,
  fetchMyAnnualIncome,
  fetchMyPayslips,
} from "@/lib/api";
import type { AnnualIncomeRow, Payslip } from "@/types/models";

const PAGE_SIZE = 12;

const YEARS = [2025, 2026, 2027];

const amountLabel = (amount: number): string =>
  `฿${amount.toLocaleString("th-TH")}`;

const thaiMonthYear = new Intl.DateTimeFormat("th-TH", {
  month: "long",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

const thaiYear = new Intl.DateTimeFormat("th-TH", {
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

const slipYearOf = (slip: Payslip): number => {
  const parsed = new Date(slip.created_at);
  return Number.isNaN(parsed.getTime()) ? 0 : parsed.getFullYear();
};

const slipPeriodLabel = (slip: Payslip): string => {
  const monthIdx = slip.period_index;
  if (monthIdx < 1 || monthIdx > 12) return `ครั้งที่ ${monthIdx}`;
  return thaiMonthYear.format(new Date(slipYearOf(slip), monthIdx - 1, 15));
};

const now = new Date();
const defaultYear = Math.min(
  Math.max(now.getFullYear(), YEARS[0]),
  YEARS[YEARS.length - 1]
);

export default function MyPayslipsPage() {
  const [year, setYear] = useState(String(defaultYear));
  const [slips, setSlips] = useState<Payslip[] | null>(null);
  const [annual, setAnnual] = useState<AnnualIncomeRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [annualLoading, setAnnualLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [sheetSlip, setSheetSlip] = useState<Payslip | null>(null);

  const loadSlips = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchMyPayslips();
      setSlips(
        [...items].sort(
          (a, b) =>
            slipYearOf(b) - slipYearOf(a) || b.period_index - a.period_index
        )
      );
    } catch (err) {
      setSlips([]);
      if (err instanceof ApiRequestError && (err.status === 403 || err.status === 404)) {
        setError(
          "หน้านี้สำหรับพนักงานของโรงเรียน — บัญชีของคุณยังไม่มีข้อมูลสลิปเงินเดือนในระบบ"
        );
      } else {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถโหลดสลิปเงินเดือนได้"
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSlips();
  }, [loadSlips]);

  useEffect(() => {
    let cancelled = false;
    setAnnualLoading(true);
    fetchMyAnnualIncome({ year: Number(year) })
      .then((rows) => {
        if (!cancelled) setAnnual(rows[0] ?? null);
      })
      .catch(() => {
        if (!cancelled) setAnnual(null);
      })
      .finally(() => {
        if (!cancelled) setAnnualLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [year]);

  const yearSlips = useMemo(
    () => (slips ?? []).filter((slip) => slipYearOf(slip) === Number(year)),
    [slips, year]
  );

  const summaryCards = [
    {
      key: "income",
      label: "เงินได้ทั้งปี",
      value: annual?.taxable_income ?? 0,
      icon: "ri-money-dollar-circle-line",
    },
    {
      key: "tax",
      label: "ภาษีหักไว้ทั้งปี",
      value: annual?.tax_paid ?? 0,
      icon: "ri-percent-line",
    },
    {
      key: "ss",
      label: "ประกันสังคมทั้งปี",
      value: annual?.ss_employee ?? 0,
      icon: "ri-shield-check-line",
    },
  ];

  const totalPages = Math.max(1, Math.ceil(yearSlips.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pageItems = yearSlips.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );
  const yearLabel = thaiYear.format(new Date(Number(year), 0, 1));

  if (loading && slips === null) {
    return <PageSkeleton variant="dashboard" />;
  }

  return (
    <div
      id="music-school-mypayslips"
      className="music-school-mypayslips mx-auto max-w-5xl space-y-5"
    >
      <div
        id="music-school-mypayslips-header"
        className="music-school-mypayslips__header flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
      >
        <div
          id="music-school-mypayslips-intro"
          className="music-school-mypayslips__intro"
        >
          <h1
            id="music-school-mypayslips-title"
            className="music-school-mypayslips__title text-xl font-normal text-[#f5f5f5] lg:text-2xl"
          >
            สลิปเงินเดือนของฉัน
          </h1>
          <p
            id="music-school-mypayslips-subtitle"
            className="music-school-mypayslips__subtitle mt-1 text-xs text-[#9a9cae] lg:text-sm"
          >
            ดูยอดรับ-ยอดหักของแต่ละเดือนและสรุปเงินได้ทั้งปี พร้อมพิมพ์สลิปเก็บไว้เป็นหลักฐาน
          </p>
        </div>
        <div
          id="music-school-mypayslips-year-wrap"
          className="music-school-mypayslips__year-wrap"
        >
          <Label
            id="music-school-mypayslips-year-label"
            htmlFor="music-school-mypayslips-year"
            className="music-school-mypayslips__year-label block text-[#9a9cae]"
          >
            ปี
          </Label>
          <select
            id="music-school-mypayslips-year"
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setCurrentPage(1);
            }}
            className="music-school-mypayslips__year mt-1 h-9 rounded-lg border border-[#1e2028] bg-[#16181f] px-2 text-xs text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none lg:text-sm"
          >
            {YEARS.map((option) => (
              <option
                key={option}
                id={`music-school-mypayslips-year-option-${option}`}
                className="music-school-mypayslips__year-option"
                value={String(option)}
              >
                {thaiYear.format(new Date(option, 0, 1))} ({option})
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <p
          id="music-school-mypayslips-error"
          role="alert"
          className="music-school-mypayslips__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs text-[#f8285a] lg:text-sm"
        >
          {error}
        </p>
      )}

      <div
        id="music-school-mypayslips-summary"
        className="music-school-mypayslips__summary grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        {summaryCards.map((card) => (
          <div
            key={card.key}
            id={`music-school-mypayslips-summary-${card.key}`}
            className="music-school-mypayslips__summary-card flex items-center justify-between gap-3 rounded-xl border border-[#1e2028] bg-[#111217] p-4"
          >
            <div
              id={`music-school-mypayslips-summary-info-${card.key}`}
              className="music-school-mypayslips__summary-info"
            >
              <p
                id={`music-school-mypayslips-summary-label-${card.key}`}
                className="music-school-mypayslips__summary-label text-xs text-[#6b6e7f]"
              >
                {card.label} ({yearLabel})
              </p>
              <p
                id={`music-school-mypayslips-summary-value-${card.key}`}
                className="music-school-mypayslips__summary-value mt-1 text-base font-normal tabular-nums text-[#f5f5f5]"
              >
                {annualLoading && annual === null
                  ? "กำลังโหลด..."
                  : amountLabel(card.value)}
              </p>
            </div>
            <i
              id={`music-school-mypayslips-summary-icon-${card.key}`}
              className={`music-school-mypayslips__summary-icon ${card.icon} text-xl text-[#1b84ff]/70`}
              aria-hidden="true"
            />
          </div>
        ))}
      </div>

      {annual && (
        <p
          id="music-school-mypayslips-months-note"
          className="music-school-mypayslips__months-note text-xs text-[#6b6e7f]"
        >
          จ่ายเงินเดือนแล้ว {annual.months_paid} เดือนในปีก่อน ·
          กองทุนสำรองเลี้ยงชีพ {amountLabel(annual.pvd_employee)}
        </p>
      )}

      {yearSlips.length === 0 ? (
        <div
          id="music-school-mypayslips-empty"
          className="music-school-mypayslips__empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-mypayslips-empty-icon"
            className="music-school-mypayslips__empty-icon ri-file-text-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p
            id="music-school-mypayslips-empty-title"
            className="music-school-mypayslips__empty-title mt-2 text-xs font-normal text-[#f5f5f5] lg:text-sm"
          >
            ยังไม่มีสลิปเงินเดือนในปี {yearLabel}
          </p>
          <p
            id="music-school-mypayslips-empty-desc"
            className="music-school-mypayslips__empty-desc mt-1 max-w-md px-4 text-xs text-[#9a9cae]"
          >
            สลิปจะแสดงเมื่อโรงเรียนออกสลิปเงินเดือนให้คุณแล้ว
            หากคุณไม่ได้เป็นพนักงานของโรงเรียน หน้านี้จะยังว่างอยู่
            หรือติดต่อผู้ดูแลระบบเพื่อตรวจสอบข้อมูลการจ้างงาน
          </p>
        </div>
      ) : (
        <div
          id="music-school-mypayslips-table-wrap"
          className="music-school-mypayslips__table-wrap overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <Table
            id="music-school-mypayslips-table"
            className="music-school-mypayslips__table min-w-[520px] border-collapse"
          >
            <TableHeader
              id="music-school-mypayslips-thead"
              className="music-school-mypayslips__thead"
            >
              <TableRow
                id="music-school-mypayslips-head-row"
                className="music-school-mypayslips__head-row hover:bg-transparent"
              >
                <TableHead
                  id="music-school-mypayslips-th-month"
                  className="music-school-mypayslips__th py-3"
                >
                  เดือน
                </TableHead>
                <TableHead
                  id="music-school-mypayslips-th-net"
                  className="music-school-mypayslips__th-2 py-3 text-right"
                >
                  ยอดสุทธิ
                </TableHead>
                <TableHead
                  id="music-school-mypayslips-th-action"
                  className="music-school-mypayslips__th-3 py-3"
                >
                  สลิป
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              id="music-school-mypayslips-tbody"
              className="music-school-mypayslips__tbody"
            >
              {pageItems.map((slip) => (
                <TableRow
                  key={slip.id}
                  id={`music-school-mypayslips-row-${slip.id}`}
                  className="music-school-mypayslips__row"
                >
                  <TableCell
                    id={`music-school-mypayslips-cell-month-${slip.id}`}
                    className="music-school-mypayslips__cell whitespace-nowrap font-normal text-[#f5f5f5]"
                  >
                    {slipPeriodLabel(slip)}
                  </TableCell>
                  <TableCell
                    id={`music-school-mypayslips-cell-net-${slip.id}`}
                    className="music-school-mypayslips__cell-2 text-right tabular-nums whitespace-nowrap text-[#f5f5f5]"
                  >
                    {amountLabel(slip.net_pay)}
                  </TableCell>
                  <TableCell
                    id={`music-school-mypayslips-cell-action-${slip.id}`}
                    className="music-school-mypayslips__cell-3 whitespace-nowrap"
                  >
                    <Button
                      id={`music-school-mypayslips-print-btn-${slip.id}`}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setSheetSlip(slip)}
                      className="music-school-mypayslips__print-btn h-7 gap-1 border-[#1e2028] px-2.5 text-xs text-[#9a9cae] lg:text-sm"
                    >
                      <i
                        id={`music-school-mypayslips-print-icon-${slip.id}`}
                        className="music-school-mypayslips__print-icon ri-printer-line"
                        aria-hidden="true"
                      />
                      พิมพ์
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {yearSlips.length > PAGE_SIZE && (
        <Pagination
          idPrefix="music-school-mypayslips"
          currentPage={safePage}
          totalItems={yearSlips.length}
          pageSize={PAGE_SIZE}
          onPageChange={setCurrentPage}
        />
      )}

      <Modal
        open={sheetSlip !== null}
        title={
          sheetSlip
            ? `สลิปเงินเดือน — ${sheetSlip.employee_name}`
            : "สลิปเงินเดือน"
        }
        onClose={() => setSheetSlip(null)}
        maxWidthClass="max-w-2xl"
      >
        <div
          id="music-school-mypayslips-sheet"
          className="music-school-mypayslips__sheet space-y-4"
        >
          {sheetSlip && (
            <PaySlipSheet
              mode="slip"
              payslip={sheetSlip}
              periodLabel={`งวด ${slipPeriodLabel(sheetSlip)}`}
            />
          )}
          <div
            id="music-school-mypayslips-sheet-actions"
            className="music-school-mypayslips__sheet-actions flex justify-end gap-2 border-t border-[#1e2028] pt-4"
          >
            <Button
              id="music-school-mypayslips-sheet-close-btn"
              type="button"
              variant="outline"
              onClick={() => setSheetSlip(null)}
              className="music-school-mypayslips__sheet-close-btn h-9 border-[#1e2028] text-[#9a9cae]"
            >
              ปิด
            </Button>
            <Button
              id="music-school-mypayslips-sheet-print-btn"
              type="button"
              onClick={() => window.print()}
              className="music-school-mypayslips__sheet-print-btn h-9 gap-1.5"
            >
              <i
                id="music-school-mypayslips-sheet-print-icon"
                className="music-school-mypayslips__sheet-print-icon ri-printer-line"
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
