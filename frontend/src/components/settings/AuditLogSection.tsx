"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Pagination from "@/components/Pagination";
import DatePicker from "@/components/ui/DatePicker";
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
import { fetchAuditLogs } from "@/lib/api";
import type { AuditLogEntry, PaginatedList } from "@/types/models";

const thaiDateTime = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Bangkok",
});

const VERB_LABELS: Record<string, string> = {
  create: "เพิ่มใหม่",
  update: "แก้ไข",
  delete: "ลบ",
  void: "ยกเลิก",
  restore: "กู้คืน",
  cancel: "ยกเลิกนัด",
  login: "เข้าสู่ระบบ",
  logout: "ออกจากระบบ",
  change_password: "เปลี่ยนรหัสผ่าน",
  reset_password: "รีเซ็ตรหัสผ่าน",
  check_in: "ลงเวลาเรียน",
  bulk_check_in: "ลงเวลาเรียนแบบชุด",
  import: "นำเข้าข้อมูล",
  export: "ส่งออกข้อมูล",
};

const ENTITY_LABELS: Record<string, string> = {
  user: "ผู้ใช้งาน",
  auth: "การยืนยันตัวตน",
  course: "คอร์สเรียน",
  room: "ห้องเรียน",
  branch: "สาขา",
  specialty: "ความถนัดดนตรี",
  package: "แพ็กเกจ",
  student_package: "แพ็กเกจนักเรียน",
  schedule: "ตารางเรียน",
  enrollment: "การลงทะเบียนเรียน",
  attendance: "การลงเวลาเรียน",
  attendance_log: "การลงเวลาเรียน",
  lesson_log: "บันทึกผลการเรียน",
  payment: "การชำระเงิน",
  holiday: "วันหยุด",
};

const DETAIL_KEY_LABELS: Record<string, string> = {
  id: "รหัส",
  actor_id: "ผู้ทำรายการ",
  student_id: "นักเรียน",
  teacher_id: "ครูผู้สอน",
  course_id: "คอร์สเรียน",
  package_id: "แพ็กเกจ",
  schedule_id: "คาบเรียน",
  amount: "จำนวนเงิน",
  method: "วิธีชำระเงิน",
  status: "สถานะ",
  role: "บทบาท",
  is_active: "เปิดใช้งาน",
  full_name: "ชื่อ-นามสกุล",
  email: "อีเมล",
  phone: "เบอร์โทร",
  name: "ชื่อ",
  note: "บันทึกย่อ",
  holiday_date: "วันที่",
  title: "หัวข้อ",
  topic: "หัวข้อบทเรียน",
  total_sessions: "จำนวนครั้งรวม",
  remaining_sessions: "จำนวนครั้งคงเหลือ",
  reason: "เหตุผล",
  description: "รายละเอียด",
  paid_at: "วันที่ชำระเงิน",
};

function shortId(value?: string): string {
  if (!value) return "-";
  return value.length > 8 ? `${value.slice(0, 8)}…` : value;
}

/** "payment.create" -> "เพิ่มใหม่ · การชำระเงิน" (fallback: raw action text). */
function actionLabel(action: string): string {
  const dot = action.lastIndexOf(".");
  const entityPart = dot > 0 ? action.slice(0, dot) : "";
  const verbPart = dot > 0 ? action.slice(dot + 1) : action;
  const verb = VERB_LABELS[verbPart] ?? verbPart;
  const entity = ENTITY_LABELS[entityPart] ?? (entityPart ? entityPart.replace(/_/g, " ") : "");
  return entity ? `${verb} · ${entity}` : verb;
}

function entityLabel(entity: string): string {
  return ENTITY_LABELS[entity] ?? entity.replace(/_/g, " ");
}

/** Renders audit detail (object | array | text) as a readable Thai summary. */
function detailSummary(detail: unknown): string {
  if (detail === null || detail === undefined || detail === "") return "";
  if (typeof detail === "string") {
    const trimmed = detail.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return detailSummary(JSON.parse(trimmed) as unknown);
      } catch {
        return detail;
      }
    }
    return detail;
  }
  if (Array.isArray(detail)) {
    return detail.map((item) => String(item)).join(", ");
  }
  if (typeof detail === "object") {
    const parts = Object.entries(detail as Record<string, unknown>).map(
      ([key, value]) => {
        const label = DETAIL_KEY_LABELS[key] ?? key.replace(/_/g, " ");
        const text =
          value !== null && typeof value === "object"
            ? JSON.stringify(value)
            : String(value ?? "-");
        return `${label}: ${text}`;
      }
    );
    return parts.join(" · ");
  }
  return String(detail);
}

export default function AuditLogSection() {
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [entityFilter, setEntityFilter] = useState("");
  const [actorFilter, setActorFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const requestRef = useRef(0);

  const loadAuditLogs = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const result: PaginatedList<AuditLogEntry> = await fetchAuditLogs({
        entity: entityFilter.trim() || undefined,
        actor: actorFilter.trim() || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        page: currentPage,
        limit: pageSize,
      });
      if (request !== requestRef.current) return;
      setEntries(result.items);
      setTotal(result.total);
    } catch (err) {
      if (request !== requestRef.current) return;
      setError(
        err instanceof Error ? err.message : "ไม่สามารถโหลดประวัติการใช้งานได้"
      );
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [entityFilter, actorFilter, fromDate, toDate, currentPage, pageSize]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadAuditLogs(), 300);
    return () => window.clearTimeout(timer);
  }, [loadAuditLogs]);

  useEffect(() => {
    setCurrentPage(1);
  }, [entityFilter, actorFilter, fromDate, toDate]);

  const hasActiveFilters =
    entityFilter.trim() !== "" ||
    actorFilter.trim() !== "" ||
    fromDate !== "" ||
    toDate !== "";

  const resetFilters = () => {
    setEntityFilter("");
    setActorFilter("");
    setFromDate("");
    setToDate("");
    setCurrentPage(1);
  };

  return (
    <div
      id="music-school-settings-audit"
      className="music-school-settings-audit space-y-4"
    >
      <div
        id="music-school-settings-audit-heading"
        className="music-school-settings-audit__heading flex flex-wrap items-center justify-between gap-2"
      >
        <div id="music-school-settings-audit-intro" className="music-school-settings-audit__intro">
          <h2
            id="music-school-settings-audit-title"
            className="music-school-settings-audit__title text-base font-normal text-[#f5f5f5]"
          >
            ประวัติการใช้งานระบบ
          </h2>
          <p
            id="music-school-settings-audit-desc"
            className="music-school-settings-audit__desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
          >
            รายการ who / what / when ของการแก้ไขข้อมูลทั้งหมด (มีเฉพาะผู้ดูแลระบบที่เห็นหน้านี้)
          </p>
        </div>
        <Badge
          id="music-school-settings-audit-count"
          variant="secondary"
          className="music-school-settings-audit__count"
        >
          ทั้งหมด {total} รายการ
        </Badge>
      </div>

      {/* Filters */}
      <div
        id="music-school-settings-audit-filters"
        className="music-school-settings-audit__filters flex flex-col gap-2.5 rounded-xl border border-[#1e2028] bg-[#111217] p-3.5 xl:flex-row xl:items-center"
      >
        <div
          id="music-school-settings-audit-filter-group"
          className="music-school-settings-audit__filter-group flex flex-1 flex-wrap items-center gap-2.5"
        >
          <Input
            id="music-school-settings-audit-entity"
            type="text"
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            placeholder="กรอง entity เช่น payment, holiday"
            className="music-school-settings-audit__entity-input h-9 w-full border-[#1e2028] bg-[#16181f] text-xs lg:text-sm placeholder:text-[#6b6e7f] sm:w-56"
          />
          <Input
            id="music-school-settings-audit-actor"
            type="text"
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            placeholder="กรองผู้ทำรายการ (ชื่อ)"
            className="music-school-settings-audit__actor-input h-9 w-full border-[#1e2028] bg-[#16181f] text-xs lg:text-sm placeholder:text-[#6b6e7f] sm:w-56"
          />
          <DatePicker
            id="music-school-settings-audit-from"
            value={fromDate}
            onChange={setFromDate}
            allowClear
            placeholder="ตั้งแต่วันที่"
            className="music-school-settings-audit__period-from"
          />
          <i
            id="music-school-settings-audit-period-arrow"
            className="music-school-settings-audit__period-arrow ri-arrow-right-line text-xs lg:text-sm text-[#6b6e7f]"
            aria-hidden="true"
          />
          <DatePicker
            id="music-school-settings-audit-to"
            value={toDate}
            onChange={setToDate}
            allowClear
            placeholder="ถึงวันที่"
            className="music-school-settings-audit__period-to"
          />
          {hasActiveFilters && (
            <Button
              id="music-school-settings-audit-reset"
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="music-school-settings-audit__reset h-8 px-2.5 text-xs lg:text-sm text-[#9a9cae]"
            >
              <i
                id="music-school-settings-audit-reset-icon"
                className="music-school-settings-audit__reset-icon ri-refresh-line text-xs lg:text-sm"
                aria-hidden="true"
              />
              รีเซ็ต
            </Button>
          )}
        </div>
      </div>

      {error && (
        <p
          id="music-school-settings-audit-error"
          role="alert"
          className="music-school-settings-audit__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
        >
          {error}
        </p>
      )}

      {entries.length === 0 ? (
        <div
          id="music-school-settings-audit-empty"
          className="music-school-settings-audit__empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-12 text-center"
        >
          <i
            id="music-school-settings-audit-empty-icon"
            className="music-school-settings-audit__empty-icon ri-history-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p
            id="music-school-settings-audit-empty-text"
            className="music-school-settings-audit__empty-text mt-2 text-xs font-normal text-[#f5f5f5] lg:text-sm"
          >
            {loading ? "กำลังโหลดประวัติการใช้งาน..." : "ไม่พบประวัติที่ตรงกับเงื่อนไข"}
          </p>
        </div>
      ) : (
        <div
          id="music-school-settings-audit-table-wrap"
          className="music-school-settings-audit__table-wrap overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <Table
            id="music-school-settings-audit-table"
            className="music-school-settings-audit__table min-w-[840px] border-collapse"
          >
            <TableHeader
              id="music-school-settings-audit-thead"
              className="music-school-settings-audit__thead"
            >
              <TableRow
                id="music-school-settings-audit-head-row"
                className="music-school-settings-audit__head-row hover:bg-transparent"
              >
                <TableHead
                  id="music-school-settings-audit-th-time"
                  className="music-school-settings-audit__th py-3"
                >
                  เวลา
                </TableHead>
                <TableHead
                  id="music-school-settings-audit-th-actor"
                  className="music-school-settings-audit__th-2 py-3"
                >
                  ผู้ทำรายการ
                </TableHead>
                <TableHead
                  id="music-school-settings-audit-th-action"
                  className="music-school-settings-audit__th-3 py-3"
                >
                  การกระทำ
                </TableHead>
                <TableHead
                  id="music-school-settings-audit-th-entity"
                  className="music-school-settings-audit__th-4 py-3"
                >
                  รายการ
                </TableHead>
                <TableHead
                  id="music-school-settings-audit-th-detail"
                  className="music-school-settings-audit__th-5 py-3"
                >
                  รายละเอียด
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              id="music-school-settings-audit-tbody"
              className="music-school-settings-audit__tbody"
            >
              {entries.map((entry, _idx) => {
                const summary = detailSummary(entry.detail);
                const fallbackJson =
                  summary === "" &&
                  typeof entry.detail === "object" &&
                  entry.detail !== null
                    ? JSON.stringify(entry.detail)
                    : null;
                return (
                  <TableRow
                    key={entry.id}
                    id={`music-school-settings-audit-row-${entry.id}`}
                    className="music-school-settings-audit__row"
                  >
                    <TableCell
                      id={`music-school-settings-audit-cell-time-${_idx}`}
                      className="music-school-settings-audit__cell whitespace-nowrap text-[#9a9cae]"
                    >
                      {thaiDateTime.format(new Date(entry.created_at))}
                    </TableCell>
                    <TableCell
                      id={`music-school-settings-audit-cell-actor-${_idx}`}
                      className="music-school-settings-audit__cell-2 whitespace-nowrap text-[#f5f5f5]"
                    >
                      {entry.actor_name || "ระบบ / ไม่ทราบผู้ใช้"}
                    </TableCell>
                    <TableCell
                      id={`music-school-settings-audit-cell-action-${_idx}`}
                      className="music-school-settings-audit__cell-3 whitespace-nowrap"
                    >
                      <Badge
                        id={`music-school-settings-audit-action-badge-${entry.id}`}
                        variant="secondary"
                        className="music-school-settings-audit__action-badge"
                        title={entry.action}
                      >
                        {actionLabel(entry.action)}
                      </Badge>
                    </TableCell>
                    <TableCell
                      id={`music-school-settings-audit-cell-entity-${_idx}`}
                      className="music-school-settings-audit__cell-4 whitespace-nowrap text-[#9a9cae]"
                    >
                      <span
                        id={`music-school-settings-audit-entity-name-${_idx}`}
                        className="music-school-settings-audit__entity-name text-[#f5f5f5]"
                      >
                        {entityLabel(entry.entity)}
                      </span>
                      <span
                        id={`music-school-settings-audit-entity-id-${_idx}`}
                        className="music-school-settings-audit__entity-id ml-1.5 font-mono text-xs text-[#6b6e7f]"
                        title={entry.entity_id ?? ""}
                      >
                        {shortId(entry.entity_id)}
                      </span>
                    </TableCell>
                    <TableCell
                      id={`music-school-settings-audit-cell-detail-${_idx}`}
                      className="music-school-settings-audit__cell-5 max-w-md"
                    >
                      <p
                        id={`music-school-settings-audit-detail-${_idx}`}
                        className="music-school-settings-audit__detail line-clamp-2 text-xs text-[#9a9cae] lg:text-sm"
                        title={summary || fallbackJson || ""}
                      >
                        {summary || fallbackJson || "-"}
                      </p>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination
        idPrefix="music-school-settings-audit"
        currentPage={currentPage}
        totalItems={total}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setCurrentPage(1);
        }}
      />
    </div>
  );
}
