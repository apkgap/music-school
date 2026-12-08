"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import CollectionToolbar, {
  GRID_COLS_CLASS,
} from "@/components/CollectionToolbar";
import LessonLogFormModal from "@/components/lesson-logs/LessonLogFormModal";
import Modal from "@/components/Modal";
import PageSkeleton from "@/components/PageSkeleton";
import Pagination from "@/components/Pagination";
import { Badge } from "@/components/ui/badge";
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
import {
  createLessonLog,
  deleteLessonLog,
  fetchLessonLogs,
  fetchStudents,
  fetchTeachers,
  getApiBaseUrl,
  updateLessonLog,
} from "@/lib/api";
import type { LessonLog, User } from "@/types/models";

const thaiDate = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

function resolveImageUrl(path: string): string {
  if (
    path.startsWith("http") ||
    path.startsWith("/") ||
    path.startsWith("blob:")
  ) {
    return path;
  }
  return `${getApiBaseUrl()}/uploads/${path}`;
}

export default function LessonLogsPage() {
  const { data: schoolData, reload } = useSchoolData();
  const [logs, setLogs] = useState<LessonLog[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<LessonLog | null>(null);
  const [previewLog, setPreviewLog] = useState<LessonLog | null>(null);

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

  const {
    viewMode,
    gridColumns,
    pageSize,
    setViewMode,
    setGridColumns,
    setPageSize,
  } = useCollectionPreferences("lesson-logs", {
    viewMode: "list",
    gridColumns: 3,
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

  const studentsById = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );
  const teachersById = useMemo(
    () => new Map(teachers.map((t) => [t.id, t])),
    [teachers]
  );

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = logs.filter((log) => {
      const teacher = teachersById.get(log.teacher_id);
      const student = studentsById.get(log.student_id);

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
    teachersById,
    studentsById,
    searchQuery,
    teacherFilter,
    studentFilter,
    instrumentFilter,
    sortBy,
  ]);

  const stats = useMemo(() => {
    const withImages = filteredLogs.filter((l) => Boolean(l.image_path)).length;
    const withMinutes = filteredLogs.filter(
      (l) => typeof l.practice_minutes === "number" && l.practice_minutes > 0
    );
    const avgMinutes =
      withMinutes.length > 0
        ? Math.round(
            withMinutes.reduce((acc, l) => acc + (l.practice_minutes ?? 0), 0) /
              withMinutes.length
          )
        : 0;
    return { total: filteredLogs.length, withImages, avgMinutes };
  }, [filteredLogs]);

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
    if (editingLog) {
      await updateLessonLog(editingLog.id, {
        topic: data.topic,
        summary: data.summary,
        homework: data.homework,
        practice_minutes: data.practice_minutes,
        image_path: data.image_path,
        image_size_bytes: data.image_size_bytes,
      });
    } else {
      await createLessonLog(data);
      setCurrentPage(1);
    }
    await Promise.all([loadLessonLogData(), reload()]);
  };

  const openCreateModal = () => {
    setEditingLog(null);
    setOpen(true);
  };

  const openEditModal = (log: LessonLog) => {
    setEditingLog(log);
    setPreviewLog(null);
    setOpen(true);
  };

  if (loading && logs.length === 0) {
    return <PageSkeleton variant="cards" />;
  }

  const previewStudent = previewLog ? studentsById.get(previewLog.student_id) : undefined;
  const previewTeacher = previewLog ? teachersById.get(previewLog.teacher_id) : undefined;

  return (
    <div
      id="music-school-lesson-logs"
      className="music-school-lesson-logs mx-auto max-w-7xl space-y-5"
    >
      {/* Header */}
      <div
        id="music-school-lesson-logs-header"
        className="music-school-lesson-logs__header flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div
          id="music-school-lesson-logs-header-info"
          className="music-school-lesson-logs__header-info"
        >
          <div
            id="music-school-lesson-logs-title-row"
            className="music-school-lesson-logs__title-row flex items-center gap-2.5"
          >
            <h1
              id="music-school-lesson-logs-title"
              className="music-school-lesson-logs__title text-xl font-normal text-[#f5f5f5] lg:text-2xl"
            >
              บันทึกผลการเรียน
            </h1>
            <Badge
              id="music-school-lesson-logs-count"
              variant="success"
              className="music-school-lesson-logs__count"
            >
              {filteredLogs.length} รายการ
            </Badge>
          </div>
          <p
            id="music-school-lesson-logs-subtitle"
            className="music-school-lesson-logs__subtitle mt-1 text-xs text-[#9a9cae] lg:text-sm"
          >
            สรุปบทเรียน การบ้าน เวลาซ้อม และรูปภาพประกอบ (.webp ~50KB)
          </p>
        </div>

        <Button
          id="music-school-lesson-logs-add-btn"
          type="button"
          onClick={openCreateModal}
          className="music-school-lesson-logs__add-btn gap-1.5"
        >
          <i
            id="music-school-lesson-logs-add-icon"
            className="music-school-lesson-logs__add-icon ri-add-line text-base"
            aria-hidden="true"
          />
          บันทึกการสอนใหม่
        </Button>
      </div>

      {/* Summary Stats */}
      <div
        id="music-school-lesson-logs-stats"
        className="music-school-lesson-logs__stats grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        <Card
          id="music-school-lesson-logs-stat-total"
          className="music-school-lesson-logs__stat flex items-center gap-3.5 bg-[#111217] p-4"
        >
          <div
            id="music-school-lesson-logs-stat-total-icon-wrap"
            className="music-school-lesson-logs__stat-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1b84ff]/15 text-[#1b84ff]"
          >
            <i
              id="music-school-lesson-logs-stat-total-icon"
              className="music-school-lesson-logs__stat-icon ri-file-list-3-line text-lg"
              aria-hidden="true"
            />
          </div>
          <div id="music-school-lesson-logs-stat-total-body" className="music-school-lesson-logs__stat-body">
            <p
              id="music-school-lesson-logs-stat-total-label"
              className="music-school-lesson-logs__stat-label text-xs text-[#9a9cae] lg:text-sm"
            >
              บันทึกทั้งหมด (ตามตัวกรอง)
            </p>
            <p
              id="music-school-lesson-logs-stat-total-value"
              className="music-school-lesson-logs__stat-value text-lg font-normal text-[#f5f5f5] lg:text-xl"
            >
              {stats.total} รายการ
            </p>
          </div>
        </Card>

        <Card
          id="music-school-lesson-logs-stat-images"
          className="music-school-lesson-logs__stat flex items-center gap-3.5 bg-[#111217] p-4"
        >
          <div
            id="music-school-lesson-logs-stat-images-icon-wrap"
            className="music-school-lesson-logs__stat-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#17c653]/15 text-[#17c653]"
          >
            <i
              id="music-school-lesson-logs-stat-images-icon"
              className="music-school-lesson-logs__stat-icon ri-image-2-line text-lg"
              aria-hidden="true"
            />
          </div>
          <div id="music-school-lesson-logs-stat-images-body" className="music-school-lesson-logs__stat-body">
            <p
              id="music-school-lesson-logs-stat-images-label"
              className="music-school-lesson-logs__stat-label text-xs text-[#9a9cae] lg:text-sm"
            >
              บันทึกที่มีรูปภาพ (.webp)
            </p>
            <p
              id="music-school-lesson-logs-stat-images-value"
              className="music-school-lesson-logs__stat-value text-lg font-normal text-[#f5f5f5] lg:text-xl"
            >
              {stats.withImages} รายการ
            </p>
          </div>
        </Card>

        <Card
          id="music-school-lesson-logs-stat-practice"
          className="music-school-lesson-logs__stat flex items-center gap-3.5 bg-[#111217] p-4"
        >
          <div
            id="music-school-lesson-logs-stat-practice-icon-wrap"
            className="music-school-lesson-logs__stat-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#a855f7]/15 text-[#c084fc]"
          >
            <i
              id="music-school-lesson-logs-stat-practice-icon"
              className="music-school-lesson-logs__stat-icon ri-time-line text-lg"
              aria-hidden="true"
            />
          </div>
          <div id="music-school-lesson-logs-stat-practice-body" className="music-school-lesson-logs__stat-body">
            <p
              id="music-school-lesson-logs-stat-practice-label"
              className="music-school-lesson-logs__stat-label text-xs text-[#9a9cae] lg:text-sm"
            >
              เวลาซ้อมเฉลี่ยที่แนะนำ
            </p>
            <p
              id="music-school-lesson-logs-stat-practice-value"
              className="music-school-lesson-logs__stat-value text-lg font-normal text-[#f5f5f5] lg:text-xl"
            >
              {stats.avgMinutes} นาที / วัน
            </p>
          </div>
        </Card>
      </div>

      {/* Toolbar */}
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

      {/* Empty / Grid / Table List */}
      {paginatedLogs.length === 0 ? (
        <div
          id="music-school-lesson-logs-empty"
          className="music-school-lesson-logs__empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-lesson-logs-empty-icon"
            className="music-school-lesson-logs__empty-icon ri-book-open-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p
            id="music-school-lesson-logs-empty-text"
            className="music-school-lesson-logs__empty-text mt-2 text-xs font-normal text-[#f5f5f5] lg:text-sm"
          >
            ไม่พบบันทึกผลการเรียนที่ตรงกับเงื่อนไข
          </p>
          <Button
            id="music-school-lesson-logs-empty-reset"
            type="button"
            variant="secondary"
            size="sm"
            onClick={resetFilters}
            className="music-school-lesson-logs__empty-reset mt-3 text-[#1b84ff]"
          >
            ล้างตัวกรองทั้งหมด
          </Button>
        </div>
      ) : viewMode === "grid" ? (
        <div
          id="music-school-lesson-logs-grid"
          className={`music-school-lesson-logs__grid ${GRID_COLS_CLASS[gridColumns]}`}
        >
          {paginatedLogs.map((log, _idx) => {
            const student = studentsById.get(log.student_id);
            const teacher = teachersById.get(log.teacher_id);

            return (
              <Card
                key={log.id}
                id={`music-school-lesson-log-card-${log.id}`}
                className="music-school-lesson-logs__card flex flex-col justify-between bg-[#111217] p-5"
              >
                <div
                  id={`music-school-lesson-logs-card-top-${_idx}`}
                  className="music-school-lesson-logs__card-top space-y-3"
                >
                  <div
                    id={`music-school-lesson-logs-card-header-${_idx}`}
                    className="music-school-lesson-logs__card-header flex items-start justify-between gap-2"
                  >
                    <div
                      id={`music-school-lesson-logs-card-title-wrap-${_idx}`}
                      className="music-school-lesson-logs__card-title-wrap flex min-w-0 items-start gap-2.5"
                    >
                      <input
                        id={`music-school-lesson-logs-input-${_idx}`}
                        type="checkbox"
                        aria-label={`เลือก ${log.topic}`}
                        checked={bulk.selectedSet.has(log.id)}
                        onChange={() => bulk.toggleOne(log.id)}
                        className="music-school-lesson-logs__input mt-1 h-4 w-4 shrink-0 rounded border-[#1e2028] accent-[#1b84ff]"
                      />
                      <div
                        id={`music-school-lesson-logs-card-heading-box-${_idx}`}
                        className="music-school-lesson-logs__card-heading-box min-w-0"
                      >
                        <h3
                          id={`music-school-lesson-log-topic-${log.id}`}
                          className="music-school-lesson-logs__topic truncate text-sm font-normal text-[#f5f5f5] lg:text-base"
                        >
                          {log.topic}
                        </h3>
                        <p
                          id={`music-school-lesson-log-date-${log.id}`}
                          className="music-school-lesson-logs__date mt-0.5 text-xs text-[#6b6e7f] lg:text-sm"
                        >
                          {thaiDate.format(new Date(log.created_at))}
                          {teacher?.specialty ? ` · ${teacher.specialty}` : ""}
                        </p>
                      </div>
                    </div>
                    {log.practice_minutes !== undefined && (
                      <Badge
                        id={`music-school-lesson-log-practice-${log.id}`}
                        className="music-school-lesson-logs__practice-pill shrink-0"
                      >
                        <i
                          id={`music-school-lesson-logs-practice-icon-${_idx}`}
                          className="music-school-lesson-logs__practice-icon ri-time-line"
                          aria-hidden="true"
                        />
                        {log.practice_minutes} นาที/วัน
                      </Badge>
                    )}
                  </div>

                  <div
                    id={`music-school-lesson-logs-card-people-${_idx}`}
                    className="music-school-lesson-logs__card-people space-y-1 rounded-lg bg-[#16181f] p-3 text-xs text-[#9a9cae] lg:text-sm"
                  >
                    <p
                      id={`music-school-lesson-logs-card-student-row-${_idx}`}
                      className="music-school-lesson-logs__card-people-row flex items-center justify-between gap-2"
                    >
                      <span
                        id={`music-school-lesson-logs-card-student-label-${_idx}`}
                        className="music-school-lesson-logs__card-people-label inline-flex items-center gap-1.5"
                      >
                        <i
                          id={`music-school-lesson-logs-meta-icon-${_idx}`}
                          className="music-school-lesson-logs__meta-icon ri-user-3-line text-[#6b6e7f]"
                          aria-hidden="true"
                        />
                        นักเรียน
                      </span>
                      {student ? (
                        <Link
                          id={`music-school-lesson-logs-card-student-link-${log.id}`}
                          href={`/students/${student.id}`}
                          className="music-school-lesson-logs__people-link truncate font-normal text-[#1b84ff] hover:underline"
                        >
                          {student.full_name}
                        </Link>
                      ) : (
                        <span
                          id={`music-school-lesson-logs-card-student-fallback-${log.id}`}
                          className="music-school-lesson-logs__people-fallback text-[#f5f5f5]"
                        >
                          -
                        </span>
                      )}
                    </p>
                    <p
                      id={`music-school-lesson-logs-card-teacher-row-${_idx}`}
                      className="music-school-lesson-logs__card-people-row flex items-center justify-between gap-2"
                    >
                      <span
                        id={`music-school-lesson-logs-card-teacher-label-${_idx}`}
                        className="music-school-lesson-logs__card-people-label inline-flex items-center gap-1.5"
                      >
                        <i
                          id={`music-school-lesson-logs-meta-icon-2-${_idx}`}
                          className="music-school-lesson-logs__meta-icon ri-user-star-line text-[#6b6e7f]"
                          aria-hidden="true"
                        />
                        ครูผู้สอน
                      </span>
                      {teacher ? (
                        <Link
                          id={`music-school-lesson-logs-card-teacher-link-${log.id}`}
                          href={`/teachers/${teacher.id}`}
                          className="music-school-lesson-logs__people-link truncate font-normal text-[#f5f5f5] hover:text-[#1b84ff] hover:underline"
                        >
                          {teacher.full_name}
                        </Link>
                      ) : (
                        <span
                          id={`music-school-lesson-logs-card-teacher-fallback-${log.id}`}
                          className="music-school-lesson-logs__people-fallback text-[#f5f5f5]"
                        >
                          -
                        </span>
                      )}
                    </p>
                  </div>

                  {log.summary && (
                    <p
                      id={`music-school-lesson-logs-summary-${_idx}`}
                      className="music-school-lesson-logs__summary line-clamp-3 text-xs leading-relaxed text-[#f5f5f5]/90 lg:text-sm"
                    >
                      {log.summary}
                    </p>
                  )}

                  {log.homework && (
                    <div
                      id={`music-school-lesson-log-homework-${log.id}`}
                      className="music-school-lesson-logs__homework rounded-lg bg-[#a855f7]/15 px-3 py-2 text-xs text-[#c084fc] lg:text-sm"
                    >
                      <span
                        id={`music-school-lesson-logs-homework-label-${_idx}`}
                        className="music-school-lesson-logs__homework-label font-normal"
                      >
                        การบ้าน:{" "}
                      </span>
                      <span
                        id={`music-school-lesson-logs-homework-text-${_idx}`}
                        className="music-school-lesson-logs__homework-text line-clamp-2 text-[#f5f5f5]"
                      >
                        {log.homework}
                      </span>
                    </div>
                  )}

                  {log.image_path && (
                    <button
                      id={`music-school-lesson-log-media-btn-${log.id}`}
                      type="button"
                      onClick={() => setPreviewLog(log)}
                      className="music-school-lesson-logs__media group block w-full overflow-hidden rounded-lg border border-[#1e2028] bg-[#16181f] p-2 text-left"
                    >
                      <img
                        id={`music-school-lesson-log-image-${log.id}`}
                        src={resolveImageUrl(log.image_path)}
                        alt={log.topic}
                        className="music-school-lesson-logs__image h-40 w-full rounded-md object-cover transition group-hover:scale-[1.02]"
                      />
                    </button>
                  )}
                </div>

                <div
                  id={`music-school-lesson-logs-card-footer-${log.id}`}
                  className="music-school-lesson-logs__card-footer mt-4 flex items-center justify-between border-t border-[#1e2028] pt-3"
                >
                  <span
                    id={`music-school-lesson-logs-card-size-${log.id}`}
                    className="music-school-lesson-logs__card-size text-xs text-[#6b6e7f] lg:text-sm"
                  >
                    {log.image_size_bytes
                      ? `รูป ${(log.image_size_bytes / 1024).toFixed(1)} KB`
                      : "ไม่มีรูปแนบ"}
                  </span>
                  <div
                    id={`music-school-lesson-logs-card-actions-${log.id}`}
                    className="music-school-lesson-logs__card-actions flex items-center gap-1.5"
                  >
                    <Button
                      id={`music-school-lesson-log-card-edit-${log.id}`}
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => openEditModal(log)}
                      className="music-school-lesson-logs__card-edit h-7 gap-1 bg-[#64748b] px-2.5 text-xs text-white hover:bg-[#475569] hover:text-white lg:text-sm"
                    >
                      <i
                        id={`music-school-lesson-logs-card-edit-icon-${log.id}`}
                        className="music-school-lesson-logs__card-edit-icon ri-edit-line"
                        aria-hidden="true"
                      />
                      แก้ไข
                    </Button>
                    <Button
                      id={`music-school-lesson-logs-card-view-${log.id}`}
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setPreviewLog(log)}
                      className="music-school-lesson-logs__card-view h-7 px-2 text-xs text-[#1b84ff] lg:text-sm"
                    >
                      <i
                        id={`music-school-lesson-logs-card-view-icon-${log.id}`}
                        className="music-school-lesson-logs__card-view-icon ri-eye-line"
                        aria-hidden="true"
                      />
                      ดูรายละเอียด
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div
          id="music-school-lesson-logs-table-wrap"
          className="music-school-lesson-logs__table-wrap overflow-hidden rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <Table
            id="music-school-lesson-logs-table"
            className="music-school-lesson-logs__table min-w-[760px]"
          >
            <TableHeader
              id="music-school-lesson-logs-thead"
              className="music-school-lesson-logs__thead"
            >
              <TableRow
                id="music-school-lesson-logs-head-row"
                className="music-school-lesson-logs__head-row hover:bg-transparent"
              >
                <TableHead
                  id="music-school-lesson-logs-th-select"
                  className="music-school-lesson-logs__th w-10"
                >
                  <input
                    id="music-school-lesson-logs-select-all"
                    type="checkbox"
                    aria-label="เลือกทั้งหมดในหน้านี้"
                    checked={bulk.allVisibleSelected}
                    onChange={bulk.toggleAllVisible}
                    className="music-school-lesson-logs__select-all h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                  />
                </TableHead>
                <TableHead id="music-school-lesson-logs-th-date" className="music-school-lesson-logs__th">
                  วันที่
                </TableHead>
                <TableHead id="music-school-lesson-logs-th-topic" className="music-school-lesson-logs__th">
                  หัวข้อบทเรียน
                </TableHead>
                <TableHead id="music-school-lesson-logs-th-student" className="music-school-lesson-logs__th">
                  นักเรียน
                </TableHead>
                <TableHead id="music-school-lesson-logs-th-teacher" className="music-school-lesson-logs__th">
                  ครูผู้สอน
                </TableHead>
                <TableHead id="music-school-lesson-logs-th-practice" className="music-school-lesson-logs__th">
                  เวลาซ้อม
                </TableHead>
                <TableHead
                  id="music-school-lesson-logs-th-actions"
                  className="music-school-lesson-logs__th text-right"
                >
                  จัดการ
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              id="music-school-lesson-logs-tbody"
              className="music-school-lesson-logs__tbody"
            >
              {paginatedLogs.map((log, _idx) => {
                const student = studentsById.get(log.student_id);
                const teacher = teachersById.get(log.teacher_id);

                return (
                  <TableRow
                    key={log.id}
                    id={`music-school-lesson-log-row-${log.id}`}
                    className="music-school-lesson-logs__row"
                  >
                    <TableCell
                      id={`music-school-lesson-logs-cell-select-${_idx}`}
                      className="music-school-lesson-logs__cell"
                    >
                      <input
                        id={`music-school-lesson-logs-input-${_idx}`}
                        type="checkbox"
                        aria-label={`เลือก ${log.topic}`}
                        checked={bulk.selectedSet.has(log.id)}
                        onChange={() => bulk.toggleOne(log.id)}
                        className="music-school-lesson-logs__input h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                      />
                    </TableCell>
                    <TableCell
                      id={`music-school-lesson-logs-cell-date-${_idx}`}
                      className="music-school-lesson-logs__cell whitespace-nowrap text-xs text-[#9a9cae] lg:text-sm"
                    >
                      {thaiDate.format(new Date(log.created_at))}
                    </TableCell>
                    <TableCell
                      id={`music-school-lesson-logs-cell-topic-${_idx}`}
                      className="music-school-lesson-logs__cell max-w-[260px]"
                    >
                      <div
                        id={`music-school-lesson-logs-row-topic-wrap-${_idx}`}
                        className="music-school-lesson-logs__row-topic-wrap flex items-center gap-2.5"
                      >
                        {log.image_path && (
                          <img
                            id={`music-school-lesson-log-row-thumb-${log.id}`}
                            src={resolveImageUrl(log.image_path)}
                            alt={log.topic}
                            className="music-school-lesson-logs__row-thumb h-9 w-9 shrink-0 rounded-md border border-[#1e2028] object-cover"
                          />
                        )}
                        <div
                          id={`music-school-lesson-logs-row-topic-text-${_idx}`}
                          className="music-school-lesson-logs__row-topic-text min-w-0"
                        >
                          <p
                            id={`music-school-lesson-log-topic-${log.id}`}
                            className="music-school-lesson-logs__topic truncate font-normal text-[#f5f5f5]"
                          >
                            {log.topic}
                          </p>
                          {log.homework && (
                            <p
                              id={`music-school-lesson-log-row-hw-${log.id}`}
                              className="music-school-lesson-logs__row-hw truncate text-xs text-[#c084fc] lg:text-sm"
                            >
                              การบ้าน: {log.homework}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell
                      id={`music-school-lesson-logs-cell-student-${_idx}`}
                      className="music-school-lesson-logs__cell whitespace-nowrap"
                    >
                      {student ? (
                        <Link
                          id={`music-school-lesson-logs-row-student-link-${log.id}`}
                          href={`/students/${student.id}`}
                          className="music-school-lesson-logs__people-link text-[#1b84ff] hover:underline"
                        >
                          {student.full_name}
                        </Link>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell
                      id={`music-school-lesson-logs-cell-teacher-${_idx}`}
                      className="music-school-lesson-logs__cell whitespace-nowrap text-[#9a9cae]"
                    >
                      {teacher ? (
                        <Link
                          id={`music-school-lesson-logs-row-teacher-link-${log.id}`}
                          href={`/teachers/${teacher.id}`}
                          className="music-school-lesson-logs__people-link hover:text-[#1b84ff] hover:underline"
                        >
                          {teacher.full_name}
                          {teacher.specialty ? ` (${teacher.specialty})` : ""}
                        </Link>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell
                      id={`music-school-lesson-logs-cell-practice-${_idx}`}
                      className="music-school-lesson-logs__cell whitespace-nowrap"
                    >
                      {log.practice_minutes !== undefined ? (
                        <Badge
                          id={`music-school-lesson-log-practice-${log.id}`}
                          className="music-school-lesson-logs__practice-pill"
                        >
                          {log.practice_minutes} นาที/วัน
                        </Badge>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell
                      id={`music-school-lesson-logs-cell-actions-${_idx}`}
                      className="music-school-lesson-logs__cell whitespace-nowrap text-right"
                    >
                      <Button
                        id={`music-school-lesson-log-row-edit-${log.id}`}
                        type="button"
                        size="sm"
                        onClick={() => openEditModal(log)}
                        className="music-school-lesson-logs__row-edit mr-1.5 h-7 gap-1 bg-[#64748b] px-2.5 text-xs text-white hover:bg-[#475569] lg:text-sm"
                      >
                        <i
                          id={`music-school-lesson-log-row-edit-icon-${log.id}`}
                          className="music-school-lesson-logs__row-edit-icon ri-edit-line"
                          aria-hidden="true"
                        />
                        แก้ไข
                      </Button>
                      <Button
                        id={`music-school-lesson-log-row-view-${log.id}`}
                        type="button"
                        size="sm"
                        onClick={() => setPreviewLog(log)}
                        className="music-school-lesson-logs__row-view h-7 px-2.5 text-xs lg:text-sm"
                      >
                        <i
                          id={`music-school-lesson-log-row-view-icon-${log.id}`}
                          className="music-school-lesson-logs__row-view-icon ri-eye-line"
                          aria-hidden="true"
                        />
                        ดูข้อมูล
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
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
        editingLog={editingLog}
        onClose={() => {
          setOpen(false);
          setEditingLog(null);
        }}
        onSubmit={handleAddLog}
      />

      {previewLog && (
        <Modal
          open
          maxWidthClass="max-w-2xl"
          title={previewLog.topic}
          onClose={() => setPreviewLog(null)}
        >
          <div
            id="music-school-lesson-logs-preview"
            className="music-school-lesson-logs__preview space-y-4 text-xs lg:text-sm"
          >
            <div
              id="music-school-lesson-logs-preview-meta"
              className="music-school-lesson-logs__preview-meta grid gap-2 rounded-lg bg-[#16181f] p-3 sm:grid-cols-2"
            >
              <p id="music-school-lesson-logs-preview-date" className="music-school-lesson-logs__preview-field text-[#9a9cae]">
                วันที่: <span id="music-school-lesson-logs-preview-date-val" className="music-school-lesson-logs__preview-val text-[#f5f5f5]">{thaiDate.format(new Date(previewLog.created_at))}</span>
              </p>
              <p id="music-school-lesson-logs-preview-practice" className="music-school-lesson-logs__preview-field text-[#9a9cae]">
                เวลาซ้อมที่แนะนำ: <span id="music-school-lesson-logs-preview-practice-val" className="music-school-lesson-logs__preview-val text-[#1b84ff]">{previewLog.practice_minutes ?? 0} นาที / วัน</span>
              </p>
              <p id="music-school-lesson-logs-preview-student" className="music-school-lesson-logs__preview-field text-[#9a9cae]">
                นักเรียน: <span id="music-school-lesson-logs-preview-student-val" className="music-school-lesson-logs__preview-val text-[#f5f5f5]">{previewStudent?.full_name || "-"}</span>
              </p>
              <p id="music-school-lesson-logs-preview-teacher" className="music-school-lesson-logs__preview-field text-[#9a9cae]">
                ครูผู้สอน: <span id="music-school-lesson-logs-preview-teacher-val" className="music-school-lesson-logs__preview-val text-[#f5f5f5]">{previewTeacher?.full_name || "-"}</span>
              </p>
            </div>

            {previewLog.summary && (
              <div id="music-school-lesson-logs-preview-summary" className="music-school-lesson-logs__preview-section space-y-1">
                <p id="music-school-lesson-logs-preview-summary-label" className="music-school-lesson-logs__preview-label text-[#9a9cae]">สรุปผลการเรียน</p>
                <p id="music-school-lesson-logs-preview-summary-text" className="music-school-lesson-logs__preview-text whitespace-pre-wrap rounded-lg bg-[#16181f] p-3 text-[#f5f5f5]">
                  {previewLog.summary}
                </p>
              </div>
            )}

            {previewLog.homework && (
              <div id="music-school-lesson-logs-preview-homework" className="music-school-lesson-logs__preview-section space-y-1">
                <p id="music-school-lesson-logs-preview-homework-label" className="music-school-lesson-logs__preview-label text-[#c084fc]">การบ้าน</p>
                <p id="music-school-lesson-logs-preview-homework-text" className="music-school-lesson-logs__preview-text whitespace-pre-wrap rounded-lg bg-[#a855f7]/15 p-3 text-[#f5f5f5]">
                  {previewLog.homework}
                </p>
              </div>
            )}

            {previewLog.image_path && (
              <div id="music-school-lesson-logs-preview-media" className="music-school-lesson-logs__preview-media space-y-2 rounded-lg bg-[#16181f] p-3">
                <img
                  id="music-school-lesson-logs-preview-img"
                  src={resolveImageUrl(previewLog.image_path)}
                  alt={previewLog.topic}
                  className="music-school-lesson-logs__preview-img max-h-96 w-full rounded-lg object-contain"
                />
                {previewLog.image_size_bytes && (
                  <p id="music-school-lesson-logs-preview-size" className="music-school-lesson-logs__preview-size text-xs text-[#6b6e7f] lg:text-sm">
                    ขนาดไฟล์: {(previewLog.image_size_bytes / 1024).toFixed(1)} KB
                  </p>
                )}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
