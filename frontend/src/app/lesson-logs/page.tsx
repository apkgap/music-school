"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import CollectionToolbar, {
  GRID_COLS_CLASS,
} from "@/components/CollectionToolbar";
import LessonLogFormModal from "@/components/lesson-logs/LessonLogFormModal";
import PageSkeleton from "@/components/PageSkeleton";
import Pagination from "@/components/Pagination";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useBulkSelection } from "@/hooks/useBulkSelection";
import { useCollectionPreferences } from "@/hooks/useCollectionPreferences";
import { useSchoolData } from "@/hooks/useSchoolData";
import {
  createLessonLog,
  deleteLessonLog,
  fetchLessonLogs,
  fetchStudents,
  fetchTeachers,
  getApiBaseUrl,
} from "@/lib/api";
import type { LessonLog, User } from "@/types/models";

export default function LessonLogsPage() {
  const { data: schoolData, reload } = useSchoolData();
  const [logs, setLogs] = useState<LessonLog[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLessonLogData = useCallback(async () => {
    setLoading(true);
    try {
      const [logItems, studentItems, teacherItems] = await Promise.all([
        fetchLessonLogs(),
        fetchStudents(),
        fetchTeachers(),
      ]);
      setLogs(logItems);
      setStudents(studentItems);
      setTeachers(teacherItems);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLessonLogData();
  }, [loadLessonLogData]);
  const [open, setOpen] = useState(false);

  const {
    viewMode,
    gridColumns,
    pageSize,
    setViewMode,
    setGridColumns,
    setPageSize,
  } = useCollectionPreferences("lesson-logs", {
    viewMode: "list",
    gridColumns: 2,
    pageSize: 12,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [teacherFilter, setTeacherFilter] = useState("all");
  const [studentFilter, setStudentFilter] = useState("all");
  const [instrumentFilter, setInstrumentFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);

  const instruments = useMemo(
    () =>
      Array.from(
        new Set(teachers.map((t) => t.specialty).filter(Boolean) as string[])
      ),
    [teachers]
  );

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = logs.filter((log) => {
      const teacher = teachers.find((t) => t.id === log.teacher_id);
      const student = students.find((s) => s.id === log.student_id);

      if (teacherFilter !== "all" && log.teacher_id !== teacherFilter) {
        return false;
      }
      if (studentFilter !== "all" && log.student_id !== studentFilter) {
        return false;
      }
      if (
        instrumentFilter !== "all" &&
        teacher?.specialty !== instrumentFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${log.topic} ${log.summary ?? ""} ${log.homework ?? ""} ${
          student?.full_name ?? ""
        } ${teacher?.full_name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "oldest") {
        return a.created_at.localeCompare(b.created_at);
      }
      if (sortBy === "topic_asc") {
        return a.topic.localeCompare(b.topic, "th");
      }
      return b.created_at.localeCompare(a.created_at);
    });
  }, [
    logs,
    teachers,
    students,
    searchQuery,
    teacherFilter,
    studentFilter,
    instrumentFilter,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedLogs = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, safePage, pageSize]);

  const bulk = useBulkSelection(paginatedLogs.map((l) => l.id));

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    teacherFilter !== "all" ||
    studentFilter !== "all" ||
    instrumentFilter !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setTeacherFilter("all");
    setStudentFilter("all");
    setInstrumentFilter("all");
    setCurrentPage(1);
  };

  const handleAddLog = async (data: {
    schedule_id: string;
    student_id: string;
    teacher_id: string;
    topic: string;
    summary: string;
    homework: string;
    practice_minutes: number;
    image_path?: string;
    image_size_bytes?: number;
  }) => {
    await createLessonLog(data);
    setCurrentPage(1);
    await Promise.all([loadLessonLogData(), reload()]);
  };

  if (loading && logs.length === 0) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-lesson-logs"
      className="music-school-lesson-logs mx-auto max-w-7xl space-y-5"
    >
      <div
        id="music-school-lesson-logs-header"
        className="music-school-lesson-logs__header flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div id="music-school-lesson-logs-header-info" className="music-school-lesson-logs__header-info">
          <div id="music-school-lesson-logs-box" className="music-school-lesson-logs__box flex items-center gap-2.5">
            <h2
              id="music-school-lesson-logs-title"
              className="music-school-lesson-logs__title text-2xl font-normal text-[#f5f5f5]"
            >
              บันทึกผลการเรียน
            </h2>
            <span
              id="music-school-lesson-logs-count"
              className="music-school-badge music-school-badge--active inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs lg:text-sm font-normal bg-[#17c653]/12 text-[#17c653]"
            >
              {filteredLogs.length} รายการ
            </span>
          </div>
          <p
            id="music-school-lesson-logs-subtitle"
            className="music-school-lesson-logs__subtitle mt-1 text-xs lg:text-sm text-[#9a9cae]"
          >
            สรุปบทเรียน การบ้าน เวลาซ้อม และรูปภาพประกอบ (.webp ~50KB)
          </p>
        </div>

        <Button
          id="music-school-lesson-logs-add-btn"
          type="button"
          onClick={() => setOpen(true)}
          className="music-school-lesson-logs__add-btn gap-1.5"
        >
          <i id="music-school-lesson-logs-add-icon" className="music-school-lesson-logs__add-icon ri-add-line text-base" />
          บันทึกการสอนใหม่
        </Button>
      </div>

      <CollectionToolbar
        idPrefix="music-school-lesson-logs"
        searchQuery={searchQuery}
        searchPlaceholder="ค้นหาหัวข้อ, การบ้าน, ชื่อนักเรียน..."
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
            id: "teacher",
            value: teacherFilter,
            allLabel: "ครูทั้งหมด",
            searchable: true,
            searchPlaceholder: "ค้นหาชื่อครู...",
            emptyText: "ไม่พบครูที่ตรงกับคำค้นหา",
            options: teachers.map((t) => ({
              value: t.id,
              label: t.full_name,
              sublabel: t.specialty,
            })),
            onChange: (val) => {
              setTeacherFilter(val);
              setCurrentPage(1);
            },
          },
          {
            id: "student",
            value: studentFilter,
            allLabel: "นักเรียนทั้งหมด",
            options: students.map((s) => ({ value: s.id, label: s.full_name })),
            onChange: (val) => {
              setStudentFilter(val);
              setCurrentPage(1);
            },
          },
        ]}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetFilters}
        sortValue={sortBy}
        sortOptions={[
          { value: "newest", label: "ล่าสุด-เก่าสุด" },
          { value: "oldest", label: "เก่าสุด-ล่าสุด" },
          { value: "topic_asc", label: "หัวข้อ ก-ฮ" },
        ]}
        onSortChange={(val) => {
          setSortBy(val);
          setCurrentPage(1);
        }}
        selectedCount={bulk.selectedCount}
        onClearSelection={bulk.clearSelection}
        onBulkDelete={() =>
          bulk.runBulkDelete(deleteLessonLog, async () => {
            await Promise.all([loadLessonLogData(), reload()]);
          })
        }
        bulkDeleting={bulk.bulkDeleting}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        gridColumns={gridColumns}
        onGridColumnsChange={setGridColumns}
      />

      {paginatedLogs.length === 0 ? (
        <div
          id="music-school-lesson-logs-empty"
          className="music-school-lesson-logs__empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-lesson-logs-icon" className="music-school-lesson-logs__icon ri-book-open-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p id="music-school-lesson-logs-desc" className="music-school-lesson-logs__desc mt-2 text-xs lg:text-sm font-normal text-[#f5f5f5]">
            ไม่พบบันทึกผลการเรียนที่ตรงกับเงื่อนไข
          </p>
          <Button
            id="music-school-lesson-logs-empty-reset"
            type="button"
            variant="secondary"
            size="sm"
            onClick={resetFilters}
            className="music-school-lesson-logs__btn mt-3 text-[#1b84ff]"
          >
            ล้างตัวกรองทั้งหมด
          </Button>
        </div>
      ) : (
        <div
          id="music-school-lesson-logs-list"
          className={
            viewMode === "grid"
              ? `music-school-lesson-logs__grid ${GRID_COLS_CLASS[gridColumns]}`
              : "music-school-lesson-logs__list space-y-4"
          }
        >
          {paginatedLogs.map((log, _idx) => {
            const student = students.find((s) => s.id === log.student_id);
            const teacher = teachers.find((t) => t.id === log.teacher_id);

            return (
              <Card
                key={log.id}
                id={`music-school-lesson-log-card-${log.id}`}
                className="music-school-lesson-logs__card flex flex-col justify-between p-5"
              >
                <div id={`music-school-lesson-logs-box-2-${_idx}`} className="music-school-lesson-logs__box-2">
                  <div id={`music-school-lesson-logs-card-header-${_idx}`} className="music-school-lesson-logs__card-header flex flex-wrap items-start justify-between gap-2">
                    <div id={`music-school-lesson-logs-box-3-${_idx}`} className="music-school-lesson-logs__box-3 flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        aria-label={`เลือก ${log.topic}`}
                        checked={bulk.selectedSet.has(log.id)}
                        onChange={() => bulk.toggleOne(log.id)}
                        id={`music-school-lesson-logs-input-${_idx}`} className="music-school-lesson-logs__input h-4 w-4 shrink-0 rounded border-[#1e2028] accent-[#1b84ff]"
                      />
                      <h3
                        id={`music-school-lesson-log-topic-${log.id}`}
                        className="music-school-lesson-logs__topic text-base font-normal text-[#f5f5f5]"
                      >
                        {log.topic}
                      </h3>
                    </div>
                    {log.practice_minutes !== undefined && (
                      <span
                        id={`music-school-lesson-log-practice-${log.id}`}
                        className="music-school-lesson-logs__practice-pill inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#1b84ff]/10 px-3 py-1 text-xs lg:text-sm font-normal text-[#1b84ff]"
                      >
                        <i id={`music-school-lesson-logs-practice-icon-${_idx}`} className="music-school-lesson-logs__practice-icon ri-time-line" />
                        ซ้อมวันละ {log.practice_minutes} นาที
                      </span>
                    )}
                  </div>

                  <p id={`music-school-lesson-logs-meta-${_idx}`} className="music-school-lesson-logs__meta mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs lg:text-sm text-[#9a9cae]">
                    <span id={`music-school-lesson-logs-meta-item-${_idx}`} className="music-school-lesson-logs__meta-item inline-flex items-center gap-1">
                      <i id={`music-school-lesson-logs-meta-icon-${_idx}`} className="music-school-lesson-logs__meta-icon ri-user-3-line text-[#6b6e7f]" />
                      นักเรียน: {student?.full_name}
                    </span>
                    <span id={`music-school-lesson-logs-meta-item-2-${_idx}`} className="music-school-lesson-logs__meta-item inline-flex items-center gap-1">
                      <i id={`music-school-lesson-logs-meta-icon-2-${_idx}`} className="music-school-lesson-logs__meta-icon ri-user-star-line text-[#6b6e7f]" />
                      ครูผู้สอน: {teacher?.full_name}
                    </span>
                  </p>

                  {log.summary && (
                    <p id={`music-school-lesson-logs-summary-${_idx}`} className="music-school-lesson-logs__summary mt-3 text-xs lg:text-sm leading-relaxed text-[#f5f5f5]/90">
                      {log.summary}
                    </p>
                  )}
                </div>

                <div id={`music-school-lesson-logs-box-4-${_idx}`} className="music-school-lesson-logs__box-4">
                  {log.homework && (
                    <div
                      id={`music-school-lesson-log-homework-${log.id}`}
                      className="music-school-lesson-logs__homework mt-3 rounded-lg bg-[#a855f7]/15 px-3.5 py-2.5 text-xs lg:text-sm text-[#c084fc]"
                    >
                      <span id={`music-school-lesson-logs-homework-label-${_idx}`} className="music-school-lesson-logs__homework-label font-normal">
                        การบ้าน:{" "}
                      </span>
                      <span id={`music-school-lesson-logs-homework-text-${_idx}`} className="music-school-lesson-logs__homework-text text-[#f5f5f5]">
                        {log.homework}
                      </span>
                    </div>
                  )}

                  {log.image_path && (
                    <div
                      id={`music-school-lesson-log-media-${log.id}`}
                      className="music-school-lesson-logs__media mt-4 rounded-lg bg-[#16181f] p-3"
                    >
                      <img
                        id={`music-school-lesson-log-image-${log.id}`}
                        src={
                          log.image_path.startsWith("http") ||
                          log.image_path.startsWith("/") ||
                          log.image_path.startsWith("blob:")
                            ? log.image_path
                            : `${getApiBaseUrl()}/uploads/${log.image_path}`
                        }
                        alt={log.topic}
                        className="music-school-lesson-logs__image max-h-64 rounded-md object-contain"
                      />
                      {log.image_size_bytes && (
                        <p id={`music-school-lesson-logs-image-size-${_idx}`} className="music-school-lesson-logs__image-size mt-2 text-xs lg:text-sm text-[#6b6e7f]">
                          ขนาดไฟล์: {(log.image_size_bytes / 1024).toFixed(1)}{" "}
                          KB
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Pagination
        idPrefix="music-school-lesson-logs"
        currentPage={safePage}
        totalItems={filteredLogs.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setCurrentPage(1);
        }}
      />

      <LessonLogFormModal
        open={open}
        schedules={schoolData.schedules}
        enrollments={schoolData.enrollments}
        students={students}
        onClose={() => setOpen(false)}
        onSubmit={handleAddLog}
      />
    </div>
  );
}
