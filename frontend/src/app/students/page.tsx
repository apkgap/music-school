"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import CollectionToolbar, {
  GRID_COLS_CLASS,
} from "@/components/CollectionToolbar";
import PageSkeleton from "@/components/PageSkeleton";
import Pagination from "@/components/Pagination";
import PercentBar from "@/components/PercentBar";
import StatusBadge from "@/components/StatusBadge";
import StudentFormModal from "@/components/students/StudentFormModal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useBulkSelection } from "@/hooks/useBulkSelection";
import { useCollectionPreferences } from "@/hooks/useCollectionPreferences";
import { useSchoolData } from "@/hooks/useSchoolData";
import { createUser, deleteUser, fetchStudents, updateUser } from "@/lib/api";
import type { User } from "@/types/models";

export default function StudentsPage() {
  const { data: schoolData, reload } = useSchoolData();
  const [students, setStudents] = useState<User[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(true);

  const loadStudents = useCallback(async () => {
    setStudentsLoading(true);
    try {
      const items = await fetchStudents();
      setStudents(items);
    } finally {
      setStudentsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const {
    viewMode,
    gridColumns,
    pageSize,
    setViewMode,
    setGridColumns,
    setPageSize,
  } = useCollectionPreferences("students", {
    viewMode: "list",
    gridColumns: 3,
    pageSize: 12,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sessionFilter, setSessionFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name_asc");
  const [currentPage, setCurrentPage] = useState(1);

  const studentPackageStats = useMemo(() => {
    const map = new Map<
      string,
      { totalRemaining: number; totalSessions: number; count: number }
    >();
    for (const s of students) {
      const pkgs = schoolData.packages.filter(
        (p) => p.student_id === s.id && p.status === "active"
      );
      map.set(s.id, {
        totalRemaining: pkgs.reduce((acc, p) => acc + p.remaining_sessions, 0),
        totalSessions: pkgs.reduce((acc, p) => acc + p.total_sessions, 0),
        count: pkgs.length,
      });
    }
    return map;
  }, [students, schoolData.packages]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = students.filter((s) => {
      if (statusFilter === "active" && !s.is_active) return false;
      if (statusFilter === "inactive" && s.is_active) return false;

      const stats = studentPackageStats.get(s.id) ?? {
        totalRemaining: 0,
        count: 0,
      };
      if (sessionFilter === "low" && stats.totalRemaining > 2) return false;
      if (sessionFilter === "normal" && stats.totalRemaining <= 2) return false;

      if (q) {
        const hay = `${s.full_name} ${s.email} ${s.phone ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "name_desc") {
        return b.full_name.localeCompare(a.full_name, "th");
      }
      if (sortBy === "sessions_asc") {
        const sa = studentPackageStats.get(a.id)?.totalRemaining ?? 0;
        const sb = studentPackageStats.get(b.id)?.totalRemaining ?? 0;
        return sa - sb;
      }
      if (sortBy === "sessions_desc") {
        const sa = studentPackageStats.get(a.id)?.totalRemaining ?? 0;
        const sb = studentPackageStats.get(b.id)?.totalRemaining ?? 0;
        return sb - sa;
      }
      if (sortBy === "newest") {
        return b.created_at.localeCompare(a.created_at);
      }
      return a.full_name.localeCompare(b.full_name, "th");
    });
  }, [
    students,
    studentPackageStats,
    searchQuery,
    statusFilter,
    sessionFilter,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedStudents = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const bulk = useBulkSelection(paginatedStudents.map((s) => s.id));

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    statusFilter !== "all" ||
    sessionFilter !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setSessionFilter("all");
    setCurrentPage(1);
  };

  const handleSave = async (data: {
    full_name: string;
    email: string;
    phone: string;
  }) => {
    if (editing) {
      await updateUser(editing.id, {
        ...data,
        role: "student",
        is_active: editing.is_active,
      });
      setEditing(null);
    } else {
      await createUser({
        ...data,
        role: "student",
      });
      setCurrentPage(1);
    }
    await Promise.all([loadStudents(), reload()]);
  };

  if (studentsLoading && students.length === 0) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-students"
      className="music-school-students mx-auto max-w-7xl space-y-5"
    >
      <div
        id="music-school-students-header"
        className="music-school-students__header flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div id="music-school-students-header-info" className="music-school-students__header-info">
          <div id="music-school-students-title-row" className="music-school-students__title-row flex items-center gap-2.5">
            <h2
              id="music-school-students-title"
              className="music-school-students__title text-2xl font-normal text-[#f5f5f5]"
            >
              นักเรียน
            </h2>
            <span
              id="music-school-students-count"
              className="music-school-badge music-school-badge--active inline-flex items-center gap-1 rounded-full border border-[#17c653]/25 bg-[#17c653]/15 px-2.5 py-0.5 text-xs lg:text-sm font-normal text-[#17c653]"
            >
              {filtered.length} คน
            </span>
          </div>
          <p
            id="music-school-students-subtitle"
            className="music-school-students__subtitle mt-1 text-xs lg:text-sm text-[#9a9cae]"
          >
            จัดการรายชื่อนักเรียนและตรวจสอบจำนวนครั้งเรียนคงเหลือ
          </p>
        </div>
        <Button asChild size="default" className="music-school-students__add-btn-wrap">
          <Link
            id="music-school-students-add-btn"
            href="/students/new"
            className="music-school-students__add-btn"
          >
            <i id="music-school-students-add-icon" className="music-school-students__add-icon ri-user-add-line text-base" />
            เพิ่มนักเรียน
          </Link>
        </Button>
      </div>

      <CollectionToolbar
        idPrefix="music-school-students"
        searchQuery={searchQuery}
        searchPlaceholder="ค้นหาชื่อ, อีเมล, เบอร์โทร..."
        onSearchChange={(val) => {
          setSearchQuery(val);
          setCurrentPage(1);
        }}
        filters={[
          {
            id: "sessions",
            value: sessionFilter,
            allLabel: "ทุกจำนวนครั้งคงเหลือ",
            options: [
              { value: "low", label: "ใกล้หมด (≤ 2 ครั้ง)" },
              { value: "normal", label: "ปกติ (> 2 ครั้ง)" },
            ],
            onChange: (val) => {
              setSessionFilter(val);
              setCurrentPage(1);
            },
          },
          {
            id: "status",
            value: statusFilter,
            allLabel: "ทุกสถานะ",
            options: [
              { value: "active", label: "ใช้งานอยู่" },
              { value: "inactive", label: "ปิดใช้งาน" },
            ],
            onChange: (val) => {
              setStatusFilter(val);
              setCurrentPage(1);
            },
          },
        ]}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetFilters}
        sortValue={sortBy}
        sortOptions={[
          { value: "name_asc", label: "ชื่อ ก-ฮ" },
          { value: "name_desc", label: "ชื่อ ฮ-ก" },
          { value: "sessions_asc", label: "สิทธิ์เหลือน้อย-มาก" },
          { value: "sessions_desc", label: "สิทธิ์เหลือมาก-น้อย" },
          { value: "newest", label: "ล่าสุด" },
        ]}
        onSortChange={(val) => {
          setSortBy(val);
          setCurrentPage(1);
        }}
        selectedCount={bulk.selectedCount}
        onClearSelection={bulk.clearSelection}
        onBulkDelete={() =>
          bulk.runBulkDelete(deleteUser, async () => {
            await Promise.all([loadStudents(), reload()]);
          })
        }
        bulkDeleting={bulk.bulkDeleting}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        gridColumns={gridColumns}
        onGridColumnsChange={setGridColumns}
      />

      {paginatedStudents.length === 0 ? (
        <div
          id="music-school-students-empty"
          className="music-school-students__empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-students-icon" className="music-school-students__icon ri-user-search-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p id="music-school-students-desc" className="music-school-students__desc mt-2 text-xs lg:text-sm font-normal text-[#f5f5f5]">
            ไม่พบนักเรียนที่ตรงกับเงื่อนไข
          </p>
          <Button
            id="music-school-students-empty-reset"
            type="button"
            variant="secondary"
            size="sm"
            onClick={resetFilters}
            className="music-school-students__btn mt-3 text-[#1b84ff]"
          >
            ล้างตัวกรองทั้งหมด
          </Button>
        </div>
      ) : viewMode === "grid" ? (
        <div
          id="music-school-students-grid"
          className={`music-school-students__grid ${GRID_COLS_CLASS[gridColumns]}`}
        >
          {paginatedStudents.map((student, _idx) => {
            const stats = studentPackageStats.get(student.id) ?? {
              totalRemaining: 0,
              totalSessions: 0,
              count: 0,
            };
            const pct =
              stats.totalSessions > 0
                ? Math.min(
                    100,
                    Math.round((stats.totalRemaining / stats.totalSessions) * 100)
                  )
                : 0;

            return (
              <Card
                key={student.id}
                id={`music-school-student-card-${student.id}`}
                className="music-school-students__card flex flex-col justify-between p-5"
              >
                <div id={`music-school-students-box-${_idx}`} className="music-school-students__box">
                  <div id={`music-school-students-box-2-${_idx}`} className="music-school-students__box-2 flex items-start justify-between gap-2">
                    <div id={`music-school-students-box-3-${_idx}`} className="music-school-students__box-3 flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        aria-label={`เลือก ${student.full_name}`}
                        checked={bulk.selectedSet.has(student.id)}
                        onChange={() => bulk.toggleOne(student.id)}
                        id={`music-school-students-input-${_idx}`} className="music-school-students__input h-4 w-4 shrink-0 rounded border-[#1e2028] accent-[#1b84ff]"
                      />
                      <Link
                        id={`music-school-student-card-link-${student.id}`}
                        href={`/students/${student.id}`}
                        className="music-school-students__link flex min-w-0 items-center gap-3 text-[#f5f5f5] hover:text-[#1b84ff]"
                      >
                      <span id={`music-school-students-text-${_idx}`} className="music-school-students__text flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1b84ff]/10 text-[#1b84ff]">
                        {student.avatar_url ? (
                          <img
                            src={student.avatar_url}
                            alt={student.full_name}
                            id={`music-school-students-img-${_idx}`} className="music-school-students__img h-full w-full object-cover"
                          />
                        ) : (
                          <i id={`music-school-students-icon-2-${_idx}`} className="music-school-students__icon-2 ri-user-3-line text-lg" />
                        )}
                      </span>
                      <div id={`music-school-students-box-4-${_idx}`} className="music-school-students__box-4 min-w-0">
                        <h3 id={`music-school-students-subheading-${_idx}`} className="music-school-students__subheading truncate text-xs lg:text-sm font-normal">
                          {student.full_name}
                        </h3>
                        <p id={`music-school-students-desc-2-${_idx}`} className="music-school-students__desc-2 truncate text-xs lg:text-sm text-[#9a9cae]">
                          {student.email}
                        </p>
                      </div>
                    </Link>
                    </div>
                    <StatusBadge
                      id={`music-school-student-card-badge-${student.id}`}
                      value={student.is_active ? "active" : "inactive"}
                    />
                  </div>

                  <div id={`music-school-students-box-5-${_idx}`} className="music-school-students__box-5 mt-4 space-y-1.5 rounded-lg bg-[#16181f] p-3 text-xs lg:text-sm text-[#9a9cae]">
                    <p id={`music-school-students-desc-3-${_idx}`} className="music-school-students__desc-3 flex items-center justify-between">
                      <span id={`music-school-students-text-2-${_idx}`} className="music-school-students__text-2 inline-flex items-center gap-1.5">
                        <i id={`music-school-students-icon-3-${_idx}`} className="music-school-students__icon-3 ri-phone-line text-[#6b6e7f]" />
                        เบอร์โทร
                      </span>
                      <span id={`music-school-students-text-3-${_idx}`} className="music-school-students__text-3 font-normal text-[#f5f5f5]">
                        {student.phone || "-"}
                      </span>
                    </p>
                    <p id={`music-school-students-desc-4-${_idx}`} className="music-school-students__desc-4 flex items-center justify-between">
                      <span id={`music-school-students-text-4-${_idx}`} className="music-school-students__text-4 inline-flex items-center gap-1.5">
                        <i id={`music-school-students-icon-4-${_idx}`} className="music-school-students__icon-4 ri-wallet-3-line text-[#6b6e7f]" />
                        แพ็กเกจ ({stats.count})
                      </span>
                      <span id={`music-school-students-text-5-${_idx}`} className="music-school-students__text-5 font-normal text-[#f5f5f5]">
                        {stats.totalRemaining}
                        {stats.totalSessions > 0
                          ? ` / ${stats.totalSessions} ครั้ง`
                          : " ครั้ง"}
                        {stats.totalRemaining === 0 ? (
                          <span id={`music-school-students-text-6-${_idx}`} className="music-school-students__text-6 ml-1 text-[11px] text-[#f8285a]">
                            (หมดแล้ว)
                          </span>
                        ) : stats.totalRemaining <= 2 ? (
                          <span id={`music-school-students-text-7-${_idx}`} className="music-school-students__text-7 ml-1 text-[11px] text-[#d97706] dark:text-[#f6c000]">
                            (ใกล้หมด)
                          </span>
                        ) : null}
                      </span>
                    </p>
                    <PercentBar
                      id={`music-school-student-card-percent-${student.id}`}
                      percent={pct}
                    />
                  </div>
                </div>

                <div id={`music-school-students-box-6-${_idx}`} className="music-school-students__box-6 mt-4 flex items-center justify-between border-t border-[#1e2028] pt-3">
                  <Link
                    id={`music-school-student-card-pkg-${student.id}`}
                    href={`/students/${student.id}`}
                    className="music-school-students__link-2 inline-flex items-center gap-1 text-xs lg:text-sm font-normal text-[#1b84ff] hover:underline"
                  >
                    <i id={`music-school-students-icon-5-${_idx}`} className="music-school-students__icon-5 ri-eye-line" />
                    ดูข้อมูล
                  </Link>
                  <Link
                    id={`music-school-student-card-edit-${student.id}`}
                    href={`/students/${student.id}/edit`}
                    className="music-school-students__link-3 inline-flex items-center gap-1 text-xs lg:text-sm font-normal text-[#9a9cae] hover:text-[#f5f5f5]"
                  >
                    <i id={`music-school-students-icon-6-${_idx}`} className="music-school-students__icon-6 ri-edit-line" />
                    แก้ไข
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div
          id="music-school-students-table-wrap"
          className="music-school-students__table-wrap overflow-hidden rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <Table
            id="music-school-students-table"
            className="music-school-students__table"
          >
            <TableHeader
              id="music-school-students-thead"
              className="music-school-students__thead"
            >
              <TableRow id="music-school-students-head-row" className="music-school-students__head-row hover:bg-transparent">
                <TableHead id="music-school-students-th" className="music-school-students__th w-10">
                  <input
                    id="music-school-students-input-2"
                    type="checkbox"
                    aria-label="เลือกทั้งหมดในหน้านี้"
                    checked={bulk.allVisibleSelected}
                    onChange={bulk.toggleAllVisible}
                    className="music-school-students__input-2 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                  />
                </TableHead>
                <TableHead id="music-school-students-th-2" className="music-school-students__th">
                  ชื่อ-นามสกุล
                </TableHead>
                <TableHead id="music-school-students-th-3" className="music-school-students__th">อีเมล</TableHead>
                <TableHead id="music-school-students-th-4" className="music-school-students__th">
                  เบอร์โทร
                </TableHead>
                <TableHead id="music-school-students-th-5" className="music-school-students__th">
                  ครั้งคงเหลือ (แพ็กเกจ)
                </TableHead>
                <TableHead id="music-school-students-th-6" className="music-school-students__th">สถานะ</TableHead>
                <TableHead id="music-school-students-th-7" className="music-school-students__th music-school-students__th--actions text-right">
                  จัดการ
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              id="music-school-students-tbody"
              className="music-school-students__tbody"
            >
              {paginatedStudents.map((student, _idx) => {
                const stats = studentPackageStats.get(student.id) ?? {
                  totalRemaining: 0,
                  totalSessions: 0,
                  count: 0,
                };
                const pct =
                  stats.totalSessions > 0
                    ? Math.min(
                        100,
                        Math.round(
                          (stats.totalRemaining / stats.totalSessions) * 100
                        )
                      )
                    : 0;

                return (
                  <tr
                    key={student.id}
                    id={`music-school-student-row-${student.id}`}
                    className="music-school-students__row transition hover:bg-[#16181f]/50"
                  >
                    <td id={`music-school-students-cell-${_idx}`} className="music-school-students__cell px-4 py-3.5">
                      <input
                        type="checkbox"
                        aria-label={`เลือก ${student.full_name}`}
                        checked={bulk.selectedSet.has(student.id)}
                        onChange={() => bulk.toggleOne(student.id)}
                        id={`music-school-students-input-3-${_idx}`} className="music-school-students__input-3 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                      />
                    </td>
                    <td id={`music-school-students-cell-2-${_idx}`} className="music-school-students__cell music-school-students__cell--name px-4 py-3.5 font-normal text-[#f5f5f5]">
                      <Link
                        id={`music-school-student-link-${student.id}`}
                        href={`/students/${student.id}`}
                        className="music-school-students__name-link inline-flex items-center gap-2 text-[#1b84ff] hover:underline"
                      >
                        <span id={`music-school-students-avatar-${_idx}`} className="music-school-students__avatar flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1b84ff]/10 text-xs lg:text-sm font-normal text-[#1b84ff]">
                          {student.avatar_url ? (
                            <img
                              src={student.avatar_url}
                              alt={student.full_name}
                              id={`music-school-students-img-2-${_idx}`} className="music-school-students__img-2 h-full w-full object-cover"
                            />
                          ) : (
                            <i id={`music-school-students-avatar-icon-${_idx}`} className="music-school-students__avatar-icon ri-user-3-line" />
                          )}
                        </span>
                        <span id={`music-school-students-name-text-${_idx}`} className="music-school-students__name-text">
                          {student.full_name}
                        </span>
                      </Link>
                    </td>
                    <td id={`music-school-students-cell-3-${_idx}`} className="music-school-students__cell music-school-students__cell--email px-4 py-3.5 text-[#9a9cae]">
                      {student.email}
                    </td>
                    <td id={`music-school-students-cell-4-${_idx}`} className="music-school-students__cell music-school-students__cell--phone px-4 py-3.5 text-[#9a9cae]">
                      {student.phone || "-"}
                    </td>
                    <td id={`music-school-students-cell-5-${_idx}`} className="music-school-students__cell music-school-students__cell--sessions px-4 py-3.5 font-normal text-[#f5f5f5]">
                      <div id={`music-school-students-box-7-${_idx}`} className="music-school-students__box-7 w-48 space-y-1">
                        <div id={`music-school-students-box-8-${_idx}`} className="music-school-students__box-8 flex items-baseline justify-between gap-2 text-xs lg:text-sm">
                          <span id={`music-school-students-sessions-remaining-${_idx}`} className="music-school-students__sessions-remaining font-normal text-[#f5f5f5]">
                            {stats.totalRemaining}
                            {stats.totalSessions > 0
                              ? ` / ${stats.totalSessions} ครั้ง`
                              : " ครั้ง"}
                            {stats.totalRemaining === 0 ? (
                              <span id={`music-school-students-text-8-${_idx}`} className="music-school-students__text-8 ml-1 text-[11px] text-[#f8285a]">
                                (หมดแล้ว)
                              </span>
                            ) : stats.totalRemaining <= 2 ? (
                              <span id={`music-school-students-text-9-${_idx}`} className="music-school-students__text-9 ml-1 text-[11px] text-[#d97706] dark:text-[#f6c000]">
                                (ใกล้หมด)
                              </span>
                            ) : null}
                          </span>
                          <span id={`music-school-students-packages-count-${_idx}`} className="music-school-students__packages-count shrink-0 text-[11px] text-[#6b6e7f]">
                            ({stats.count} แพ็กเกจ)
                          </span>
                        </div>
                        <PercentBar
                          id={`music-school-student-row-percent-${student.id}`}
                          percent={pct}
                        />
                      </div>
                    </td>
                    <td id={`music-school-students-cell-6-${_idx}`} className="music-school-students__cell music-school-students__cell--status px-4 py-3.5">
                      <StatusBadge
                        id={`music-school-student-badge-${student.id}`}
                        value={student.is_active ? "active" : "inactive"}
                      />
                    </td>
                    <td id={`music-school-students-cell-7-${_idx}`} className="music-school-students__cell music-school-students__cell--actions space-x-2 px-4 py-3.5 text-right">
                      <Button asChild size="sm" className="music-school-students__action-btn h-7 px-2.5">
                        <Link
                          id={`music-school-student-packages-link-${student.id}`}
                          href={`/students/${student.id}`}
                          className="music-school-students__action-link"
                        >
                          <i id={`music-school-students-action-icon-${_idx}`} className="music-school-students__action-icon ri-eye-line" />
                          ดูข้อมูล
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="secondary" className="music-school-students__edit-btn-wrap h-7 bg-[#64748b] px-2.5 text-white hover:bg-[#475569]">
                        <Link
                          id={`music-school-student-edit-btn-${student.id}`}
                          href={`/students/${student.id}/edit`}
                          className="music-school-students__edit-btn"
                        >
                          <i id={`music-school-students-action-icon-2-${_idx}`} className="music-school-students__action-icon ri-edit-line" />
                          แก้ไข
                        </Link>
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination
        idPrefix="music-school-students"
        currentPage={safePage}
        totalItems={filtered.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setCurrentPage(1);
        }}
      />

      <StudentFormModal
        open={modalOpen}
        initialData={editing}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSave}
      />
    </div>
  );
}
