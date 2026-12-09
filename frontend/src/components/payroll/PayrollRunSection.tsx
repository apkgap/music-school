"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import PageSkeleton from "@/components/PageSkeleton";
import Pagination from "@/components/Pagination";
import PaySlipSheet from "@/components/payroll/PaySlipSheet";
import DatePicker from "@/components/ui/DatePicker";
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
import { Textarea } from "@/components/ui/textarea";
import {
  ApiRequestError,
  createPayrollRun,
  fetchPayrollRun,
  fetchPayrollRuns,
  generatePayrollRun,
  payrollRunAction,
  updatePayslip,
  type PayrollRunAction,
} from "@/lib/api";
import type {
  PayrollRun,
  PayrollRunStatus,
  Payslip,
  UpdatePayslipPayload,
} from "@/types/models";

const PAGE_SIZE = 6;

const thaiDate = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "medium",
  timeZone: "Asia/Bangkok",
});

const thaiMonthYear = new Intl.DateTimeFormat("th-TH", {
  month: "long",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

const amountLabel = (amount: number): string =>
  `฿${amount.toLocaleString("th-TH")}`;

const formatRunDate = (dateText: string): string => {
  const parsed = new Date(`${dateText}T00:00:00+07:00`);
  return Number.isNaN(parsed.getTime()) ? dateText : thaiDate.format(parsed);
};

const periodLabelOf = (year: number, month: number): string =>
  thaiMonthYear.format(new Date(year, month - 1, 15));

const periodLabel = (run: PayrollRun): string =>
  periodLabelOf(run.period_year, run.period_month);

const isoDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const RUN_STATUS: Record<PayrollRunStatus, { label: string; className: string }> = {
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

interface RunActionMeta {
  title: string;
  confirmText: string;
  tone: "primary" | "danger";
  description: (run: PayrollRun) => string;
  doneTitle: string;
  doneDescription: (run: PayrollRun) => string;
}

const RUN_ACTION_META: Record<PayrollRunAction, RunActionMeta> = {
  approve: {
    title: "อนุมัติรอบจ่ายเงิน",
    confirmText: "อนุมัติ",
    tone: "primary",
    description: (run) =>
      `ยืนยันอนุมัติรอบ ${periodLabel(run)} ยอดสุทธิรวม ${amountLabel(run.total_net)} จากพนักงาน ${run.employee_count} คน เพื่อเปลี่ยนเป็นสถานะรอจ่าย`,
    doneTitle: "อนุมัติรอบจ่ายเงินแล้ว",
    doneDescription: (run) => `รอบ ${periodLabel(run)} เปลี่ยนสถานะเป็นรอจ่าย`,
  },
  mark_paid: {
    title: "ทำเครื่องหมายว่าจ่ายแล้ว",
    confirmText: "จ่ายแล้ว",
    tone: "primary",
    description: (run) =>
      `ยืนยันว่าจ่ายเงินเดือนรอบ ${periodLabel(run)} ครบ ${amountLabel(run.total_net)} ให้พนักงาน ${run.employee_count} คนแล้ว รอบจะถูกล็อกและแก้ไขไม่ได้อีก`,
    doneTitle: "บันทึกการจ่ายเงินแล้ว",
    doneDescription: (run) => `รอบ ${periodLabel(run)} เปลี่ยนสถานะเป็นจ่ายแล้ว`,
  },
  void: {
    title: "ยกเลิกรอบจ่ายเงิน",
    confirmText: "ยกเลิก",
    tone: "danger",
    description: (run) =>
      `ยืนยันยกเลิกรอบ ${periodLabel(run)} สลิปทั้งหมดในรอบจะถูกยกเลิกและไม่สามารถแก้ไขได้อีก`,
    doneTitle: "ยกเลิกรอบจ่ายเงินแล้ว",
    doneDescription: (run) => `รอบ ${periodLabel(run)} ถูกเปลี่ยนสถานะเป็นยกเลิก`,
  },
  reopen: {
    title: "เปิดรอบให้แก้ไข",
    confirmText: "เปิดให้แก้ไข",
    tone: "primary",
    description: (run) =>
      `เปิดรอบ ${periodLabel(run)} กลับเป็นสถานะร่าง เพื่อแก้ไขสลิปและคำนวณประกันสังคม PVD และภาษีใหม่`,
    doneTitle: "เปิดรอบให้แก้ไขแล้ว",
    doneDescription: (run) => `รอบ ${periodLabel(run)} กลับสู่สถานะร่างแล้ว`,
  },
};

const CSV_HEADERS = [
  "พนักงาน",
  "ตำแหน่ง",
  "เงินเดือนฐาน",
  "OT",
  "ค่ากะ",
  "คอมมิชชัน",
  "โบนัส",
  "เบี้ยเลี้ยง",
  "รายได้อื่น",
  "ประกันสังคม (ลูกจ้าง)",
  "PVD (ลูกจ้าง)",
  "ภาษีหัก ณ ที่จ่าย",
  "หักอื่น ๆ",
  "ยอดสุทธิ",
];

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

type SlipField =
  | "overtime"
  | "shift_allowance"
  | "commission"
  | "bonus"
  | "per_diem"
  | "other_earnings"
  | "other_deductions";

const SLIP_FIELDS: SlipField[] = [
  "overtime",
  "shift_allowance",
  "commission",
  "bonus",
  "per_diem",
  "other_earnings",
  "other_deductions",
];

type SlipDraft = Record<SlipField, string>;

const draftFromSlip = (slip: Payslip): SlipDraft => ({
  overtime: String(slip.overtime),
  shift_allowance: String(slip.shift_allowance),
  commission: String(slip.commission),
  bonus: String(slip.bonus),
  per_diem: String(slip.per_diem),
  other_earnings: String(slip.other_earnings),
  other_deductions: String(slip.other_deductions),
});

const parseSlipDraft = (draft: SlipDraft): UpdatePayslipPayload | null => {
  const payload: UpdatePayslipPayload = {};
  for (const field of SLIP_FIELDS) {
    const raw = (draft[field] ?? "").trim();
    const value = raw === "" ? 0 : Number(raw);
    if (Number.isNaN(value) || value < 0) return null;
    payload[field] = value;
  }
  return payload;
};

export default function PayrollRunSection() {
  const { confirm, notify } = useConfirm();
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [csvBusyId, setCsvBusyId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [period, setPeriod] = useState("");
  const [payDate, setPayDate] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailRun, setDetailRun] = useState<PayrollRun | null>(null);
  const [detailSlips, setDetailSlips] = useState<Payslip[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [slipDrafts, setSlipDrafts] = useState<Record<string, SlipDraft>>({});
  const [savingSlipId, setSavingSlipId] = useState<string | null>(null);
  const [printSlip, setPrintSlip] = useState<Payslip | null>(null);

  const loadRuns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchPayrollRuns();
      setRuns(
        [...items].sort(
          (a, b) =>
            b.period_year - a.period_year || b.period_month - a.period_month
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถโหลดรอบจ่ายเงินได้"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  const loadDetail = useCallback(async (runId: string) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      const result = await fetchPayrollRun(runId);
      setDetailRun(result.run);
      setDetailSlips(result.payslips);
      const drafts: Record<string, SlipDraft> = {};
      for (const slip of result.payslips) {
        drafts[slip.id] = draftFromSlip(slip);
      }
      setSlipDrafts(drafts);
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : "ไม่สามารถโหลดรายละเอียดรอบจ่ายเงินได้"
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const periodParts = useMemo(() => {
    const matched = /^(\d{4})-(\d{2})$/.exec(period);
    if (!matched) return null;
    const year = Number(matched[1]);
    const month = Number(matched[2]);
    if (month < 1 || month > 12) return null;
    return { year, month, lastDayIso: isoDate(new Date(year, month, 0)) };
  }, [period]);

  const resetCreateForm = () => {
    setPeriod("");
    setPayDate("");
    setNote("");
    setFormError(null);
  };

  const openCreateModal = () => {
    resetCreateForm();
    setCreateOpen(true);
  };

  const closeCreateModal = () => {
    if (submitting) return;
    setCreateOpen(false);
    resetCreateForm();
  };

  const openDetail = (run: PayrollRun) => {
    setDetailRun(run);
    setDetailSlips([]);
    setDetailError(null);
    setDetailOpen(true);
    void loadDetail(run.id);
  };

  const closeDetail = () => {
    if (savingSlipId) return;
    setDetailOpen(false);
    setDetailRun(null);
    setDetailSlips([]);
    setDetailError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!periodParts) {
      setFormError("กรุณาเลือกช่วงเวลาของรอบจ่ายเงิน (เดือนและปี)");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const created = await createPayrollRun({
        period_year: periodParts.year,
        period_month: periodParts.month,
        pay_date: payDate || undefined,
        note: note.trim() || undefined,
      });
      setCreateOpen(false);
      resetCreateForm();
      setCurrentPage(1);
      await loadRuns();
      await notify({
        tone: "success",
        title: "สร้างรอบจ่ายเงินแล้ว",
        description: `รอบ ${periodLabel(created)} ถูกสร้างเป็นสถานะร่าง พร้อมคำนวณสลิปได้ทันที`,
      });
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 409) {
        setFormError(
          "รอบจ่ายเงินของช่วงเวลานี้มีอยู่แล้วในระบบ — เปิดดูรอบเดิมเพื่อแก้ไขหรือคำนวณสลิปต่อ"
        );
      } else {
        setFormError(
          err instanceof Error ? err.message : "สร้างรอบจ่ายเงินไม่สำเร็จ"
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunAction = async (run: PayrollRun, action: PayrollRunAction) => {
    if (busyId) return;
    const meta = RUN_ACTION_META[action];
    const ok = await confirm({
      tone: meta.tone,
      title: meta.title,
      description: meta.description(run),
      confirmText: meta.confirmText,
    });
    if (!ok) return;
    setBusyId(run.id);
    setError(null);
    try {
      await payrollRunAction(run.id, action);
      await loadRuns();
      if (detailOpen && detailRun?.id === run.id) {
        await loadDetail(run.id);
      }
      await notify({
        tone: "success",
        title: meta.doneTitle,
        description: meta.doneDescription(run),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ดำเนินการกับรอบจ่ายเงินไม่สำเร็จ"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleGenerate = async (run: PayrollRun) => {
    if (generatingId) return;
    const ok = await confirm({
      title: "สร้าง/คำนวณสลิปเงินเดือน",
      description: `ระบบจะคำนวณประกันสังคม PVD และภาษีหัก ณ ที่จ่าย (ภ.ง.ด.1) ของรอบ ${periodLabel(run)} จากข้อมูลพนักงานคงที่ และคงค่า OT ค่ากะ คอมมิชชัน โบนัส ที่บันทึกไว้แล้วใช่หรือไม่?`,
      confirmText: "คำนวณ",
    });
    if (!ok) return;
    setGeneratingId(run.id);
    setError(null);
    setDetailError(null);
    try {
      const created = await generatePayrollRun(run.id);
      await loadRuns();
      if (detailOpen && detailRun?.id === run.id) {
        await loadDetail(run.id);
      }
      await notify({
        tone: "success",
        title: "คำนวณสลิปเงินเดือนแล้ว",
        description: `สร้าง/ปรับปรุงสลิปแล้ว ${created.length} รายการ พร้อมยอดประกันสังคม PVD และภาษีคำนวณใหม่`,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "คำนวณสลิปเงินเดือนไม่สำเร็จ";
      if (detailOpen && detailRun?.id === run.id) {
        setDetailError(message);
      } else {
        setError(message);
      }
    } finally {
      setGeneratingId(null);
    }
  };

  const handleExportCsv = async (run: PayrollRun) => {
    if (csvBusyId) return;
    setCsvBusyId(run.id);
    setError(null);
    try {
      const { payslips } = await fetchPayrollRun(run.id);
      if (payslips.length === 0) {
        await notify({
          tone: "info",
          title: "ยังไม่มีสลิปเงินเดือน",
          description: `รอบ ${periodLabel(run)} ยังไม่มีสลิปสำหรับส่งออก CSV — กดสร้าง/คำนวณสลิปก่อน`,
        });
        return;
      }
      const rows: (string | number)[][] = [
        CSV_HEADERS,
        ...payslips.map((slip) => [
          slip.employee_name,
          slip.position_name ?? "-",
          slip.base_salary,
          slip.overtime,
          slip.shift_allowance,
          slip.commission,
          slip.bonus,
          slip.per_diem,
          slip.other_earnings,
          slip.ss_employee,
          slip.pvd_employee,
          slip.tax_amount,
          slip.other_deductions,
          slip.net_pay,
        ]),
      ];
      exportCsv(
        `music-school-payroll-${run.period_year}-${String(run.period_month).padStart(2, "0")}.csv`,
        rows
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ส่งออกไฟล์ CSV ไม่สำเร็จ"
      );
    } finally {
      setCsvBusyId(null);
    }
  };

  const handleDraftChange = (slipId: string, field: SlipField, value: string) => {
    setSlipDrafts((prev) => {
      const draft = prev[slipId];
      if (!draft) return prev;
      return { ...prev, [slipId]: { ...draft, [field]: value } };
    });
  };

  const handleSaveSlip = async (slip: Payslip) => {
    if (!detailRun || savingSlipId) return;
    const draft = slipDrafts[slip.id];
    if (!draft) return;
    const payload = parseSlipDraft(draft);
    if (!payload) {
      setDetailError("ทุกช่องตัวเลขของสลิปต้องเป็นจำนวนที่ไม่ว่างและไม่ติดลบ");
      return;
    }
    setSavingSlipId(slip.id);
    setDetailError(null);
    try {
      await updatePayslip(slip.id, payload);
      await loadDetail(detailRun.id);
      await loadRuns();
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : "บันทึกสลิปเงินเดือนไม่สำเร็จ"
      );
    } finally {
      setSavingSlipId(null);
    }
  };

  const renderSlipInput = (slip: Payslip, field: SlipField) => (
    <Input
      id={`music-school-payroll-run-slip-input-${slip.id}-${field}`}
      type="number"
      min={0}
      value={slipDrafts[slip.id]?.[field] ?? ""}
      onChange={(e) => handleDraftChange(slip.id, field, e.target.value)}
      className="music-school-payroll-run__slip-input h-8 w-24 border-[#1e2028] bg-[#16181f] px-2 text-xs text-[#f5f5f5] tabular-nums"
    />
  );

  const renderSlipValue = (
    slip: Payslip,
    slug: string,
    amount: number,
    field?: SlipField
  ) => {
    if (field && detailRun?.status === "draft") {
      return renderSlipInput(slip, field);
    }
    return (
      <span
        id={`music-school-payroll-run-slip-text-${slip.id}-${slug}`}
        className="music-school-payroll-run__slip-value tabular-nums whitespace-nowrap text-[#9a9cae]"
      >
        {amountLabel(amount)}
      </span>
    );
  };

  const totalPages = Math.max(1, Math.ceil(runs.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pageItems = runs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const isDraftDetail = detailRun?.status === "draft";
  const summaryCards = detailRun
    ? [
        { key: "earnings", label: "รวมรายจ่าย", value: detailRun.total_earnings },
        { key: "tax", label: "หัก ณ ที่จ่าย", value: detailRun.total_tax },
        {
          key: "ss",
          label: "ประกันสังคมสองฝ่าย",
          value: detailRun.ss_employee_total + detailRun.ss_employer_total,
        },
        { key: "cost", label: "นายจ้างจ่ายจริง", value: detailRun.employer_cost },
      ]
    : [];

  if (loading && runs.length === 0) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div id="music-school-payroll-run" className="music-school-payroll-run space-y-4">
      <div
        id="music-school-payroll-run-header"
        className="music-school-payroll-run__header flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
      >
        <div
          id="music-school-payroll-run-intro"
          className="music-school-payroll-run__intro"
        >
          <h2
            id="music-school-payroll-run-title"
            className="music-school-payroll-run__title text-base font-normal text-[#f5f5f5]"
          >
            รอบจ่ายเงินเดือน
          </h2>
          <p
            id="music-school-payroll-run-desc"
            className="music-school-payroll-run__desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
          >
            สร้างรอบรายเดือน คำนวณประกันสังคม PVD และภาษีหัก ณ ที่จ่าย แล้วอนุมัติก่อนจ่ายจริง
          </p>
        </div>
        <Button
          id="music-school-payroll-run-create-btn"
          type="button"
          onClick={openCreateModal}
          className="music-school-payroll-run__create-btn h-9 gap-1.5"
        >
          <i
            id="music-school-payroll-run-create-icon"
            className="music-school-payroll-run__create-icon ri-add-line"
            aria-hidden="true"
          />
          สร้างรอบจ่ายเงิน
        </Button>
      </div>

      {error && (
        <p
          id="music-school-payroll-run-error"
          role="alert"
          className="music-school-payroll-run__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
        >
          {error}
        </p>
      )}

      {runs.length === 0 ? (
        <div
          id="music-school-payroll-run-empty"
          className="music-school-payroll-run__empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-payroll-run-empty-icon"
            className="music-school-payroll-run__empty-icon ri-bank-card-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p
            id="music-school-payroll-run-empty-text"
            className="music-school-payroll-run__empty-text mt-2 text-xs font-normal text-[#f5f5f5] lg:text-sm"
          >
            ยังไม่มีรอบจ่ายเงินเดือน — กด &quot;สร้างรอบจ่ายเงิน&quot; เพื่อเริ่มจากร่างสลิปของเดือนที่ต้องการ
          </p>
        </div>
      ) : (
        <div
          id="music-school-payroll-run-table-wrap"
          className="music-school-payroll-run__table-wrap overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <Table
            id="music-school-payroll-run-table"
            className="music-school-payroll-run__table min-w-[980px] border-collapse"
          >
            <TableHeader
              id="music-school-payroll-run-thead"
              className="music-school-payroll-run__thead"
            >
              <TableRow
                id="music-school-payroll-run-head-row"
                className="music-school-payroll-run__head-row hover:bg-transparent"
              >
                <TableHead id="music-school-payroll-run-th-period" className="music-school-payroll-run__th py-3">
                  ช่วงเวลา
                </TableHead>
                <TableHead id="music-school-payroll-run-th-paydate" className="music-school-payroll-run__th-2 py-3">
                  วันจ่าย
                </TableHead>
                <TableHead id="music-school-payroll-run-th-count" className="music-school-payroll-run__th-3 py-3">
                  จำนวนพนักงาน
                </TableHead>
                <TableHead id="music-school-payroll-run-th-net" className="music-school-payroll-run__th-4 py-3">
                  ยอดรวมจ่าย
                </TableHead>
                <TableHead id="music-school-payroll-run-th-tax" className="music-school-payroll-run__th-5 py-3">
                  ภาษีหัก
                </TableHead>
                <TableHead id="music-school-payroll-run-th-ss" className="music-school-payroll-run__th-6 py-3">
                  ประกันสังคม
                </TableHead>
                <TableHead id="music-school-payroll-run-th-status" className="music-school-payroll-run__th-7 py-3">
                  สถานะ
                </TableHead>
                <TableHead id="music-school-payroll-run-th-actions" className="music-school-payroll-run__th-8 py-3">
                  จัดการ
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              id="music-school-payroll-run-tbody"
              className="music-school-payroll-run__tbody"
            >
              {pageItems.map((run, _idx) => {
                const statusMeta = RUN_STATUS[run.status] ?? RUN_STATUS.draft;
                return (
                  <TableRow
                    key={run.id}
                    id={`music-school-payroll-run-row-${run.id}`}
                    className="music-school-payroll-run__row"
                  >
                    <TableCell
                      id={`music-school-payroll-run-cell-period-${run.id}`}
                      className="music-school-payroll-run__cell whitespace-nowrap font-normal text-[#f5f5f5]"
                    >
                      {periodLabel(run)}
                      {run.note && (
                        <p
                          id={`music-school-payroll-run-note-${_idx}`}
                          className="music-school-payroll-run__note mt-0.5 max-w-[220px] truncate text-xs text-[#6b6e7f]"
                          title={run.note}
                        >
                          {run.note}
                        </p>
                      )}
                    </TableCell>
                    <TableCell
                      id={`music-school-payroll-run-cell-paydate-${run.id}`}
                      className="music-school-payroll-run__cell-2 whitespace-nowrap text-xs lg:text-sm text-[#9a9cae]"
                    >
                      {formatRunDate(run.pay_date)}
                    </TableCell>
                    <TableCell
                      id={`music-school-payroll-run-cell-count-${run.id}`}
                      className="music-school-payroll-run__cell-3 tabular-nums whitespace-nowrap text-[#9a9cae]"
                    >
                      {run.employee_count} คน
                    </TableCell>
                    <TableCell
                      id={`music-school-payroll-run-cell-net-${run.id}`}
                      className="music-school-payroll-run__cell-4 tabular-nums whitespace-nowrap font-normal text-[#f5f5f5]"
                    >
                      {amountLabel(run.total_net)}
                    </TableCell>
                    <TableCell
                      id={`music-school-payroll-run-cell-tax-${run.id}`}
                      className="music-school-payroll-run__cell-5 tabular-nums whitespace-nowrap text-[#9a9cae]"
                    >
                      {amountLabel(run.total_tax)}
                    </TableCell>
                    <TableCell
                      id={`music-school-payroll-run-cell-ss-${run.id}`}
                      className="music-school-payroll-run__cell-6 tabular-nums whitespace-nowrap text-[#9a9cae]"
                    >
                      {amountLabel(run.ss_employee_total + run.ss_employer_total)}
                    </TableCell>
                    <TableCell
                      id={`music-school-payroll-run-cell-status-${run.id}`}
                      className="music-school-payroll-run__cell-7 whitespace-nowrap"
                    >
                      <Badge
                        id={`music-school-payroll-run-status-badge-${run.id}`}
                        variant="secondary"
                        className={`music-school-payroll-run__status-badge ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </Badge>
                    </TableCell>
                    <TableCell
                      id={`music-school-payroll-run-cell-actions-${run.id}`}
                      className="music-school-payroll-run__cell-8 whitespace-nowrap"
                    >
                      <div
                        id={`music-school-payroll-run-actions-${run.id}`}
                        className="music-school-payroll-run__actions flex flex-wrap items-center gap-1.5"
                      >
                        <Button
                          id={`music-school-payroll-run-detail-btn-${run.id}`}
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openDetail(run)}
                          className="music-school-payroll-run__detail-btn h-7 gap-1 border-[#1e2028] px-2.5 text-xs text-[#9a9cae] lg:text-sm"
                        >
                          <i
                            id={`music-school-payroll-run-detail-icon-${run.id}`}
                            className="music-school-payroll-run__detail-icon ri-file-list-3-line"
                            aria-hidden="true"
                          />
                          เปิดดูรายละเอียด
                        </Button>
                        <Button
                          id={`music-school-payroll-run-csv-btn-${run.id}`}
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={csvBusyId === run.id}
                          onClick={() => void handleExportCsv(run)}
                          className="music-school-payroll-run__csv-btn h-7 gap-1 px-2.5 text-xs text-[#9a9cae] lg:text-sm"
                        >
                          <i
                            id={`music-school-payroll-run-csv-icon-${run.id}`}
                            className="music-school-payroll-run__csv-icon ri-download-line"
                            aria-hidden="true"
                          />
                          {csvBusyId === run.id ? "กำลังส่งออก..." : "CSV"}
                        </Button>
                        {run.status === "draft" && (
                          <>
                            <Button
                              id={`music-school-payroll-run-generate-btn-${run.id}`}
                              type="button"
                              size="sm"
                              disabled={generatingId === run.id || busyId === run.id}
                              onClick={() => void handleGenerate(run)}
                              className="music-school-payroll-run__generate-btn h-7 gap-1 bg-[#1b84ff]/15 px-2.5 text-xs text-[#1b84ff] hover:bg-[#1b84ff]/25 hover:text-[#1b84ff] lg:text-sm"
                            >
                              <i
                                id={`music-school-payroll-run-generate-icon-${run.id}`}
                                className="music-school-payroll-run__generate-icon ri-calculator-line"
                                aria-hidden="true"
                              />
                              {generatingId === run.id ? "กำลังคำนวณ..." : "สร้าง/คำนวณสลิป"}
                            </Button>
                            <Button
                              id={`music-school-payroll-run-approve-btn-${run.id}`}
                              type="button"
                              size="sm"
                              disabled={busyId === run.id}
                              onClick={() => void handleRunAction(run, "approve")}
                              className="music-school-payroll-run__approve-btn h-7 gap-1 bg-[#17c653]/15 px-2.5 text-xs text-[#17c653] hover:bg-[#17c653]/25 hover:text-[#17c653] lg:text-sm"
                            >
                              อนุมัติ
                            </Button>
                            <Button
                              id={`music-school-payroll-run-void-btn-${run.id}`}
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busyId === run.id}
                              onClick={() => void handleRunAction(run, "void")}
                              className="music-school-payroll-run__void-btn h-7 gap-1 border-[#f8285a]/40 px-2.5 text-xs text-[#f8285a] hover:bg-[#f8285a]/10 hover:text-[#f8285a] lg:text-sm"
                            >
                              ยกเลิก
                            </Button>
                          </>
                        )}
                        {run.status === "approved" && (
                          <>
                            <Button
                              id={`music-school-payroll-run-markpaid-btn-${run.id}`}
                              type="button"
                              size="sm"
                              disabled={busyId === run.id}
                              onClick={() => void handleRunAction(run, "mark_paid")}
                              className="music-school-payroll-run__markpaid-btn h-7 gap-1 bg-[#17c653]/15 px-2.5 text-xs text-[#17c653] hover:bg-[#17c653]/25 hover:text-[#17c653] lg:text-sm"
                            >
                              ทำเครื่องหมายจ่าย
                            </Button>
                            <Button
                              id={`music-school-payroll-run-reopen-btn-${run.id}`}
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busyId === run.id}
                              onClick={() => void handleRunAction(run, "reopen")}
                              className="music-school-payroll-run__reopen-btn h-7 gap-1 border-[#1e2028] px-2.5 text-xs text-[#9a9cae] lg:text-sm"
                            >
                              เปิดให้แก้ไข
                            </Button>
                            <Button
                              id={`music-school-payroll-run-void-btn-${run.id}`}
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busyId === run.id}
                              onClick={() => void handleRunAction(run, "void")}
                              className="music-school-payroll-run__void-btn h-7 gap-1 border-[#f8285a]/40 px-2.5 text-xs text-[#f8285a] hover:bg-[#f8285a]/10 hover:text-[#f8285a] lg:text-sm"
                            >
                              ยกเลิก
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {runs.length > PAGE_SIZE && (
        <Pagination
          idPrefix="music-school-payroll-run"
          currentPage={safePage}
          totalItems={runs.length}
          pageSize={PAGE_SIZE}
          onPageChange={setCurrentPage}
        />
      )}

      <Modal
        open={createOpen}
        title="สร้างรอบจ่ายเงิน"
        onClose={closeCreateModal}
      >
        <form
          id="music-school-payroll-run-form"
          onSubmit={handleSubmit}
          className="music-school-payroll-run__form space-y-4"
        >
          <div
            id="music-school-payroll-run-form-period"
            className="music-school-payroll-run__form-field"
          >
            <Label
              id="music-school-payroll-run-form-period-label"
              htmlFor="music-school-payroll-run-form-period-input"
              className="music-school-payroll-run__form-label block text-[#9a9cae]"
            >
              ช่วงเวลา (เดือน/ปี)
            </Label>
            <Input
              id="music-school-payroll-run-form-period-input"
              type="month"
              required
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="music-school-payroll-run__form-input mt-1.5 border-[#1e2028] bg-[#16181f]"
            />
          </div>

          <div
            id="music-school-payroll-run-form-paydate"
            className="music-school-payroll-run__form-field"
          >
            <Label
              id="music-school-payroll-run-form-paydate-label"
              className="music-school-payroll-run__form-label-2 block text-[#9a9cae]"
            >
              วันจ่าย (ไม่บังคับ)
            </Label>
            <DatePicker
              id="music-school-payroll-run-form-paydate-picker"
              value={payDate}
              onChange={setPayDate}
              allowClear
              placeholder="เลือกวันจ่ายเงิน"
              className="music-school-payroll-run__form-datepicker mt-1.5 w-full"
            />
            <p
              id="music-school-payroll-run-form-paydate-hint"
              className="music-school-payroll-run__form-hint mt-1 text-xs text-[#6b6e7f]"
            >
              ค่าเริ่มต้นคือวันสุดท้ายของเดือน
              {periodParts ? ` (${formatRunDate(periodParts.lastDayIso)})` : ""}
            </p>
          </div>

          <div
            id="music-school-payroll-run-form-note"
            className="music-school-payroll-run__form-field"
          >
            <Label
              id="music-school-payroll-run-form-note-label"
              htmlFor="music-school-payroll-run-form-note-textarea"
              className="music-school-payroll-run__form-label-3 block text-[#9a9cae]"
            >
              บันทึกย่อ
            </Label>
            <Textarea
              id="music-school-payroll-run-form-note-textarea"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น จ่ายล่วงหน้าก่อนปิดเทอมใหญ่"
              className="music-school-payroll-run__form-textarea mt-1.5 min-h-0 border-[#1e2028] bg-[#16181f]"
            />
          </div>

          {formError && (
            <p
              id="music-school-payroll-run-form-error"
              role="alert"
              className="music-school-payroll-run__form-error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
            >
              {formError}
            </p>
          )}

          <div
            id="music-school-payroll-run-form-actions"
            className="music-school-payroll-run__form-actions flex justify-end gap-2 border-t border-[#1e2028] pt-4"
          >
            <Button
              id="music-school-payroll-run-form-cancel-btn"
              type="button"
              variant="destructive"
              disabled={submitting}
              onClick={closeCreateModal}
              className="music-school-payroll-run__form-btn"
            >
              ยกเลิก
            </Button>
            <Button
              id="music-school-payroll-run-form-submit-btn"
              type="submit"
              disabled={submitting}
              className="music-school-payroll-run__form-btn-2 gap-1.5"
            >
              <i
                id="music-school-payroll-run-form-submit-icon"
                className="music-school-payroll-run__form-icon ri-check-line"
                aria-hidden="true"
              />
              {submitting ? "กำลังสร้างรอบ..." : "สร้างรอบจ่ายเงิน"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={detailOpen}
        title={
          detailRun
            ? `รายละเอียดรอบ ${periodLabel(detailRun)}`
            : "รายละเอียดรอบจ่ายเงิน"
        }
        onClose={closeDetail}
        maxWidthClass="max-w-5xl"
      >
        <div
          id="music-school-payroll-run-detail"
          className="music-school-payroll-run__detail space-y-4"
        >
          {detailRun && (
            <div
              id="music-school-payroll-run-detail-meta"
              className="music-school-payroll-run__detail-meta flex flex-wrap items-center gap-2"
            >
              <Badge
                id={`music-school-payroll-run-detail-badge-${detailRun.id}`}
                variant="secondary"
                className={`music-school-payroll-run__detail-badge ${(RUN_STATUS[detailRun.status] ?? RUN_STATUS.draft).className}`}
              >
                {(RUN_STATUS[detailRun.status] ?? RUN_STATUS.draft).label}
              </Badge>
              <p
                id="music-school-payroll-run-detail-meta-text"
                className="music-school-payroll-run__detail-meta-text text-xs lg:text-sm text-[#9a9cae]"
              >
                พนักงาน {detailRun.employee_count} คน · กำหนดจ่าย{" "}
                {formatRunDate(detailRun.pay_date)}
              </p>
            </div>
          )}

          <div
            id="music-school-payroll-run-summary"
            className="music-school-payroll-run__summary grid grid-cols-2 gap-3 xl:grid-cols-4"
          >
            {summaryCards.map((card) => (
              <div
                key={card.key}
                id={`music-school-payroll-run-summary-${card.key}`}
                className="music-school-payroll-run__summary-card rounded-xl border border-[#1e2028] bg-[#16181f] p-3"
              >
                <p
                  id={`music-school-payroll-run-summary-label-${card.key}`}
                  className="music-school-payroll-run__summary-label text-xs text-[#6b6e7f]"
                >
                  {card.label}
                </p>
                <p
                  id={`music-school-payroll-run-summary-value-${card.key}`}
                  className="music-school-payroll-run__summary-value mt-1 text-base font-normal tabular-nums text-[#f5f5f5]"
                >
                  {amountLabel(card.value)}
                </p>
              </div>
            ))}
          </div>

          {detailError && (
            <p
              id="music-school-payroll-run-detail-error"
              role="alert"
              className="music-school-payroll-run__detail-error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
            >
              {detailError}
            </p>
          )}

          {detailLoading && detailSlips.length === 0 ? (
            <div
              id="music-school-payroll-run-detail-loading"
              className="music-school-payroll-run__detail-loading rounded-xl border border-[#1e2028] bg-[#111217] py-10 text-center text-xs lg:text-sm text-[#9a9cae]"
            >
              กำลังโหลดสลิปเงินเดือน...
            </div>
          ) : detailSlips.length === 0 ? (
            <div
              id="music-school-payroll-run-detail-empty"
              className="music-school-payroll-run__detail-empty rounded-xl border border-[#1e2028] bg-[#111217] py-10 text-center text-xs lg:text-sm text-[#9a9cae]"
            >
              ยังไม่มีสลิปเงินเดือนในรอบนี้ — กด &quot;สร้าง/คำนวณสลิปใหม่&quot; เพื่อออกสลิปจากข้อมูลพนักงาน
            </div>
          ) : (
            <div
              id="music-school-payroll-run-detail-table-wrap"
              className="music-school-payroll-run__detail-table-wrap overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
            >
              <Table
                id="music-school-payroll-run-detail-table"
                className="music-school-payroll-run__detail-table min-w-[1180px] border-collapse"
              >
                <TableHeader
                  id="music-school-payroll-run-detail-thead"
                  className="music-school-payroll-run__detail-thead"
                >
                  <TableRow
                    id="music-school-payroll-run-detail-head-row"
                    className="music-school-payroll-run__detail-head-row hover:bg-transparent"
                  >
                    <TableHead id="music-school-payroll-run-detail-th-employee" className="music-school-payroll-run__detail-th py-3">
                      พนักงาน
                    </TableHead>
                    <TableHead id="music-school-payroll-run-detail-th-base" className="music-school-payroll-run__detail-th-2 py-3">
                      เงินเดือนฐาน
                    </TableHead>
                    <TableHead id="music-school-payroll-run-detail-th-overtime" className="music-school-payroll-run__detail-th-3 py-3">
                      OT
                    </TableHead>
                    <TableHead id="music-school-payroll-run-detail-th-shift" className="music-school-payroll-run__detail-th-4 py-3">
                      ค่ากะ
                    </TableHead>
                    <TableHead id="music-school-payroll-run-detail-th-commission" className="music-school-payroll-run__detail-th-5 py-3">
                      คอมมิชชัน
                    </TableHead>
                    <TableHead id="music-school-payroll-run-detail-th-bonus" className="music-school-payroll-run__detail-th-6 py-3">
                      โบนัส
                    </TableHead>
                    <TableHead id="music-school-payroll-run-detail-th-perdiem" className="music-school-payroll-run__detail-th-7 py-3">
                      เบี้ยเลี้ยง
                    </TableHead>
                    <TableHead id="music-school-payroll-run-detail-th-other" className="music-school-payroll-run__detail-th-8 py-3">
                      อื่นๆ
                    </TableHead>
                    <TableHead id="music-school-payroll-run-detail-th-ss" className="music-school-payroll-run__detail-th-9 py-3">
                      ประกันสังคม
                    </TableHead>
                    <TableHead id="music-school-payroll-run-detail-th-pvd" className="music-school-payroll-run__detail-th-10 py-3">
                      PVD
                    </TableHead>
                    <TableHead id="music-school-payroll-run-detail-th-tax" className="music-school-payroll-run__detail-th-11 py-3">
                      ภาษี
                    </TableHead>
                    <TableHead id="music-school-payroll-run-detail-th-deduct" className="music-school-payroll-run__detail-th-12 py-3">
                      หักอื่นๆ
                    </TableHead>
                    <TableHead id="music-school-payroll-run-detail-th-net" className="music-school-payroll-run__detail-th-13 py-3">
                      สุทธิ
                    </TableHead>
                    {isDraftDetail && (
                      <TableHead id="music-school-payroll-run-detail-th-save" className="music-school-payroll-run__detail-th-14 py-3">
                        บันทึก
                      </TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody
                  id="music-school-payroll-run-detail-tbody"
                  className="music-school-payroll-run__detail-tbody"
                >
                  {detailSlips.map((slip) => (
                    <TableRow
                      key={slip.id}
                      id={`music-school-payroll-run-slip-row-${slip.id}`}
                      className="music-school-payroll-run__slip-row"
                    >
                      <TableCell
                        id={`music-school-payroll-run-slip-cell-employee-${slip.id}`}
                        className="music-school-payroll-run__slip-cell whitespace-nowrap"
                      >
                        <p
                          id={`music-school-payroll-run-slip-name-${slip.id}`}
                          className="music-school-payroll-run__slip-name font-normal text-[#f5f5f5]"
                        >
                          {slip.employee_name}
                        </p>
                        <p
                          id={`music-school-payroll-run-slip-position-${slip.id}`}
                          className="music-school-payroll-run__slip-position text-xs text-[#6b6e7f]"
                        >
                          {slip.position_name || "-"}
                        </p>
                        <Button
                          id={`music-school-payroll-run-slip-print-btn-${slip.id}`}
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setPrintSlip(slip)}
                          className="music-school-payroll-run__slip-print-btn -ml-2 mt-0.5 h-7 gap-1 px-2 text-[11px] text-[#6b6e7f] hover:text-[#f5f5f5] lg:text-xs"
                        >
                          <i
                            id={`music-school-payroll-run-slip-print-icon-${slip.id}`}
                            className="music-school-payroll-run__slip-print-icon ri-printer-line"
                            aria-hidden="true"
                          />
                          สลิป
                        </Button>
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-run-slip-cell-base-${slip.id}`}
                        className="music-school-payroll-run__slip-cell-2"
                      >
                        {renderSlipValue(slip, "base", slip.base_salary)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-run-slip-cell-overtime-${slip.id}`}
                        className="music-school-payroll-run__slip-cell-3"
                      >
                        {renderSlipValue(slip, "overtime", slip.overtime, "overtime")}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-run-slip-cell-shift-${slip.id}`}
                        className="music-school-payroll-run__slip-cell-4"
                      >
                        {renderSlipValue(slip, "shift", slip.shift_allowance, "shift_allowance")}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-run-slip-cell-commission-${slip.id}`}
                        className="music-school-payroll-run__slip-cell-5"
                      >
                        {renderSlipValue(slip, "commission", slip.commission, "commission")}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-run-slip-cell-bonus-${slip.id}`}
                        className="music-school-payroll-run__slip-cell-6"
                      >
                        {renderSlipValue(slip, "bonus", slip.bonus, "bonus")}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-run-slip-cell-perdiem-${slip.id}`}
                        className="music-school-payroll-run__slip-cell-7"
                      >
                        {renderSlipValue(slip, "perdiem", slip.per_diem, "per_diem")}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-run-slip-cell-other-${slip.id}`}
                        className="music-school-payroll-run__slip-cell-8"
                      >
                        {renderSlipValue(slip, "other", slip.other_earnings, "other_earnings")}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-run-slip-cell-ss-${slip.id}`}
                        className="music-school-payroll-run__slip-cell-9"
                      >
                        {renderSlipValue(slip, "ss", slip.ss_employee)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-run-slip-cell-pvd-${slip.id}`}
                        className="music-school-payroll-run__slip-cell-10"
                      >
                        {renderSlipValue(slip, "pvd", slip.pvd_employee)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-run-slip-cell-tax-${slip.id}`}
                        className="music-school-payroll-run__slip-cell-11"
                      >
                        {renderSlipValue(slip, "tax", slip.tax_amount)}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-run-slip-cell-deduct-${slip.id}`}
                        className="music-school-payroll-run__slip-cell-12"
                      >
                        {renderSlipValue(slip, "deduct", slip.other_deductions, "other_deductions")}
                      </TableCell>
                      <TableCell
                        id={`music-school-payroll-run-slip-cell-net-${slip.id}`}
                        className="music-school-payroll-run__slip-cell-13 font-normal"
                      >
                        <span
                          id={`music-school-payroll-run-slip-net-${slip.id}`}
                          className="music-school-payroll-run__slip-net tabular-nums whitespace-nowrap text-[#f5f5f5]"
                        >
                          {amountLabel(slip.net_pay)}
                        </span>
                      </TableCell>
                      {isDraftDetail && (
                        <TableCell
                          id={`music-school-payroll-run-slip-cell-save-${slip.id}`}
                          className="music-school-payroll-run__slip-cell-14 whitespace-nowrap"
                        >
                          <Button
                            id={`music-school-payroll-run-slip-save-btn-${slip.id}`}
                            type="button"
                            size="sm"
                            disabled={savingSlipId === slip.id}
                            onClick={() => void handleSaveSlip(slip)}
                            className="music-school-payroll-run__slip-save-btn h-8 px-2.5 text-xs"
                          >
                            {savingSlipId === slip.id ? "กำลังบันทึก..." : "บันทึก"}
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <div
            id="music-school-payroll-run-detail-actions"
            className="music-school-payroll-run__detail-actions flex flex-wrap justify-end gap-2 border-t border-[#1e2028] pt-4"
          >
            {isDraftDetail && detailRun && (
              <Button
                id={`music-school-payroll-run-detail-generate-btn-${detailRun.id}`}
                type="button"
                disabled={generatingId === detailRun.id}
                onClick={() => void handleGenerate(detailRun)}
                className="music-school-payroll-run__detail-generate-btn h-9 gap-1.5"
              >
                <i
                  id={`music-school-payroll-run-detail-generate-icon-${detailRun.id}`}
                  className="music-school-payroll-run__detail-generate-icon ri-calculator-line"
                  aria-hidden="true"
                />
                {generatingId === detailRun.id
                  ? "กำลังคำนวณ..."
                  : "สร้าง/คำนวณสลิปใหม่"}
              </Button>
            )}
            <Button
              id="music-school-payroll-run-detail-close-btn"
              type="button"
              variant="outline"
              disabled={Boolean(savingSlipId)}
              onClick={closeDetail}
              className="music-school-payroll-run__detail-close-btn h-9 border-[#1e2028] text-[#9a9cae]"
            >
              ปิด
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={printSlip !== null}
        title={
          printSlip
            ? `สลิปเงินเดือน — ${printSlip.employee_name}`
            : "สลิปเงินเดือน"
        }
        onClose={() => setPrintSlip(null)}
        maxWidthClass="max-w-2xl"
      >
        <div
          id="music-school-payroll-run-print-wrap"
          className="music-school-payroll-run__print-wrap space-y-4"
        >
          {printSlip && detailRun && (
            <PaySlipSheet
              mode="slip"
              payslip={printSlip}
              periodLabel={`งวด ${periodLabel(detailRun)}`}
            />
          )}
          <div
            id="music-school-payroll-run-print-actions"
            className="music-school-payroll-run__print-actions flex justify-end gap-2 border-t border-[#1e2028] pt-4"
          >
            <Button
              id="music-school-payroll-run-print-close-btn"
              type="button"
              variant="outline"
              onClick={() => setPrintSlip(null)}
              className="music-school-payroll-run__print-close-btn h-9 border-[#1e2028] text-[#9a9cae]"
            >
              ปิด
            </Button>
            <Button
              id="music-school-payroll-run-print-btn"
              type="button"
              onClick={() => window.print()}
              className="music-school-payroll-run__print-btn h-9 gap-1.5"
            >
              <i
                id="music-school-payroll-run-print-icon"
                className="music-school-payroll-run__print-icon ri-printer-line"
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
