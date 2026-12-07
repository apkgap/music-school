"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import CollectionToolbar, {
  GRID_COLS_CLASS,
} from "@/components/CollectionToolbar";
import PageSkeleton from "@/components/PageSkeleton";
import Pagination from "@/components/Pagination";
import StatusBadge from "@/components/StatusBadge";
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
import { deleteUser, fetchTeachers } from "@/lib/api";
import type { User } from "@/types/models";

export default function TeachersPage() {
  const { reload } = useSchoolData();
  const [teachers, setTeachers] = useState<User[]>([]);
  const [teachersLoading, setTeachersLoading] = useState(true);

  const loadTeachers = useCallback(async () => {
    setTeachersLoading(true);
    try {
      const items = await fetchTeachers();
      setTeachers(items);
    } finally {
      setTeachersLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTeachers();
  }, [loadTeachers]);
  const {
    viewMode,
    gridColumns,
    pageSize,
    setViewMode,
    setGridColumns,
    setPageSize,
  } = useCollectionPreferences("teachers", {
    viewMode: "list",
    gridColumns: 3,
    pageSize: 12,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [specialtyFilter, setSpecialtyFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name_asc");
  const [currentPage, setCurrentPage] = useState(1);

  const specialties = useMemo(
    () =>
      Array.from(
        new Set(teachers.map((t) => t.specialty).filter(Boolean) as string[])
      ),
    [teachers]
  );

  const filteredTeachers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = teachers.filter((t) => {
      if (specialtyFilter !== "all" && t.specialty !== specialtyFilter) {
        return false;
      }
      if (statusFilter === "active" && !t.is_active) return false;
      if (statusFilter === "inactive" && t.is_active) return false;
      if (q) {
        const hay = `${t.full_name} ${t.email} ${t.specialty ?? ""} ${
          t.phone ?? ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "name_desc") return b.full_name.localeCompare(a.full_name, "th");
      if (sortBy === "newest") return b.created_at.localeCompare(a.created_at);
      return a.full_name.localeCompare(b.full_name, "th");
    });
  }, [teachers, searchQuery, specialtyFilter, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredTeachers.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTeachers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredTeachers.slice(start, start + pageSize);
  }, [filteredTeachers, safePage, pageSize]);

  const bulk = useBulkSelection(paginatedTeachers.map((t) => t.id));

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    specialtyFilter !== "all" ||
    statusFilter !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setSpecialtyFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  if (teachersLoading && teachers.length === 0) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-teachers"
      className="music-school-teachers mx-auto max-w-7xl space-y-5"
    >
      <div
        id="music-school-teachers-header"
        className="music-school-teachers__header flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div id="music-school-teachers-header-info" className="music-school-teachers__header-info">
          <div id="music-school-teachers-title-row" className="music-school-teachers__title-row flex items-center gap-2.5">
            <h2
              id="music-school-teachers-title"
              className="music-school-teachers__title text-2xl font-normal text-[#f5f5f5]"
            >
              ครูผู้สอน
            </h2>
            <span
              id="music-school-teachers-count"
              className="music-school-badge music-school-badge--active inline-flex items-center gap-1 rounded-full border border-[#17c653]/25 bg-[#17c653]/15 px-2.5 py-0.5 text-xs lg:text-sm font-normal text-[#17c653]"
            >
              {filteredTeachers.length} คน
            </span>
          </div>
          <p
            id="music-school-teachers-subtitle"
            className="music-school-teachers__subtitle mt-1 text-xs lg:text-sm text-[#9a9cae]"
          >
            รายชื่อครูผู้สอนและความถนัดทางดนตรี (Specialty)
          </p>
        </div>
        <Button asChild size="default" className="music-school-teachers__add-btn-wrap">
          <Link id="music-school-teachers-add-btn" className="music-school-teachers__add-btn" href="/teachers/new">
            <i id="music-school-teachers-add-icon" className="music-school-teachers__add-icon ri-add-line text-base" />
            เพิ่มครูผู้สอน
          </Link>
        </Button>
      </div>

      <CollectionToolbar
        idPrefix="music-school-teachers"
        searchQuery={searchQuery}
        searchPlaceholder="ค้นหาชื่อครู, ความถนัด, อีเมล..."
        onSearchChange={(val) => {
          setSearchQuery(val);
          setCurrentPage(1);
        }}
        filters={[
          {
            id: "specialty",
            value: specialtyFilter,
            allLabel: "ทุกความถนัด",
            options: specialties.map((sp) => ({ value: sp, label: sp })),
            onChange: (val) => {
              setSpecialtyFilter(val);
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
            await Promise.all([loadTeachers(), reload()]);
          })
        }
        bulkDeleting={bulk.bulkDeleting}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        gridColumns={gridColumns}
        onGridColumnsChange={setGridColumns}
      />

      {paginatedTeachers.length === 0 ? (
        <div
          id="music-school-teachers-empty"
          className="music-school-teachers__empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-teachers-icon" className="music-school-teachers__icon ri-user-star-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p id="music-school-teachers-desc" className="music-school-teachers__desc mt-2 text-xs lg:text-sm font-normal text-[#f5f5f5]">
            ไม่พบครูผู้สอนที่ตรงกับเงื่อนไข
          </p>
          <Button
            id="music-school-teachers-empty-reset"
            type="button"
            variant="secondary"
            size="sm"
            onClick={resetFilters}
            className="music-school-teachers__empty-reset mt-3 text-[#1b84ff]"
          >
            ล้างตัวกรองทั้งหมด
          </Button>
        </div>
      ) : viewMode === "grid" ? (
        <div
          id="music-school-teachers-grid"
          className={`music-school-teachers__grid ${GRID_COLS_CLASS[gridColumns]}`}
        >
          {paginatedTeachers.map((t, _idx) => (
            <Card
              key={t.id}
              id={`music-school-teacher-card-${t.id}`}
              className="music-school-teachers__card flex flex-col justify-between p-5"
            >
              <div id={`music-school-teachers-box-${_idx}`} className="music-school-teachers__box">
              <div id={`music-school-teachers-card-header-${_idx}`} className="music-school-teachers__card-header flex items-start justify-between gap-2">
                <div id={`music-school-teachers-profile-${_idx}`} className="music-school-teachers__profile flex min-w-0 items-center gap-2.5">
                  <input
                    type="checkbox"
                    aria-label={`เลือก ${t.full_name}`}
                    checked={bulk.selectedSet.has(t.id)}
                    onChange={() => bulk.toggleOne(t.id)}
                    id={`music-school-teachers-input-${_idx}`} className="music-school-teachers__input h-4 w-4 shrink-0 rounded border-[#1e2028] accent-[#1b84ff]"
                  />
                  <Link
                    id={`music-school-teacher-card-link-${t.id}`}
                    href={`/teachers/${t.id}`}
                    className="music-school-teachers__link flex min-w-0 items-center gap-3 text-[#f5f5f5] hover:text-[#1b84ff]"
                  >
                    <span id={`music-school-teachers-avatar-${_idx}`} className="music-school-teachers__avatar flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1b84ff]/10 text-[#1b84ff]">
                      {t.avatar_url ? (
                        <img
                          src={t.avatar_url}
                          alt={t.full_name}
                          id={`music-school-teachers-img-${_idx}`} className="music-school-teachers__img h-full w-full object-cover"
                        />
                      ) : (
                        <i id={`music-school-teachers-avatar-icon-${_idx}`} className="music-school-teachers__avatar-icon ri-user-star-line text-lg" />
                      )}
                    </span>
                    <div id={`music-school-teachers-identity-${_idx}`} className="music-school-teachers__identity min-w-0">
                      <h3 id={`music-school-teachers-name-${_idx}`} className="music-school-teachers__name truncate text-xs lg:text-sm font-normal">
                        {t.full_name}
                      </h3>
                      <p id={`music-school-teachers-specialty-${_idx}`} className="music-school-teachers__specialty truncate text-xs lg:text-sm font-normal text-[#1b84ff]">
                        {t.specialty || "ไม่ระบุความถนัด"}
                      </p>
                    </div>
                  </Link>
                </div>
                <StatusBadge
                  id={`music-school-teacher-badge-${t.id}`}
                  value={t.is_active ? "active" : "inactive"}
                />
              </div>

              <div id={`music-school-teachers-contacts-${_idx}`} className="music-school-teachers__contacts mt-4 space-y-1.5 rounded-lg bg-[#16181f] p-3 text-xs lg:text-sm text-[#9a9cae]">
                <p id={`music-school-teachers-contact-row-${_idx}`} className="music-school-teachers__contact-row flex items-center justify-between gap-2">
                  <span id={`music-school-teachers-text-${_idx}`} className="music-school-teachers__text inline-flex shrink-0 items-center gap-1.5">
                    <i id={`music-school-teachers-contact-icon-${_idx}`} className="music-school-teachers__contact-icon ri-mail-line text-[#6b6e7f]" />
                    อีเมล
                  </span>
                  <span id={`music-school-teachers-contact-value-${_idx}`} className="music-school-teachers__contact-value truncate font-normal text-[#f5f5f5]">
                    {t.email}
                  </span>
                </p>
                <p id={`music-school-teachers-contact-row-2-${_idx}`} className="music-school-teachers__contact-row flex items-center justify-between gap-2">
                  <span id={`music-school-teachers-text-2-${_idx}`} className="music-school-teachers__text-2 inline-flex shrink-0 items-center gap-1.5">
                    <i id={`music-school-teachers-contact-icon-2-${_idx}`} className="music-school-teachers__contact-icon ri-phone-line text-[#6b6e7f]" />
                    เบอร์โทร
                  </span>
                  <span id={`music-school-teachers-contact-value-2-${_idx}`} className="music-school-teachers__contact-value font-normal text-[#f5f5f5]">
                    {t.phone || "-"}
                  </span>
                </p>
              </div>
              </div>
              <div id={`music-school-teachers-box-2-${_idx}`} className="music-school-teachers__box-2 mt-4 flex items-center justify-between border-t border-[#1e2028] pt-3">
                <Link
                  id={`music-school-teacher-card-view-${t.id}`}
                  href={`/teachers/${t.id}`}
                  className="music-school-teachers__link-2 inline-flex items-center gap-1 text-xs lg:text-sm font-normal text-[#1b84ff] hover:underline"
                >
                  <i id={`music-school-teachers-icon-2-${_idx}`} className="music-school-teachers__icon-2 ri-eye-line" />
                  ดูข้อมูล
                </Link>
                <Link
                  id={`music-school-teacher-card-edit-${t.id}`}
                  href={`/teachers/${t.id}/edit`}
                  className="music-school-teachers__link-3 inline-flex items-center gap-1 text-xs lg:text-sm font-normal text-[#9a9cae] hover:text-[#f5f5f5]"
                >
                  <i id={`music-school-teachers-icon-3-${_idx}`} className="music-school-teachers__icon-3 ri-edit-line" />
                  แก้ไข
                </Link>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div
          id="music-school-teachers-list"
          className="music-school-teachers__list overflow-hidden rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <Table id="music-school-teachers-table" className="music-school-teachers__table">
            <TableHeader id="music-school-teachers-thead" className="music-school-teachers__thead">
              <TableRow id="music-school-teachers-row" className="music-school-teachers__row hover:bg-transparent">
                <TableHead id="music-school-teachers-th" className="music-school-teachers__th w-10">
                  <input
                    id="music-school-teachers-input-2"
                    type="checkbox"
                    aria-label="เลือกทั้งหมดในหน้านี้"
                    checked={bulk.allVisibleSelected}
                    onChange={bulk.toggleAllVisible}
                    className="music-school-teachers__input-2 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                  />
                </TableHead>
                <TableHead id="music-school-teachers-th-2" className="music-school-teachers__th-2">ชื่อ-นามสกุล</TableHead>
                <TableHead id="music-school-teachers-th-3" className="music-school-teachers__th-3">ความถนัด</TableHead>
                <TableHead id="music-school-teachers-th-4" className="music-school-teachers__th-4">อีเมล</TableHead>
                <TableHead id="music-school-teachers-th-5" className="music-school-teachers__th-5">เบอร์โทร</TableHead>
                <TableHead id="music-school-teachers-th-6" className="music-school-teachers__th-6">สถานะ</TableHead>
                <TableHead id="music-school-teachers-th-7" className="music-school-teachers__th-7 text-right">จัดการ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody id="music-school-teachers-tbody" className="music-school-teachers__tbody">
              {paginatedTeachers.map((t, _idx) => (
                <TableRow
                  key={t.id}
                  id={`music-school-teacher-row-${t.id}`}
                  className="music-school-teachers__row-2"
                >
                  <TableCell id={`music-school-teachers-cell-${_idx}`} className="music-school-teachers__cell">
                    <input
                      id={`music-school-teachers-input-3-${_idx}`}
                      type="checkbox"
                      aria-label={`เลือก ${t.full_name}`}
                      checked={bulk.selectedSet.has(t.id)}
                      onChange={() => bulk.toggleOne(t.id)}
                      className="music-school-teachers__input-3 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                    />
                  </TableCell>
                  <TableCell id={`music-school-teachers-cell-2-${_idx}`} className="music-school-teachers__cell-2 font-normal text-[#f5f5f5]">
                    <Link
                      id={`music-school-teacher-link-${t.id}`}
                      href={`/teachers/${t.id}`}
                      className="music-school-teachers__link-4 inline-flex items-center gap-2 text-[#1b84ff] hover:underline"
                    >
                      <span id={`music-school-teachers-text-3-${_idx}`} className="music-school-teachers__text-3 flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1b84ff]/10 text-xs lg:text-sm font-normal text-[#1b84ff]">
                        {t.avatar_url ? (
                          <img
                            id={`music-school-teachers-img-2-${_idx}`}
                            src={t.avatar_url}
                            alt={t.full_name}
                            className="music-school-teachers__img-2 h-full w-full object-cover"
                          />
                        ) : (
                          <i id={`music-school-teachers-icon-4-${_idx}`} className="music-school-teachers__icon-4 ri-user-star-line" />
                        )}
                      </span>
                      <span id={`music-school-teachers-text-4-${_idx}`} className="music-school-teachers__text-4">{t.full_name}</span>
                    </Link>
                  </TableCell>
                  <TableCell id={`music-school-teachers-cell-3-${_idx}`} className="music-school-teachers__cell-3 whitespace-nowrap font-normal text-[#1b84ff]">
                    {t.specialty || "-"}
                  </TableCell>
                  <TableCell id={`music-school-teachers-cell-4-${_idx}`} className="music-school-teachers__cell-4 whitespace-nowrap text-[#9a9cae]">
                    {t.email}
                  </TableCell>
                  <TableCell id={`music-school-teachers-cell-5-${_idx}`} className="music-school-teachers__cell-5 whitespace-nowrap text-[#9a9cae]">
                    {t.phone || "-"}
                  </TableCell>
                  <TableCell id={`music-school-teachers-cell-6-${_idx}`} className="music-school-teachers__cell-6 whitespace-nowrap">
                    <StatusBadge
                      id={`music-school-teacher-row-badge-${t.id}`}
                      value={t.is_active ? "active" : "inactive"}
                    />
                  </TableCell>
                  <TableCell id={`music-school-teachers-cell-7-${_idx}`} className="music-school-teachers__cell-7 whitespace-nowrap space-x-2 text-right">
                    <Button asChild size="sm" className="music-school-teachers__view-btn h-7 px-2.5">
                      <Link id={`music-school-teacher-row-view-${t.id}`} className="music-school-teachers__link-5" href={`/teachers/${t.id}`}>
                        <i id={`music-school-teachers-icon-5-${_idx}`} className="music-school-teachers__icon-5 ri-eye-line" />
                        ดูข้อมูล
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="secondary" className="music-school-teachers__edit-btn h-7 bg-[#64748b] px-2.5 text-white hover:bg-[#475569]">
                      <Link id={`music-school-teacher-row-edit-${t.id}`} className="music-school-teachers__link-6" href={`/teachers/${t.id}/edit`}>
                        <i id={`music-school-teachers-icon-6-${_idx}`} className="music-school-teachers__icon-6 ri-edit-line" />
                        แก้ไข
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination
        idPrefix="music-school-teachers"
        currentPage={safePage}
        totalItems={filteredTeachers.length}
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
