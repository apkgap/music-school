"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PageSkeleton from "@/components/PageSkeleton";
import Pagination from "@/components/Pagination";
import Modal from "@/components/Modal";
import DatePicker from "@/components/ui/DatePicker";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import SearchableSelect from "@/components/ui/SearchableSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  fetchTeacherPayouts,
  fetchTeacherPayoutWithholding,
  generateTeacherPayouts,
  updateTeacherPayout,
  voidTeacherPayout,
} from "@/lib/api";
import type {
  PayoutListResult,
  PayoutStatus,
  TeacherPayout,
  TeacherWithholdingRow,
  User,
} from "@/types/models";

const thaiDate = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

const amountLabel = (amount: number): string =>
  `฿${amount.toLocaleString("th-TH")}`;

const PAYOUT_STATUS: Record<
  PayoutStatus,
  { label: string; className: string }
> = {
  pending: {
    label: "รอจ่าย",
    className: "border-transparent bg-[#f6c000]/15 text-[#f6c000]",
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

function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// lastMonthWindow returns [first, last] day of the previous calendar month.
function lastMonthWindow(): [string, string] {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const last = new Date(now.getFullYear(), now.getMonth(), 0);
  return [isoDate(first), isoDate(last)];
}

interface TeacherPayoutSectionProps {
  teachers: User[];
  canManage: boolean;
}

export default function TeacherPayoutSection({
  teachers,
  canManage,
}: TeacherPayoutSectionProps) {
  const { confirm, notify } = useConfirm();
  const [payouts, setPayouts] = useState<PayoutListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [teacherFilter, setTeacherFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  const [genFrom, genToDefaults] = useMemo(lastMonthWindow, []);
  const [generateFrom, setGenerateFrom] = useState(genFrom);
  const [generateTo, setGenerateTo] = useState(genToDefaults);
  const [generateRate, setGenerateRate] = useState("450");

  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRate, setEditRate] = useState("");
  const [editTaxRate, setEditTaxRate] = useState("");
  const [generating, setGenerating] = useState(false);
  const [whtOpen, setWhtOpen] = useState(false);
  const [whtPeriod, setWhtPeriod] = useState(genFrom.slice(0, 7));
  const [whtRows, setWhtRows] = useState<TeacherWithholdingRow[]>([]);
  const [whtLoading, setWhtLoading] = useState(false);
  const requestRef = useRef(0);

  const loadPayouts = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchTeacherPayouts({
        teacher_id: teacherFilter === "all" ? undefined : teacherFilter,
        status: statusFilter === "all" ? undefined : statusFilter,
        from: fromDate || undefined,
        to: toDate || undefined,
        page: currentPage,
        limit: pageSize,
      });
      if (request === requestRef.current) setPayouts(result);
    } catch (err) {
      if (request === requestRef.current) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถโหลดรายการค่าตอบแทนได้"
        );
      }
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [teacherFilter, statusFilter, fromDate, toDate, currentPage, pageSize]);

  useEffect(() => {
    void loadPayouts();
  }, [loadPayouts]);

  useEffect(() => {
    setCurrentPage(1);
  }, [teacherFilter, statusFilter, fromDate, toDate]);

  const items = payouts?.items ?? [];
  const totalExpense = payouts?.total ?? 0;

  const handleGenerate = async () => {
    if (!generateFrom || !generateTo) {
      setError("กรุณาระบุช่วงเวลาที่ต้องการคำนวณ");
      return;
    }
    const rate = Number(generateRate);
    if (Number.isNaN(rate) || rate < 0) {
      setError("อัตราต่อครั้งต้องเป็นตัวเลขที่ไม่ติดลบ");
      return;
    }
    const ok = await confirm({
      title: "คำนวณค่าตอบแทนจากเช็กชื่อ",
      description: `ช่วง ${thaiDate.format(new Date(generateFrom))} - ${thaiDate.format(new Date(generateTo))} นับเฉพาะมาเรียน/มาสาย อัตราเริ่มต้น ${amountLabel(rate)}/ครั้ง รายการที่จ่ายแล้วจะถูกข้าม`,
      confirmText: "คำนวณ",
    });
    if (!ok) return;
    setGenerating(true);
    setError(null);
    try {
      const created = await generateTeacherPayouts({
        from: generateFrom,
        to: generateTo,
        default_rate: rate,
      });
      setCurrentPage(1);
      await loadPayouts();
      await notify({
        tone: "success",
        title: "สร้างร่างค่าตอบแทนสำเร็จ",
        description: `สร้าง/ปรับร่างค่าตอบแทนแล้ว ${created.length} รายการ (สถานะรอจ่าย)`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "คำนวณค่าตอบแทนไม่สำเร็จ");
    } finally {
      setGenerating(false);
    }
  };

  const handleStartEdit = (payout: TeacherPayout) => {
    setEditingId(payout.id);
    setEditRate(String(payout.rate_per_session));
    setEditTaxRate(String(payout.tax_rate ?? 3));
  };

  const handleSaveRate = async (payout: TeacherPayout) => {
    const rate = Number(editRate);
    if (Number.isNaN(rate) || rate < 0) {
      setError("อัตราต่อครั้งต้องเป็นตัวเลขที่ไม่ติดลบ");
      return;
    }
    const taxRate = Number(editTaxRate);
    if (Number.isNaN(taxRate) || taxRate < 0 || taxRate > 30) {
      setError("อัตราภาษีหัก ณ ที่จ่ายต้องอยู่ระหว่าง 0–30%");
      return;
    }
    setBusyId(payout.id);
    setError(null);
    try {
      await updateTeacherPayout(payout.id, {
        rate_per_session: rate,
        tax_rate: taxRate,
      });
      setEditingId(null);
      await loadPayouts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "แก้ไขอัตราไม่สำเร็จ");
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkPaid = async (payout: TeacherPayout) => {
    const ok = await confirm({
      title: "ยืนยันจ่ายค่าตอบแทน",
      description: `จ่ายค่าตอบแทนให้ ${payout.teacher_name} จำนวน ${amountLabel(payout.amount)} สำหรับช่วง ${thaiDate.format(new Date(payout.period_from))} - ${thaiDate.format(new Date(payout.period_to))} (${payout.sessions_count} ครั้ง × ${amountLabel(payout.rate_per_session)})`,
      confirmText: "จ่าย",
    });
    if (!ok) return;
    setBusyId(payout.id);
    setError(null);
    try {
      await updateTeacherPayout(payout.id, { mark_paid: true });
      await loadPayouts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกการจ่ายไม่สำเร็จ");
    } finally {
      setBusyId(null);
    }
  };

  const handleVoid = async (payout: TeacherPayout) => {
    const ok = await confirm({
      tone: "danger",
      title: "ยกเลิกค่าตอบแทน",
      description: `ยืนยันการยกเลิกค่าตอบแทนของ ${payout.teacher_name} (${amountLabel(payout.amount)}) ใช่หรือไม่?`,
      confirmText: "ยกเลิก",
    });
    if (!ok) return;
    setBusyId(payout.id);
    setError(null);
    try {
      await voidTeacherPayout(payout.id);
      await loadPayouts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ยกเลิกค่าตอบแทนไม่สำเร็จ");
    } finally {
      setBusyId(null);
    }
  };

  const loadWithholding = useCallback(async () => {
    const match = /^(\d{4})-(\d{2})$/.exec(whtPeriod);
    if (!match) return;
    setWhtLoading(true);
    setError(null);
    try {
      const rows = await fetchTeacherPayoutWithholding({
        year: Number(match[1]),
        month: Number(match[2]),
      });
      setWhtRows(rows);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "โหลดข้อมูล ภ.ง.ด.3 ไม่สำเร็จ"
      );
    } finally {
      setWhtLoading(false);
    }
  }, [whtPeriod]);

  useEffect(() => {
    if (whtOpen) void loadWithholding();
  }, [whtOpen, loadWithholding]);

  const handleExportWhtCsv = () => {
    const header = ["ครูผู้สอน", "จำนวนรายการ", "เงินได้ (บาท)", "ภาษีหัก 3% (บาท)", "จ่ายสุทธิ (บาท)"];
    const totals = whtRows.reduce(
      (acc, row) => [acc[0] + row.gross, acc[1] + row.tax, acc[2] + row.net],
      [0, 0, 0]
    );
    const body = whtRows.map((row) => [
      row.teacher_name,
      row.payout_count,
      row.gross.toFixed(2),
      row.tax.toFixed(2),
      row.net.toFixed(2),
    ]);
    body.push(["รวม", whtRows.length, totals[0].toFixed(2), totals[1].toFixed(2), totals[2].toFixed(2)]);
    const csv = [header, ...body]
      .map((cells) =>
        cells
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\r\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.id = "music-school-payout-wht-download-link";
    a.className = "music-school-payout__wht-download-link hidden";
    a.href = url;
    a.download = `music-school-pnd3-${whtPeriod}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && payouts === null) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-payout"
      className="music-school-payout space-y-5"
    >
      {canManage && (
        <div
          id="music-school-payout-generate"
          className="music-school-payout__generate flex flex-col gap-3 rounded-xl border border-[#1e2028] bg-[#111217] p-3.5 xl:flex-row xl:items-end xl:justify-between"
        >
          <div
            id="music-school-payout-generate-fields"
            className="music-school-payout__generate-fields flex flex-wrap items-end gap-2.5"
          >
            <div id="music-school-payout-generate-label-wrap" className="music-school-payout__generate-label-wrap">
              <p
                id="music-school-payout-generate-label"
                className="music-school-payout__generate-label text-xs lg:text-sm font-normal text-[#f5f5f5]"
              >
                คำนวณจากเช็กชื่อ (มาเรียน + มาสาย)
              </p>
              <p
                id="music-school-payout-generate-desc"
                className="music-school-payout__generate-desc mt-0.5 text-xs text-[#6b6e7f]"
              >
                ร่างใหม่จะเป็นสถานะ &quot;รอจ่าย&quot; — รายการที่จ่ายแล้วจะไม่ถูกแก้
              </p>
            </div>
            <DatePicker
              id="music-school-payout-generate-from"
              value={generateFrom}
              onChange={setGenerateFrom}
              placeholder="เริ่มเดือน"
              className="music-school-payout__generate-from min-w-[150px]"
            />
            <i
              id="music-school-payout-generate-arrow"
              className="music-school-payout__generate-arrow ri-arrow-right-line text-sm text-[#6b6e7f]"
              aria-hidden="true"
            />
            <DatePicker
              id="music-school-payout-generate-to"
              value={generateTo}
              onChange={setGenerateTo}
              placeholder="สิ้นสุดเดือน"
              className="music-school-payout__generate-to min-w-[150px]"
            />
            <label
              id="music-school-payout-generate-rate-label"
              htmlFor="music-school-payout-generate-rate"
              className="music-school-payout__generate-rate-label flex items-center gap-1.5 text-xs lg:text-sm text-[#6b6e7f]"
            >
              ฿/ครั้ง
              <Input
                id="music-school-payout-generate-rate"
                type="number"
                min={0}
                value={generateRate}
                onChange={(e) => setGenerateRate(e.target.value)}
                className="music-school-payout__generate-rate-input h-9 w-24 border-[#1e2028] bg-[#16181f] px-2 text-xs lg:text-sm text-[#f5f5f5]"
              />
            </label>
          </div>
          <Button
            id="music-school-payout-generate-btn"
            type="button"
            onClick={() => void handleGenerate()}
            disabled={generating}
            className="music-school-payout__generate-btn h-9 shrink-0 gap-1.5"
          >
            <i
              id="music-school-payout-generate-btn-icon"
              className="music-school-payout__generate-btn-icon ri-calculator-line text-base"
              aria-hidden="true"
            />
            {generating ? "กำลังคำนวณ..." : "คำนวณค่าตอบแทน"}
          </Button>
          <Button
            id="music-school-payout-wht-btn"
            type="button"
            variant="outline"
            onClick={() => setWhtOpen(true)}
            className="music-school-payout__wht-btn h-9 shrink-0 gap-1.5 border-[#1e2028] bg-[#16181f] text-[#9a9cae] hover:text-[#f5f5f5]"
          >
            <i
              id="music-school-payout-wht-btn-icon"
              className="music-school-payout__wht-btn-icon ri-file-text-line text-base"
              aria-hidden="true"
            />
            ภ.ง.ด.3
          </Button>
        </div>
      )}

      {/* Filters */}
      <div
        id="music-school-payout-filters"
        className="music-school-payout__filters flex flex-col gap-3 rounded-xl border border-[#1e2028] bg-[#111217] p-3.5 xl:flex-row xl:items-center"
      >
        <div
          id="music-school-payout-filter-group"
          className="music-school-payout__filter-group flex flex-1 flex-wrap items-center gap-2.5"
        >
          <SearchableSelect
            id="music-school-payout-teacher-filter"
            value={teacherFilter}
            options={teachers.map((t) => ({
              value: t.id,
              label: t.full_name,
              sublabel: t.email,
            }))}
            allValue="all"
            placeholder="ครูทุกคน"
            searchPlaceholder="ค้นหาชื่อครู..."
            emptyText="ไม่พบครูที่ตรงกับคำค้นหา"
            onChange={(val) => setTeacherFilter(val)}
            className="min-w-[calc(50%-0.375rem)] flex-1 sm:min-w-0 sm:flex-none"
            triggerClassName="h-9 w-full sm:w-auto sm:min-w-[170px]"
          />

          <select
            id="music-school-payout-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="music-school-payout__status-filter h-9 rounded-lg border border-[#1e2028] bg-[#16181f] px-2 text-xs lg:text-sm text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none"
          >
            <option
              id="music-school-payout-status-all"
              className="music-school-payout__status-option"
              value="all"
            >
              ทุกสถานะ
            </option>
            <option
              id="music-school-payout-status-pending"
              className="music-school-payout__status-option"
              value="pending"
            >
              รอจ่าย
            </option>
            <option
              id="music-school-payout-status-paid"
              className="music-school-payout__status-option"
              value="paid"
            >
              จ่ายแล้ว
            </option>
            <option
              id="music-school-payout-status-voided"
              className="music-school-payout__status-option"
              value="voided"
            >
              ยกเลิก
            </option>
          </select>

          <DatePicker
            id="music-school-payout-from"
            value={fromDate}
            onChange={setFromDate}
            allowClear
            placeholder="ช่วงเวลาตั้งแต่วันที่"
            className="music-school-payout__period-from min-w-[160px] flex-1 sm:flex-none"
          />
          <i
            id="music-school-payout-period-arrow"
            className="music-school-payout__period-arrow ri-arrow-right-line text-xs lg:text-sm text-[#6b6e7f]"
            aria-hidden="true"
          />
          <DatePicker
            id="music-school-payout-to"
            value={toDate}
            onChange={setToDate}
            allowClear
            placeholder="ถึงวันที่"
            className="music-school-payout__period-to min-w-[160px] flex-1 sm:flex-none"
          />

          {(teacherFilter !== "all" ||
            statusFilter !== "all" ||
            fromDate !== "" ||
            toDate !== "") && (
            <Button
              id="music-school-payout-reset"
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setTeacherFilter("all");
                setStatusFilter("all");
                setFromDate("");
                setToDate("");
              }}
              className="music-school-payout__reset h-8 px-2.5 text-xs lg:text-sm text-[#9a9cae]"
            >
              <i
                id="music-school-payout-reset-icon"
                className="music-school-payout__reset-icon ri-refresh-line text-xs lg:text-sm"
                aria-hidden="true"
              />
              รีเซ็ต
            </Button>
          )}
        </div>
      </div>

      {error && (
        <p
          id="music-school-payout-error"
          role="alert"
          className="music-school-payout__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
        >
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <div
          id="music-school-payout-empty"
          className="music-school-payout__empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-payout-empty-icon"
            className="music-school-payout__empty-icon ri-hand-coins-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p
            id="music-school-payout-empty-text"
            className="music-school-payout__empty-text mt-2 text-xs font-normal text-[#f5f5f5] lg:text-sm"
          >
            {loading
              ? "กำลังโหลดรายการค่าตอบแทน..."
              : "ยังไม่มีรายการค่าตอบแทน — ใช้ปุ่มคำนวณด้านบนเพื่อร่างจากข้อมูลเช็กชื่อ"}
          </p>
        </div>
      ) : (
        <div
          id="music-school-payout-table-wrap"
          className="music-school-payout__table-wrap overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <Table
            id="music-school-payout-table"
            className="music-school-payout__table min-w-[860px] border-collapse"
          >
            <TableHeader
              id="music-school-payout-thead"
              className="music-school-payout__thead"
            >
              <TableRow
                id="music-school-payout-head-row"
                className="music-school-payout__head-row hover:bg-transparent"
              >
                <TableHead id="music-school-payout-th-teacher" className="music-school-payout__th py-3">
                  ครูผู้สอน
                </TableHead>
                <TableHead id="music-school-payout-th-period" className="music-school-payout__th-2 py-3">
                  ช่วงเวลา
                </TableHead>
                <TableHead id="music-school-payout-th-sessions" className="music-school-payout__th-3 py-3">
                  จำนวนครั้ง
                </TableHead>
                <TableHead id="music-school-payout-th-rate" className="music-school-payout__th-4 py-3">
                  อัตรา/ครั้ง
                </TableHead>
                <TableHead id="music-school-payout-th-amount" className="music-school-payout__th-5 py-3">
                  ยอดก่อนหัก
                </TableHead>
                <TableHead id="music-school-payout-th-tax" className="music-school-payout__th-8 py-3">
                  หัก ณ ที่จ่าย
                </TableHead>
                <TableHead id="music-school-payout-th-net" className="music-school-payout__th-9 py-3">
                  สุทธิ
                </TableHead>
                <TableHead id="music-school-payout-th-status" className="music-school-payout__th-6 py-3">
                  สถานะ
                </TableHead>
                <TableHead id="music-school-payout-th-actions" className="music-school-payout__th-7 py-3">
                  จัดการ
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              id="music-school-payout-tbody"
              className="music-school-payout__tbody"
            >
              {items.map((payout, _idx) => {
                const statusMeta =
                  PAYOUT_STATUS[payout.status as PayoutStatus] ??
                  PAYOUT_STATUS.pending;
                return (
                  <TableRow
                    key={payout.id}
                    id={`music-school-payout-row-${payout.id}`}
                    className="music-school-payout__row"
                  >
                    <TableCell
                      id={`music-school-payout-cell-teacher-${_idx}`}
                      className="music-school-payout__cell whitespace-nowrap font-normal text-[#f5f5f5]"
                    >
                      {payout.teacher_name}
                    </TableCell>
                    <TableCell
                      id={`music-school-payout-cell-period-${_idx}`}
                      className="music-school-payout__cell-2 whitespace-nowrap text-xs lg:text-sm text-[#9a9cae]"
                    >
                      {thaiDate.format(new Date(payout.period_from))} –{" "}
                      {thaiDate.format(new Date(payout.period_to))}
                    </TableCell>
                    <TableCell
                      id={`music-school-payout-cell-sessions-${_idx}`}
                      className="music-school-payout__cell-3 tabular-nums whitespace-nowrap text-[#9a9cae]"
                    >
                      {payout.sessions_count} ครั้ง
                    </TableCell>
                    <TableCell
                      id={`music-school-payout-cell-rate-${_idx}`}
                      className="music-school-payout__cell-4 whitespace-nowrap"
                    >
                      {editingId === payout.id ? (
                        <div
                          id={`music-school-payout-rate-edit-${payout.id}`}
                          className="music-school-payout__rate-edit flex items-center gap-1.5"
                        >
                          <Input
                            id={`music-school-payout-rate-input-${payout.id}`}
                            type="number"
                            min={0}
                            value={editRate}
                            onChange={(e) => setEditRate(e.target.value)}
                            className="music-school-payout__rate-input h-8 w-24 border-[#1e2028] bg-[#16181f] px-2 text-xs text-[#f5f5f5]"
                          />
                          <Input
                            id={`music-school-payout-tax-input-${payout.id}`}
                            type="number"
                            min={0}
                            max={30}
                            step="0.5"
                            value={editTaxRate}
                            onChange={(e) => setEditTaxRate(e.target.value)}
                            title="อัตราภาษีหัก ณ ที่จ่าย %"
                            className="music-school-payout__tax-input h-8 w-16 border-[#1e2028] bg-[#16181f] px-2 text-xs text-[#f5f5f5]"
                          />
                          <Button
                            id={`music-school-payout-rate-save-${payout.id}`}
                            type="button"
                            size="sm"
                            disabled={busyId === payout.id}
                            onClick={() => void handleSaveRate(payout)}
                            className="music-school-payout__rate-save h-8 px-2 text-xs"
                          >
                            บันทึก
                          </Button>
                          <Button
                            id={`music-school-payout-rate-cancel-${payout.id}`}
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingId(null)}
                            className="music-school-payout__rate-cancel h-8 px-1.5 text-xs text-[#9a9cae]"
                          >
                            ปิด
                          </Button>
                        </div>
                      ) : (
                        <span
                          id={`music-school-payout-rate-text-${_idx}`}
                          className="music-school-payout__rate-text tabular-nums text-[#9a9cae]"
                        >
                          {amountLabel(payout.rate_per_session)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell
                      id={`music-school-payout-cell-amount-${_idx}`}
                      className="music-school-payout__cell-5 tabular-nums whitespace-nowrap font-normal text-[#f5f5f5]"
                    >
                      {amountLabel(payout.amount)}
                    </TableCell>
                    <TableCell
                      id={`music-school-payout-cell-tax-${_idx}`}
                      className="music-school-payout__cell-8 tabular-nums whitespace-nowrap text-[#f6c000]"
                    >
                      {payout.status === "voided"
                        ? "-"
                        : `${amountLabel(payout.tax_amount)} (${payout.tax_rate}%)`}
                    </TableCell>
                    <TableCell
                      id={`music-school-payout-cell-net-${_idx}`}
                      className="music-school-payout__cell-9 tabular-nums whitespace-nowrap font-normal text-[#17c653]"
                    >
                      {payout.status === "voided" ? "-" : amountLabel(payout.net_amount)}
                    </TableCell>
                    <TableCell
                      id={`music-school-payout-cell-status-${_idx}`}
                      className="music-school-payout__cell-6 whitespace-nowrap"
                    >
                      <Badge
                        id={`music-school-payout-status-badge-${payout.id}`}
                        variant="secondary"
                        className={`music-school-payout__status-badge ${statusMeta.className}`}
                        title={
                          payout.paid_at
                            ? `จ่ายเมื่อ ${thaiDate.format(new Date(payout.paid_at))}`
                            : undefined
                        }
                      >
                        {statusMeta.label}
                      </Badge>
                      {payout.note && (
                        <p
                          id={`music-school-payout-note-${_idx}`}
                          className="music-school-payout__note mt-1 max-w-[220px] truncate text-xs text-[#6b6e7f]"
                          title={payout.note}
                        >
                          {payout.note}
                        </p>
                      )}
                    </TableCell>
                    <TableCell
                      id={`music-school-payout-cell-actions-${_idx}`}
                      className="music-school-payout__cell-7 whitespace-nowrap"
                    >
                      {canManage && payout.status === "pending" && (
                        <div
                          id={`music-school-payout-actions-${payout.id}`}
                          className="music-school-payout__actions flex items-center gap-1.5"
                        >
                          <Button
                            id={`music-school-payout-pay-btn-${payout.id}`}
                            type="button"
                            size="sm"
                            disabled={busyId === payout.id}
                            onClick={() => void handleMarkPaid(payout)}
                            className="music-school-payout__pay-btn h-7 gap-1 bg-[#17c653]/15 px-2.5 text-xs text-[#17c653] hover:bg-[#17c653]/25 hover:text-[#17c653] lg:text-sm"
                          >
                            <i
                              id={`music-school-payout-pay-icon-${payout.id}`}
                              className="music-school-payout__pay-icon ri-check-double-line"
                              aria-hidden="true"
                            />
                            จ่าย
                          </Button>
                          <Button
                            id={`music-school-payout-edit-btn-${payout.id}`}
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleStartEdit(payout)}
                            className="music-school-payout__edit-btn h-7 gap-1 border-[#1e2028] px-2.5 text-xs text-[#9a9cae] lg:text-sm"
                          >
                            <i
                              id={`music-school-payout-edit-icon-${payout.id}`}
                              className="music-school-payout__edit-icon ri-edit-2-line"
                              aria-hidden="true"
                            />
                            แก้ราคา
                          </Button>
                          <Button
                            id={`music-school-payout-void-btn-${payout.id}`}
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyId === payout.id}
                            onClick={() => void handleVoid(payout)}
                            className="music-school-payout__void-btn h-7 gap-1 border-[#f8285a]/40 px-2.5 text-xs text-[#f8285a] hover:bg-[#f8285a]/10 hover:text-[#f8285a] lg:text-sm"
                          >
                            ยกเลิก
                          </Button>
                        </div>
                      )}
                      {payout.status === "paid" && (
                        <span
                          id={`music-school-payout-paid-note-${_idx}`}
                          className="music-school-payout__paid-note text-xs text-[#6b6e7f] lg:text-sm"
                        >
                          จ่ายแล้ว{" "}
                          {payout.paid_at
                            ? thaiDate.format(new Date(payout.paid_at))
                            : ""}
                        </span>
                      )}
                      {payout.status === "voided" && (
                        <span
                          id={`music-school-payout-voided-note-${_idx}`}
                          className="music-school-payout__voided-note text-xs text-[#6b6e7f] lg:text-sm"
                        >
                          ยกเลิกแล้ว
                        </span>
                      )}
                      {!canManage && payout.status === "pending" && (
                        <span
                          id={`music-school-payout-pending-note-${_idx}`}
                          className="music-school-payout__pending-note text-xs text-[#6b6e7f] lg:text-sm"
                        >
                          รอผู้ดูแลระบบจ่าย
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {payouts !== null && items.length > 0 && (
        <div
          id="music-school-payout-footer"
          className="music-school-payout__footer space-y-3"
        >
          <p
            id="music-school-payout-footer-total"
            className="music-school-payout__footer-total text-xs lg:text-sm text-[#9a9cae]"
          >
            ค่าตอบแทนรวม (ไม่นับรายการยกเลิก):{" "}
            <span
              id="music-school-payout-footer-total-value"
              className="music-school-payout__footer-total-value font-normal text-[#f8285a]"
            >
              {amountLabel(totalExpense)}
            </span>
          </p>
          <Pagination
            idPrefix="music-school-payout"
            currentPage={currentPage}
            totalItems={payouts.count}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </div>
      )}

      <Modal
        open={whtOpen}
        title="ภ.ง.ด.3 — สรุปภาษีหัก ณ ที่จ่ายค่าตอบแทนครู"
        onClose={() => setWhtOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <div
          id="music-school-payout-wht-body"
          className="music-school-payout__wht-body space-y-4"
        >
          <div
            id="music-school-payout-wht-toolbar"
            className="music-school-payout__wht-toolbar flex flex-wrap items-center gap-2.5"
          >
            <label
              id="music-school-payout-wht-period-label"
              htmlFor="music-school-payout-wht-period"
              className="music-school-payout__wht-period-label flex items-center gap-2 text-xs lg:text-sm text-[#9a9cae]"
            >
              เดือนภาษี
              <input
                id="music-school-payout-wht-period"
                type="month"
                value={whtPeriod}
                onChange={(e) => setWhtPeriod(e.target.value)}
                className="music-school-payout__wht-period-input h-9 rounded-lg border border-[#1e2028] bg-[#16181f] px-2 text-xs lg:text-sm text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none"
              />
            </label>
            <Button
              id="music-school-payout-wht-csv-btn"
              type="button"
              size="sm"
              variant="outline"
              disabled={whtRows.length === 0}
              onClick={handleExportWhtCsv}
              className="music-school-payout__wht-csv-btn h-9 gap-1.5 border-[#1e2028] bg-[#16181f] text-[#9a9cae] hover:text-[#f5f5f5]"
            >
              <i
                id="music-school-payout-wht-csv-icon"
                className="music-school-payout__wht-csv-icon ri-download-2-line text-base"
                aria-hidden="true"
              />
              CSV
            </Button>
            <p
              id="music-school-payout-wht-note"
              className="music-school-payout__wht-note text-xs text-[#6b6e7f]"
            >
              นับรายการที่ช่วงค่าตอบแทนสิ้นสุดในเดือนที่เลือก (ยกเว้นรายการยกเลิก) — ยื่นภายใน 7 ของเดือนถัดไป (ออนไลน์ 15)
            </p>
          </div>
          {whtLoading ? (
            <p
              id="music-school-payout-wht-loading"
              className="music-school-payout__wht-loading text-xs lg:text-sm text-[#9a9cae]"
            >
              กำลังโหลดข้อมูล...
            </p>
          ) : whtRows.length === 0 ? (
            <p
              id="music-school-payout-wht-empty"
              className="music-school-payout__wht-empty text-xs lg:text-sm text-[#9a9cae]"
            >
              ไม่มีรายการค่าตอบแทนในเดือนนี้
            </p>
          ) : (
            <div
              id="music-school-payout-wht-table-wrap"
              className="music-school-payout__wht-table-wrap overflow-x-auto rounded-xl border border-[#1e2028]"
            >
              <Table
                id="music-school-payout-wht-table"
                className="music-school-payout__wht-table min-w-[520px] border-collapse"
              >
                <TableHeader
                  id="music-school-payout-wht-thead"
                  className="music-school-payout__wht-thead"
                >
                  <TableRow
                    id="music-school-payout-wht-head-row"
                    className="music-school-payout__wht-head-row hover:bg-transparent"
                  >
                    <TableHead id="music-school-payout-wht-th-teacher" className="music-school-payout__wht-th py-3">
                      ครูผู้สอน
                    </TableHead>
                    <TableHead id="music-school-payout-wht-th-income" className="music-school-payout__wht-th-2 py-3">
                      เงินได้
                    </TableHead>
                    <TableHead id="music-school-payout-wht-th-tax" className="music-school-payout__wht-th-3 py-3">
                      ภาษีที่หัก
                    </TableHead>
                    <TableHead id="music-school-payout-wht-th-net" className="music-school-payout__wht-th-4 py-3">
                      จ่ายสุทธิ
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody
                  id="music-school-payout-wht-tbody"
                  className="music-school-payout__wht-tbody"
                >
                  {whtRows.map((row) => (
                    <TableRow
                      key={row.teacher_id}
                      id={`music-school-payout-wht-row-${row.teacher_id}`}
                      className="music-school-payout__wht-row"
                    >
                      <TableCell
                        id={`music-school-payout-wht-cell-teacher-${row.teacher_id}`}
                        className="music-school-payout__wht-cell font-normal text-[#f5f5f5]"
                      >
                        {row.teacher_name}
                        <span
                          id={`music-school-payout-wht-count-${row.teacher_id}`}
                          className="music-school-payout__wht-count ml-1.5 text-xs text-[#6b6e7f]"
                        >
                          {row.payout_count} รายการ
                        </span>
                      </TableCell>
                      <TableCell
                        id={`music-school-payout-wht-cell-income-${row.teacher_id}`}
                        className="music-school-payout__wht-cell-2 tabular-nums text-[#9a9cae]"
                      >
                        {amountLabel(row.gross)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payout-wht-cell-tax-${row.teacher_id}`}
                        className="music-school-payout__wht-cell-3 tabular-nums text-[#f6c000]"
                      >
                        {amountLabel(row.tax)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payout-wht-cell-net-${row.teacher_id}`}
                        className="music-school-payout__wht-cell-4 tabular-nums text-[#17c653]"
                      >
                        {amountLabel(row.net)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
