"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import CollectionToolbar, {
  GRID_COLS_CLASS,
} from "@/components/CollectionToolbar";
import CourseFormModal from "@/components/courses/CourseFormModal";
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
import { createCourse, deleteCourse, fetchCourses, updateCourse } from "@/lib/api";
import type { Course, CourseLevel } from "@/types/models";

const LEVEL_LABEL: Record<CourseLevel, string> = {
  beginner: "เริ่มต้น",
  intermediate: "กลาง",
  advanced: "สูง",
  all: "ทุกระดับ",
};

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    try {
      const items = await fetchCourses();
      setCourses(items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);

  const {
    viewMode,
    gridColumns,
    pageSize,
    setViewMode,
    setGridColumns,
    setPageSize,
  } = useCollectionPreferences("courses", {
    viewMode: "grid",
    gridColumns: 3,
    pageSize: 12,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [instrumentFilter, setInstrumentFilter] = useState("all");
  const [levelFilter, setLevelFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("title_asc");
  const [currentPage, setCurrentPage] = useState(1);

  const instruments = useMemo(
    () => Array.from(new Set(courses.map((c) => c.instrument))),
    [courses]
  );

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = courses.filter((c) => {
      if (instrumentFilter !== "all" && c.instrument !== instrumentFilter) {
        return false;
      }
      if (levelFilter !== "all" && c.level !== levelFilter) {
        return false;
      }
      if (statusFilter === "active" && !c.is_active) return false;
      if (statusFilter === "inactive" && c.is_active) return false;
      if (q) {
        const hay = `${c.title} ${c.description ?? ""} ${c.instrument} ${
          LEVEL_LABEL[c.level] ?? c.level
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "title_desc") return b.title.localeCompare(a.title, "th");
      if (sortBy === "price_asc") return a.price - b.price;
      if (sortBy === "price_desc") return b.price - a.price;
      if (sortBy === "newest") return b.created_at.localeCompare(a.created_at);
      return a.title.localeCompare(b.title, "th");
    });
  }, [courses, searchQuery, instrumentFilter, levelFilter, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredCourses.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCourses = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredCourses.slice(start, start + pageSize);
  }, [filteredCourses, safePage, pageSize]);

  const bulk = useBulkSelection(paginatedCourses.map((c) => c.id));

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    instrumentFilter !== "all" ||
    levelFilter !== "all" ||
    statusFilter !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setInstrumentFilter("all");
    setLevelFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  const handleSave = async (data: {
    title: string;
    description: string;
    instrument: string;
    level: CourseLevel;
    duration_minutes: number;
    default_sessions: number;
    price: number;
  }) => {
    if (editing) {
      await updateCourse(editing.id, { ...data, is_active: editing.is_active });
      setEditing(null);
    } else {
      await createCourse(data);
      setCurrentPage(1);
    }
    await loadCourses();
  };

  if (loading && courses.length === 0) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-courses"
      className="music-school-courses mx-auto max-w-7xl space-y-5"
    >
      <div
        id="music-school-courses-header"
        className="music-school-courses__header flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div id="music-school-courses-header-info" className="music-school-courses__header-info">
          <div id="music-school-courses-title-row" className="music-school-courses__title-row flex items-center gap-2.5">
            <h2
              id="music-school-courses-title"
              className="music-school-courses__title text-2xl font-normal text-[#f5f5f5]"
            >
              คอร์สเรียน
            </h2>
            <span
              id="music-school-courses-count"
              className="music-school-badge music-school-badge--active inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs lg:text-sm font-normal bg-[#17c653]/12 text-[#17c653]"
            >
              {filteredCourses.length} คอร์ส
            </span>
          </div>
          <p
            id="music-school-courses-subtitle"
            className="music-school-courses__subtitle mt-1 text-xs lg:text-sm text-[#9a9cae]"
          >
            จัดการคอร์สเรียนดนตรี ระดับเวลาเรียน และอัตราค่าบริการ
          </p>
        </div>

        <Button
          id="music-school-courses-add-btn"
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="music-school-courses__add-btn gap-1.5"
        >
          <i id="music-school-courses-add-icon" className="music-school-courses__add-icon ri-add-line text-base" />
          เพิ่มคอร์สเรียน
        </Button>
      </div>

      <CollectionToolbar
        idPrefix="music-school-courses"
        searchQuery={searchQuery}
        searchPlaceholder="ค้นหาชื่อคอร์ส, คำอธิบาย..."
        onSearchChange={(val) => {
          setSearchQuery(val);
          setCurrentPage(1);
        }}
        filters={[
          {
            id: "instrument",
            value: instrumentFilter,
            allLabel: "ทุกเครื่องดนตรี",
            options: instruments.map((inst) => ({ value: inst, label: inst })),
            onChange: (val) => {
              setInstrumentFilter(val);
              setCurrentPage(1);
            },
          },
          {
            id: "level",
            value: levelFilter,
            allLabel: "ทุกระดับ",
            options: [
              { value: "beginner", label: "Beginner (เริ่มต้น)" },
              { value: "intermediate", label: "Intermediate (กลาง)" },
              { value: "advanced", label: "Advanced (สูง)" },
              { value: "all", label: "ทุกระดับ (All)" },
            ],
            onChange: (val) => {
              setLevelFilter(val);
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
          { value: "title_asc", label: "ชื่อคอร์ส ก-ฮ" },
          { value: "title_desc", label: "ชื่อคอร์ส ฮ-ก" },
          { value: "price_asc", label: "ราคาต่ำ-สูง" },
          { value: "price_desc", label: "ราคาสูง-ต่ำ" },
          { value: "newest", label: "ล่าสุด" },
        ]}
        onSortChange={(val) => {
          setSortBy(val);
          setCurrentPage(1);
        }}
        selectedCount={bulk.selectedCount}
        onClearSelection={bulk.clearSelection}
        onBulkDelete={() => bulk.runBulkDelete(deleteCourse, loadCourses)}
        bulkDeleting={bulk.bulkDeleting}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        gridColumns={gridColumns}
        onGridColumnsChange={setGridColumns}
      />

      {paginatedCourses.length === 0 ? (
        <div
          id="music-school-courses-empty"
          className="music-school-courses__empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-courses-icon" className="music-school-courses__icon ri-music-2-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p id="music-school-courses-desc" className="music-school-courses__desc mt-2 text-xs lg:text-sm font-normal text-[#f5f5f5]">
            ไม่พบคอร์สเรียนที่ตรงกับเงื่อนไข
          </p>
          <Button
            id="music-school-courses-empty-reset"
            type="button"
            variant="secondary"
            size="sm"
            onClick={resetFilters}
            className="music-school-courses__btn mt-3 text-[#1b84ff]"
          >
            ล้างตัวกรองทั้งหมด
          </Button>
        </div>
      ) : viewMode === "grid" ? (
        <div
          id="music-school-courses-grid"
          className={`music-school-courses__grid ${GRID_COLS_CLASS[gridColumns]}`}
        >
          {paginatedCourses.map((course, _idx) => (
            <Card
              key={course.id}
              id={`music-school-course-card-${course.id}`}
              className="music-school-courses__card flex flex-col justify-between p-5"
            >
              <div id={`music-school-courses-card-body-${_idx}`} className="music-school-courses__card-body">
                <div id={`music-school-courses-card-top-${_idx}`} className="music-school-courses__card-top flex items-start justify-between gap-2">
                  <span id={`music-school-courses-meta-pill-${_idx}`} className="music-school-courses__meta-pill inline-flex items-center gap-1.5 rounded-md bg-[#1b84ff]/10 px-2.5 py-0.5 text-xs lg:text-sm font-normal text-[#1b84ff]">
                    <i id={`music-school-courses-meta-icon-${_idx}`} className="music-school-courses__meta-icon ri-music-2-line" />
                    {course.instrument} • {course.level}
                  </span>
                  <StatusBadge
                    id={`music-school-course-badge-${course.id}`}
                    value={course.is_active ? "active" : "inactive"}
                  />
                </div>

                <h3 id={`music-school-courses-card-title-${_idx}`} className="music-school-courses__card-title mt-3.5 text-base font-normal text-[#f5f5f5]">
                  {course.title}
                </h3>
                <p id={`music-school-courses-card-desc-${_idx}`} className="music-school-courses__card-desc mt-1 text-xs lg:text-sm leading-relaxed text-[#9a9cae]">
                  {course.description || "-"}
                </p>
              </div>

              <div id={`music-school-courses-card-footer-${_idx}`} className="music-school-courses__card-footer mt-4 space-y-3 border-t border-[#1e2028] pt-4">
                <div id={`music-school-courses-pricing-${_idx}`} className="music-school-courses__pricing flex items-center justify-between rounded-lg bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#9a9cae]">
                  <span id={`music-school-courses-duration-${_idx}`} className="music-school-courses__duration inline-flex items-center gap-1.5">
                    <i id={`music-school-courses-duration-icon-${_idx}`} className="music-school-courses__duration-icon ri-time-line text-[#6b6e7f]" />
                    {course.default_sessions} ครั้ง ({course.duration_minutes}{" "}
                    นาที)
                  </span>
                  <span id={`music-school-courses-price-${_idx}`} className="music-school-courses__price text-xs lg:text-sm font-normal text-[#f5f5f5]">
                    ฿{course.price.toLocaleString()}
                  </span>
                </div>
                <Button
                  id={`music-school-course-edit-btn-${course.id}`}
                  type="button"
                  variant="link"
                  onClick={() => {
                    setEditing(course);
                    setModalOpen(true);
                  }}
                  className="music-school-courses__edit-btn h-auto justify-start gap-1.5 p-0"
                >
                  <i id={`music-school-courses-edit-icon-${_idx}`} className="music-school-courses__edit-icon ri-edit-line" />
                  แก้ไขคอร์ส
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div
          id="music-school-courses-list"
          className="music-school-courses__list overflow-hidden rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <div id="music-school-courses-box" className="music-school-courses__box overflow-x-auto">
            <Table id="music-school-courses-table" className="music-school-courses__table">
              <TableHeader id="music-school-courses-thead" className="music-school-courses__thead">
                <TableRow id="music-school-courses-row" className="music-school-courses__row">
                  <TableHead id="music-school-courses-th" className="music-school-courses__th w-10 py-3">
                    <input
                      id="music-school-courses-input"
                      type="checkbox"
                      aria-label="เลือกทั้งหมดในหน้านี้"
                      checked={bulk.allVisibleSelected}
                      onChange={bulk.toggleAllVisible}
                      className="music-school-courses__input h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                    />
                  </TableHead>
                  <TableHead id="music-school-courses-th-2" className="music-school-courses__th-2 py-3">คอร์สเรียน</TableHead>
                  <TableHead id="music-school-courses-th-3" className="music-school-courses__th-3 py-3">เครื่องดนตรี / ระดับ</TableHead>
                  <TableHead id="music-school-courses-th-4" className="music-school-courses__th-4 py-3">จำนวนครั้ง / เวลา</TableHead>
                  <TableHead id="music-school-courses-th-5" className="music-school-courses__th-5 py-3 text-right">ราคา</TableHead>
                  <TableHead id="music-school-courses-th-6" className="music-school-courses__th-6 py-3">สถานะ</TableHead>
                  <TableHead id="music-school-courses-th-7" className="music-school-courses__th-7 py-3 text-right">จัดการ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody id="music-school-courses-tbody" className="music-school-courses__tbody">
                {paginatedCourses.map((course, _idx) => (
                  <TableRow
                    key={course.id}
                    id={`music-school-course-row-${course.id}`}
                    className="music-school-courses__row-2 hover:bg-[#16181f]/60"
                  >
                    <TableCell id={`music-school-courses-cell-${_idx}`} className="music-school-courses__cell">
                      <input
                        id={`music-school-courses-input-2-${_idx}`}
                        type="checkbox"
                        aria-label={`เลือก ${course.title}`}
                        checked={bulk.selectedSet.has(course.id)}
                        onChange={() => bulk.toggleOne(course.id)}
                        className="music-school-courses__input-2 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                      />
                    </TableCell>
                    <TableCell id={`music-school-courses-cell-2-${_idx}`} className="music-school-courses__cell-2">
                      <p id={`music-school-courses-desc-2-${_idx}`} className="music-school-courses__desc-2 font-normal text-[#f5f5f5]">{course.title}</p>
                      <p id={`music-school-courses-desc-3-${_idx}`} className="music-school-courses__desc-3 mt-0.5 line-clamp-1 text-xs lg:text-sm text-[#9a9cae]">
                        {course.description || "-"}
                      </p>
                    </TableCell>
                    <TableCell id={`music-school-courses-cell-3-${_idx}`} className="music-school-courses__cell-3 whitespace-nowrap">
                      <span id={`music-school-courses-text-${_idx}`} className="music-school-courses__text inline-flex items-center gap-1 rounded-md bg-[#1b84ff]/10 px-2 py-0.5 font-normal text-[#1b84ff]">
                        {course.instrument} • {course.level}
                      </span>
                    </TableCell>
                    <TableCell id={`music-school-courses-cell-4-${_idx}`} className="music-school-courses__cell-4 whitespace-nowrap text-[#9a9cae]">
                      {course.default_sessions} ครั้ง ({course.duration_minutes}{" "}
                      นาที)
                    </TableCell>
                    <TableCell id={`music-school-courses-cell-5-${_idx}`} className="music-school-courses__cell-5 whitespace-nowrap text-right font-normal text-[#f5f5f5]">
                      ฿{course.price.toLocaleString()}
                    </TableCell>
                    <TableCell id={`music-school-courses-cell-6-${_idx}`} className="music-school-courses__cell-6 whitespace-nowrap">
                      <StatusBadge
                        id={`music-school-course-row-badge-${course.id}`}
                        value={course.is_active ? "active" : "inactive"}
                      />
                    </TableCell>
                    <TableCell id={`music-school-courses-cell-7-${_idx}`} className="music-school-courses__cell-7 whitespace-nowrap text-right">
                      <Button
                        id={`music-school-course-row-edit-${course.id}`}
                        type="button"
                        variant="link"
                        onClick={() => {
                          setEditing(course);
                          setModalOpen(true);
                        }}
                        className="music-school-courses__btn-2 h-auto gap-1 p-0"
                      >
                        <i id={`music-school-courses-icon-2-${_idx}`} className="music-school-courses__icon-2 ri-edit-line" aria-hidden="true" />
                        แก้ไข
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <Pagination
        idPrefix="music-school-courses"
        currentPage={safePage}
        totalItems={filteredCourses.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setCurrentPage(1);
        }}
      />

      <CourseFormModal
        open={modalOpen}
        initialData={editing}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSave}
      />
    </div>
  );
}
