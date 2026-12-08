"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import PaymentFormModal from "@/components/billing/PaymentFormModal";
import PageSkeleton from "@/components/PageSkeleton";
import StatusBadge from "@/components/StatusBadge";
import DatePicker from "@/components/ui/DatePicker";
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
import { useCollectionPreferences } from "@/hooks/useCollectionPreferences";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useSchoolData } from "@/hooks/useSchoolData";
import {
  createPayment,
  fetchPayments,
  fetchStudents,
  voidPayment,
  type CreatePaymentPayload,
} from "@/lib/api";
import type { PaginatedList, PaymentMethod, PaymentRecord, User } from "@/types/models";

const thaiDate = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "เงินสด",
  transfer: "โอนธนาคาร",
  card: "บัตรเครดิต / เดบิต",
  other: "อื่น ๆ",
};

const methodLabel = (method: string): string =>
  METHOD_LABELS[method as PaymentMethod] ?? method;

const amountLabel = (amount: number): string =>
  `฿${amount.toLocaleString("th-TH")}`;

export default function BillingPage() {
  const { data: schoolData } = useSchoolData();
  const { user } = useCurrentUser();
  const canCreate = user?.role === "admin" || user?.role === "teacher";
  const canVoid = user?.role === "admin";

  const { pageSize, setPageSize } = useCollectionPreferences("billing", {
    viewMode: "list",
    gridColumns: 3,
    pageSize: 12,
  });

  const [payments, setPayments] = useState<PaginatedList<PaymentRecord> | null>(null);
  const [students, setStudents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [studentFilter, setStudentFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [voidingId, setVoidingId] = useState<string | null>(null);
  const requestRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
      setCurrentPage(1);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    void fetchStudents()
      .then(setStudents)
      .catch(() => setStudents([]));
  }, []);

  const loadPayments = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setListError(null);
    try {
      const result = await fetchPayments({
        student_id: studentFilter === "all" ? undefined : studentFilter,
        from: fromDate || undefined,
        to: toDate || undefined,
        q: debouncedQuery || undefined,
        page: currentPage,
        limit: pageSize,
      });
      if (request === requestRef.current) setPayments(result);
    } catch (err) {
      if (request === requestRef.current) {
        setListError(
          err instanceof Error ? err.message : "ไม่สามารถโหลดรายการชำระเงินได้"
        );
      }
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [
    studentFilter,
    fromDate,
    toDate,
    debouncedQuery,
    currentPage,
    pageSize,
  ]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const handleCreatePayment = async (data: CreatePaymentPayload) => {
    await createPayment(data);
    setCurrentPage(1);
    await loadPayments();
  };

  const handleVoid = async (payment: PaymentRecord) => {
    const ok = window.confirm(
      `ยืนยันการยกเลิกการชำระเงินของ ${payment.student_name} จำนวน ${amountLabel(
        payment.amount
      )} ใช่หรือไม่? รายการที่ถูกยกเลิกแล้วจะนับรวมในรายงานไม่ได้อีก`
    );
    if (!ok || voidingId) return;
    setVoidingId(payment.id);
    try {
      await voidPayment(payment.id);
      await loadPayments();
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "ยกเลิกการชำระเงินไม่สำเร็จ"
      );
    } finally {
      setVoidingId(null);
    }
  };

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    studentFilter !== "all" ||
    fromDate !== "" ||
    toDate !== "";

  const resetFilters = () => {
    setSearchQuery("");
    setDebouncedQuery("");
    setStudentFilter("all");
    setFromDate("");
    setToDate("");
    setCurrentPage(1);
  };

  const items = payments?.items ?? [];
  // Backend returns `total` as the SUM of non-voided amounts for the filter,
  // not a row count — so we show it as money and paginate with prev/next only.
  const filteredAmount = payments?.total ?? 0;
  const hasMorePages = items.length >= pageSize;

  if (loading && payments === null) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-billing"
      className="music-school-billing mx-auto max-w-7xl space-y-5"
    >
      {/* Header */}
      <div
        id="music-school-billing-header"
        className="music-school-billing__header flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div
          id="music-school-billing-header-info"
          className="music-school-billing__header-info"
        >
          <div
            id="music-school-billing-title-row"
            className="music-school-billing__title-row flex items-center gap-2.5"
          >
            <h1
              id="music-school-billing-title"
              className="music-school-billing__title text-xl font-normal text-[#f5f5f5] lg:text-2xl"
            >
              การเงิน
            </h1>
            <Badge
              id="music-school-billing-count"
              variant="success"
              className="music-school-billing__count"
            >
              {items.length} รายการ
            </Badge>
          </div>
          <p
            id="music-school-billing-subtitle"
            className="music-school-billing__subtitle mt-1 text-xs text-[#9a9cae] lg:text-sm"
          >
            บันทึกและตรวจสอบการชำระเงินของนักเรียน ยกเลิกรายการได้เฉพาะผู้ดูแลระบบ
          </p>
        </div>

        {canCreate && (
          <Button
            id="music-school-billing-add-btn"
            type="button"
            onClick={() => setFormOpen(true)}
            className="music-school-billing__add-btn gap-1.5"
          >
            <i
              id="music-school-billing-add-icon"
              className="music-school-billing__add-icon ri-add-line text-base"
              aria-hidden="true"
            />
            บันทึกการชำระเงิน
          </Button>
        )}
      </div>

      {/* Filters */}
      <div
        id="music-school-billing-filters"
        className="music-school-billing__filters flex flex-col gap-3 rounded-xl border border-[#1e2028] bg-[#111217] p-3.5 xl:flex-row xl:items-center xl:justify-between"
      >
        <div
          id="music-school-billing-filter-group"
          className="music-school-billing__filter-group flex flex-1 flex-wrap items-center gap-2.5"
        >
          <div
            id="music-school-billing-search-wrap"
            className="music-school-billing__search-wrap relative w-full basis-full sm:w-auto sm:basis-auto sm:min-w-[220px] sm:flex-1 sm:max-w-xs"
          >
            <i
              id="music-school-billing-search-icon"
              className="music-school-billing__search-icon ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs lg:text-sm text-[#6b6e7f]"
              aria-hidden="true"
            />
            <Input
              id="music-school-billing-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อนักเรียน, หมายเหตุ..."
              className="music-school-billing__search-input h-9 border-[#1e2028] bg-[#16181f] py-2 pl-9 pr-8 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f]"
            />
          </div>

          <SearchableSelect
            id="music-school-billing-student-filter"
            value={studentFilter}
            options={students.map((st) => ({
              value: st.id,
              label: st.full_name,
              sublabel: st.email,
            }))}
            allValue="all"
            placeholder="นักเรียนทั้งหมด"
            searchPlaceholder="ค้นหาชื่อนักเรียน..."
            emptyText="ไม่พบนักเรียนที่ตรงกับคำค้นหา"
            onChange={(val) => {
              setStudentFilter(val);
              setCurrentPage(1);
            }}
            className="min-w-[calc(50%-0.375rem)] flex-1 sm:min-w-0 sm:flex-none"
            triggerClassName="h-9 w-full sm:w-auto sm:min-w-[170px]"
          />

          <div
            id="music-school-billing-period"
            className="music-school-billing__period flex flex-1 items-center gap-2 sm:flex-none"
          >
            <DatePicker
              id="music-school-billing-from"
              value={fromDate}
              onChange={(val) => {
                setFromDate(val);
                setCurrentPage(1);
              }}
              allowClear
              placeholder="ตั้งแต่วันที่"
              className="music-school-billing__period-from min-w-[150px] flex-1 sm:flex-none"
            />
            <i
              id="music-school-billing-period-arrow"
              className="music-school-billing__period-arrow ri-arrow-right-line text-xs lg:text-sm text-[#6b6e7f]"
              aria-hidden="true"
            />
            <DatePicker
              id="music-school-billing-to"
              value={toDate}
              onChange={(val) => {
                setToDate(val);
                setCurrentPage(1);
              }}
              allowClear
              placeholder="ถึงวันที่"
              className="music-school-billing__period-to min-w-[150px] flex-1 sm:flex-none"
            />
          </div>

          {hasActiveFilters && (
            <Button
              id="music-school-billing-filter-reset"
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="music-school-billing__filter-reset h-8 px-2.5 text-xs lg:text-sm text-[#9a9cae]"
            >
              <i
                id="music-school-billing-reset-icon"
                className="music-school-billing__reset-icon ri-refresh-line text-xs lg:text-sm"
                aria-hidden="true"
              />
              รีเซ็ต
            </Button>
          )}
        </div>
      </div>

      {listError && (
        <p
          id="music-school-billing-error"
          role="alert"
          className="music-school-billing__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
        >
          {listError}
        </p>
      )}

      {/* Payments table */}
      {items.length === 0 ? (
        <div
          id="music-school-billing-empty"
          className="music-school-billing__empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-billing-empty-icon"
            className="music-school-billing__empty-icon ri-bank-card-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p
            id="music-school-billing-empty-text"
            className="music-school-billing__empty-text mt-2 text-xs font-normal text-[#f5f5f5] lg:text-sm"
          >
            ไม่พบรายการชำระเงินที่ตรงกับเงื่อนไข
          </p>
          {hasActiveFilters && (
            <Button
              id="music-school-billing-empty-reset"
              type="button"
              variant="secondary"
              size="sm"
              onClick={resetFilters}
              className="music-school-billing__empty-reset mt-3 text-[#1b84ff]"
            >
              ล้างตัวกรองทั้งหมด
            </Button>
          )}
        </div>
      ) : (
        <div
          id="music-school-billing-table-wrap"
          className="music-school-billing__table-wrap overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <Table
            id="music-school-billing-table"
            className="music-school-billing__table min-w-[860px] border-collapse"
          >
            <TableHeader
              id="music-school-billing-thead"
              className="music-school-billing__thead"
            >
              <TableRow
                id="music-school-billing-head-row"
                className="music-school-billing__head-row hover:bg-transparent"
              >
                <TableHead id="music-school-billing-th-student" className="music-school-billing__th py-3">
                  นักเรียน
                </TableHead>
                <TableHead id="music-school-billing-th-amount" className="music-school-billing__th py-3">
                  จำนวนเงิน
                </TableHead>
                <TableHead id="music-school-billing-th-method" className="music-school-billing__th py-3">
                  วิธีชำระ
                </TableHead>
                <TableHead id="music-school-billing-th-date" className="music-school-billing__th py-3">
                  วันที่ชำระ
                </TableHead>
                <TableHead id="music-school-billing-th-recorder" className="music-school-billing__th py-3">
                  ผู้บันทึก
                </TableHead>
                <TableHead id="music-school-billing-th-status" className="music-school-billing__th py-3">
                  สถานะ
                </TableHead>
                <TableHead
                  id="music-school-billing-th-actions"
                  className="music-school-billing__th py-3 text-right"
                >
                  จัดการ
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              id="music-school-billing-tbody"
              className="music-school-billing__tbody"
            >
              {items.map((payment, _idx) => (
                <TableRow
                  key={payment.id}
                  id={`music-school-billing-row-${payment.id}`}
                  className="music-school-billing__row"
                >
                  <TableCell
                    id={`music-school-billing-cell-student-${_idx}`}
                    className="music-school-billing__cell-student font-normal text-[#f5f5f5]"
                  >
                    <Link
                      id={`music-school-billing-student-link-${payment.id}`}
                      href={`/students/${payment.student_id}`}
                      className="music-school-billing__student-link font-normal text-[#1b84ff] hover:underline"
                    >
                      {payment.student_name}
                    </Link>
                    {payment.description && (
                      <p
                        id={`music-school-billing-desc-${_idx}`}
                        className="music-school-billing__desc mt-0.5 max-w-[260px] truncate text-xs text-[#6b6e7f] lg:text-sm"
                        title={payment.description}
                      >
                        {payment.description}
                      </p>
                    )}
                  </TableCell>
                  <TableCell
                    id={`music-school-billing-cell-amount-${_idx}`}
                    className="music-school-billing__cell-amount whitespace-nowrap font-normal tabular-nums text-[#f5f5f5]"
                  >
                    {amountLabel(payment.amount)}
                  </TableCell>
                  <TableCell
                    id={`music-school-billing-cell-method-${_idx}`}
                    className="music-school-billing__cell-method whitespace-nowrap text-[#9a9cae]"
                  >
                    {methodLabel(payment.method)}
                  </TableCell>
                  <TableCell
                    id={`music-school-billing-cell-date-${_idx}`}
                    className="music-school-billing__cell-date whitespace-nowrap text-[#9a9cae]"
                  >
                    {thaiDate.format(new Date(payment.paid_at))}
                  </TableCell>
                  <TableCell
                    id={`music-school-billing-cell-recorder-${_idx}`}
                    className="music-school-billing__cell-recorder whitespace-nowrap text-[#9a9cae]"
                  >
                    {payment.recorded_by_name || "-"}
                  </TableCell>
                  <TableCell
                    id={`music-school-billing-cell-status-${_idx}`}
                    className="music-school-billing__cell-status whitespace-nowrap"
                  >
                    <StatusBadge
                      id={`music-school-billing-status-${payment.id}`}
                      value={payment.status}
                    />
                  </TableCell>
                  <TableCell
                    id={`music-school-billing-cell-actions-${_idx}`}
                    className="music-school-billing__cell-actions whitespace-nowrap text-right"
                  >
                    {canVoid && !payment.voided_at ? (
                      <Button
                        id={`music-school-billing-void-btn-${payment.id}`}
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={voidingId === payment.id}
                        onClick={() => handleVoid(payment)}
                        className="music-school-billing__void-btn h-7 gap-1 border-[#f8285a]/40 px-2.5 text-xs text-[#f8285a] hover:bg-[#f8285a]/10 hover:text-[#f8285a] lg:text-sm"
                      >
                        <i
                          id={`music-school-billing-void-icon-${_idx}`}
                          className="music-school-billing__void-icon ri-forbid-line"
                          aria-hidden="true"
                        />
                        {voidingId === payment.id ? "กำลังยกเลิก..." : "ยกเลิก"}
                      </Button>
                    ) : (
                      <span
                        id={`music-school-billing-actions-note-${_idx}`}
                        className="music-school-billing__actions-note text-xs text-[#6b6e7f] lg:text-sm"
                      >
                        {payment.voided_at
                          ? `ยกเลิกเมื่อ ${thaiDate.format(new Date(payment.voided_at))}`
                          : "-"}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Footer: filtered amount total + lightweight page controls */}
      {payments !== null && items.length > 0 && (
        <div
          id="music-school-billing-footer"
          className="music-school-billing__footer flex flex-col items-center justify-between gap-3 rounded-xl border border-[#1e2028] bg-[#111217] px-4 py-3 sm:flex-row"
        >
          <div
            id="music-school-billing-footer-summary"
            className="music-school-billing__footer-summary flex flex-wrap items-center gap-3 text-xs lg:text-sm text-[#9a9cae]"
          >
            <p
              id="music-school-billing-footer-total"
              className="music-school-billing__footer-total"
            >
              ยอดชำระรวม (ไม่นับรายการยกเลิก):{" "}
              <span
                id="music-school-billing-footer-total-value"
                className="music-school-billing__footer-total-value font-normal text-[#17c653]"
              >
                {amountLabel(filteredAmount)}
              </span>
            </p>
            <label
              id="music-school-billing-footer-size-label"
              htmlFor="music-school-billing-page-size"
              className="music-school-billing__footer-size inline-flex items-center gap-1.5"
            >
              <span
                id="music-school-billing-footer-size-text"
                className="music-school-billing__footer-size-text text-[#6b6e7f]"
              >
                ต่อหน้า
              </span>
              <select
                id="music-school-billing-page-size"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="music-school-billing__page-size rounded-lg border border-[#1e2028] bg-[#16181f] px-2 py-1 font-normal text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none"
              >
                {[6, 12, 24].map((size, _idx) => (
                  <option
                    key={size}
                    id={`music-school-billing-page-size-option-${_idx}`}
                    className="music-school-billing__page-size-option"
                    value={size}
                  >
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div
            id="music-school-billing-pagination"
            className="music-school-billing__pagination flex items-center gap-1"
          >
            <button
              id="music-school-billing-pagination-prev"
              type="button"
              disabled={currentPage <= 1 || loading}
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              aria-label="หน้าก่อนหน้า"
              className="music-school-billing__pagination-btn inline-flex h-8 items-center gap-1 rounded-lg border border-[#1e2028] bg-[#16181f] px-3 text-xs text-[#9a9cae] transition hover:text-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-40 lg:text-sm"
            >
              <i
                id="music-school-billing-pagination-prev-icon"
                className="music-school-billing__pagination-icon ri-arrow-left-s-line text-base"
                aria-hidden="true"
              />
              ก่อนหน้า
            </button>
            <span
              id="music-school-billing-pagination-page"
              className="music-school-billing__pagination-page min-w-14 text-center text-xs text-[#f5f5f5] lg:text-sm"
            >
              หน้า {currentPage}
            </span>
            <button
              id="music-school-billing-pagination-next"
              type="button"
              disabled={!hasMorePages || loading}
              onClick={() => setCurrentPage((prev) => prev + 1)}
              aria-label="หน้าถัดไป"
              className="music-school-billing__pagination-btn-2 inline-flex h-8 items-center gap-1 rounded-lg border border-[#1e2028] bg-[#16181f] px-3 text-xs text-[#9a9cae] transition hover:text-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-40 lg:text-sm"
            >
              ถัดไป
              <i
                id="music-school-billing-pagination-next-icon"
                className="music-school-billing__pagination-icon-2 ri-arrow-right-s-line text-base"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      )}

      <PaymentFormModal
        open={formOpen}
        students={students}
        courses={schoolData.courses}
        onClose={() => setFormOpen(false)}
        onSubmit={handleCreatePayment}
      />
    </div>
  );
}
