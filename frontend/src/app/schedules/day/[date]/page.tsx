"use client";

import { addDays, format, isValid, parseISO } from "date-fns";
import { th } from "date-fns/locale";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import CollectionToolbar, {
  GRID_COLS_CLASS,
} from "@/components/CollectionToolbar";
import PageSkeleton from "@/components/PageSkeleton";
import Pagination from "@/components/Pagination";
import StatusBadge from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import CheckInConfirmModal, {
  type CheckInConfirmTarget,
} from "@/components/schedules/CheckInConfirmModal";
import ScheduleDetailModal from "@/components/schedules/ScheduleDetailModal";
import ScheduleFormModal, {
  type ScheduleFormSubmitData,
} from "@/components/schedules/ScheduleFormModal";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCollectionPreferences } from "@/hooks/useCollectionPreferences";
import { useSchoolData } from "@/hooks/useSchoolData";
import {
  bulkCheckIn,
  cancelSchedule,
  createSchedules,
  updateSchedule,
} from "@/lib/api";
import type {
  AttendanceStatus,
  Schedule,
  ScheduleEnrollment,
  StudentPackage,
} from "@/types/models";

export default function ScheduleDaySinglePage() {
  const params = useParams<{ date: string }>();
  const router = useRouter();
  const dateStr = typeof params?.date === "string" ? params.date : "2026-12-06";

  const { data: schoolData, loading, reload } = useSchoolData();
  const schedules = schoolData.schedules;
  const enrollments = schoolData.enrollments;
  const packages = schoolData.packages;
  const attendance = schoolData.attendance;
  const courses = schoolData.courses;
  const teachers = useMemo(
    () => schoolData.users.filter((u) => u.role === "teacher"),
    [schoolData.users]
  );
  const students = useMemo(
    () => schoolData.users.filter((u) => u.role === "student"),
    [schoolData.users]
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
  const [detailTarget, setDetailTarget] = useState<Schedule | null>(null);

  const {
    viewMode,
    gridColumns,
    pageSize,
    setViewMode,
    setGridColumns,
    setPageSize,
  } = useCollectionPreferences("schedules-day", {
    viewMode: "list",
    gridColumns: 3,
    pageSize: 12,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [instrumentFilter, setInstrumentFilter] = useState("all");
  const [teacherFilter, setTeacherFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [confirmCheckIn, setConfirmCheckIn] =
    useState<CheckInConfirmTarget | null>(null);

  const parsedDate = parseISO(dateStr);
  const formattedTitle = isValid(parsedDate)
    ? format(parsedDate, "EEEEที่ d MMMM yyyy", { locale: th })
    : dateStr;
  const prevDateStr = isValid(parsedDate)
    ? format(addDays(parsedDate, -1), "yyyy-MM-dd")
    : dateStr;
  const nextDateStr = isValid(parsedDate)
    ? format(addDays(parsedDate, 1), "yyyy-MM-dd")
    : dateStr;

  const daySchedules = useMemo(
    () =>
      schedules
        .filter((s) => s.scheduled_date === dateStr)
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [schedules, dateStr]
  );

  const dayEntries = useMemo(() => {
    const entries: {
      key: string;
      schedule: Schedule;
      enrollment: ScheduleEnrollment | null;
      student: (typeof students)[number] | undefined;
      teacher: (typeof teachers)[number] | undefined;
      course: (typeof courses)[number] | undefined;
      pkg: StudentPackage | undefined;
      attStatus: AttendanceStatus | undefined;
    }[] = [];

    for (const sch of daySchedules) {
      const course = courses.find((c) => c.id === sch.course_id);
      const teacher = teachers.find((t) => t.id === sch.teacher_id);
      const schEnrollments = enrollments.filter(
        (e) => e.schedule_id === sch.id && e.status === "enrolled"
      );

      if (schEnrollments.length === 0) {
        entries.push({
          key: `${sch.id}-empty`,
          schedule: sch,
          enrollment: null,
          student: undefined,
          teacher,
          course,
          pkg: undefined,
          attStatus: undefined,
        });
      } else {
        for (const enr of schEnrollments) {
          const student = students.find((s) => s.id === enr.student_id);
          const pkg = packages.find((p) => p.id === enr.student_package_id);
          const att = attendance.find(
            (a) => a.schedule_id === sch.id && a.student_id === enr.student_id
          );
          entries.push({
            key: enr.id,
            schedule: sch,
            enrollment: enr,
            student,
            teacher,
            course,
            pkg,
            attStatus: att?.status,
          });
        }
      }
    }
    return entries;
  }, [daySchedules, enrollments, packages, attendance, courses, teachers, students]);

  const instruments = useMemo(
    () => Array.from(new Set(courses.map((c) => c.instrument))),
    [courses]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dayEntries.filter((entry) => {
      if (
        instrumentFilter !== "all" &&
        entry.course?.instrument !== instrumentFilter
      ) {
        return false;
      }
      if (teacherFilter !== "all" && entry.schedule.teacher_id !== teacherFilter) {
        return false;
      }
      if (statusFilter !== "all") {
        const effectiveStatus = entry.attStatus ?? entry.schedule.status;
        if (effectiveStatus !== statusFilter) return false;
      }
      if (q) {
        const hay = `${entry.student?.full_name ?? ""} ${
          entry.course?.title ?? ""
        } ${entry.teacher?.full_name ?? ""} ${
          entry.schedule.room ?? ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dayEntries, searchQuery, instrumentFilter, teacherFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedEntries = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredEntries.slice(start, start + pageSize);
  }, [filteredEntries, safePage, pageSize]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    instrumentFilter !== "all" ||
    teacherFilter !== "all" ||
    statusFilter !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setInstrumentFilter("all");
    setTeacherFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  const handleBulkAttendance = async (
    scheduleId: string,
    items: { student_id: string; status: AttendanceStatus; remarks?: string }[]
  ) => {
    if (items.length === 0) return;
    await bulkCheckIn(scheduleId, items);
    await reload();
  };

  const handleSaveSchedule = async (data: ScheduleFormSubmitData) => {
    if (data.id) {
      await updateSchedule(data.id, {
        class_type: data.class_type,
        max_students: data.max_students,
        title: data.title,
        course_id: data.course_id,
        teacher_id: data.teacher_id,
        scheduled_date: data.scheduled_date,
        start_time: data.start_time,
        end_time: data.end_time,
        room: data.room,
        notes: data.notes,
        selected_packages: data.selected_packages.map((s) => ({
          student_id: s.student_id,
          student_package_id: s.student_package_id,
        })),
      });
      setEditingSchedule(null);
      await reload();
      return;
    }

    await createSchedules({
      class_type: data.class_type,
      max_students: data.max_students,
      title: data.title,
      course_id: data.course_id,
      teacher_id: data.teacher_id,
      scheduled_date: data.scheduled_date,
      start_time: data.start_time,
      end_time: data.end_time,
      room: data.room,
      notes: data.notes,
      repeat_weeks: data.repeat_weeks,
      selected_packages: data.selected_packages.map((s) => ({
        student_id: s.student_id,
        student_package_id: s.student_package_id,
      })),
    });
    setCurrentPage(1);
    await reload();
  };

  const handleCancelSchedule = async (scheduleId: string) => {
    await cancelSchedule(scheduleId);
    await reload();
  };

  const resolvedDetailTarget = detailTarget
    ? schedules.find((s) => s.id === detailTarget.id) ?? detailTarget
    : null;

  if (loading && schedules.length === 0) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-schedule-day-page"
      className="music-school-schedule-day mx-auto max-w-7xl space-y-5"
    >
      {/* Top Breadcrumb & Day Navigation */}
      <div
        id="music-school-schedule-day-nav"
        className="music-school-schedule-day__nav flex flex-wrap items-center justify-between gap-3"
      >
        <Button
          id="music-school-schedule-day-back-btn"
          variant="outline"
          size="sm"
          asChild
          className="music-school-schedule-day__back-btn h-auto border-[#1e2028] bg-[#111217] px-3 py-1.5 text-[#9a9cae] hover:bg-[#111217] hover:text-[#f5f5f5]"
        >
          <Link
            id="music-school-schedule-day-back"
            href="/schedules"
            className="music-school-schedule-day__link gap-1.5"
          >
            <i id="music-school-schedule-day-icon" className="music-school-schedule-day__icon ri-arrow-left-line text-xs lg:text-sm" aria-hidden="true" />
            กลับหน้าปฏิทินตารางเรียน
          </Link>
        </Button>

        <div id="music-school-schedule-day-box" className="music-school-schedule-day__box flex items-center gap-1.5">
          <Button
            id="music-school-schedule-day-prev"
            type="button"
            variant="outline"
            size="sm"
            onClick={() => router.push(`/schedules/day/${prevDateStr}`)}
            className="music-school-schedule-day__btn h-auto gap-1 border-[#1e2028] bg-[#111217] px-3 py-1.5 text-[#9a9cae] hover:bg-[#111217] hover:text-[#f5f5f5]"
          >
            <i id="music-school-schedule-day-icon-2" className="music-school-schedule-day__icon-2 ri-arrow-left-s-line text-xs lg:text-sm" aria-hidden="true" />
            วันก่อนหน้า
          </Button>
          <Button
            id="music-school-schedule-day-next"
            type="button"
            variant="outline"
            size="sm"
            onClick={() => router.push(`/schedules/day/${nextDateStr}`)}
            className="music-school-schedule-day__btn-2 h-auto gap-1 border-[#1e2028] bg-[#111217] px-3 py-1.5 text-[#9a9cae] hover:bg-[#111217] hover:text-[#f5f5f5]"
          >
            วันถัดไป
            <i id="music-school-schedule-day-icon-3" className="music-school-schedule-day__icon-3 ri-arrow-right-s-line text-xs lg:text-sm" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Header */}
      <div
        id="music-school-schedule-day-header"
        className="music-school-schedule-day__header flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div id="music-school-schedule-day-box-2" className="music-school-schedule-day__box-2">
          <div id="music-school-schedule-day-box-3" className="music-school-schedule-day__box-3 flex flex-wrap items-center gap-2.5">
            <h2
              id="music-school-schedule-day-title"
              className="music-school-schedule-day__heading text-2xl font-normal text-[#f5f5f5]"
            >
              {formattedTitle}
            </h2>
            <span
              id="music-school-schedule-day-count"
              className="music-school-badge music-school-badge--active inline-flex items-center gap-1 rounded-full border border-[#17c653]/25 bg-[#17c653]/15 px-2.5 py-0.5 text-xs lg:text-sm font-normal text-[#17c653]"
            >
              {daySchedules.length} คาบ • นักเรียน {dayEntries.length} คน
            </span>
          </div>
          <p id="music-school-schedule-day-desc" className="music-school-schedule-day__desc mt-1 text-xs lg:text-sm text-[#9a9cae]">
            รายชื่อนักเรียนที่เข้าเรียนในวันนี้ พร้อมเช็กชื่อรายคนและจัดการคลาส
          </p>
        </div>

        <Button
          id="music-school-schedule-day-book-btn"
          type="button"
          onClick={() => {
            setEditingSchedule(null);
            setCreateOpen(true);
          }}
          className="music-school-schedule-day__btn-3 gap-1.5"
        >
          <i id="music-school-schedule-day-icon-4" className="music-school-schedule-day__icon-4 ri-add-line text-base" aria-hidden="true" />
          จองคาบวันนี้
        </Button>
      </div>

      {/* Unified Collection Toolbar */}
      <CollectionToolbar
        idPrefix="music-school-schedule-day"
        searchQuery={searchQuery}
        searchPlaceholder="ค้นหาชื่อนักเรียน, คอร์ส, ครู, ห้อง..."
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
            id: "status",
            value: statusFilter,
            allLabel: "ทุกสถานะ",
            options: [
              { value: "scheduled", label: "รอเข้าเรียน" },
              { value: "present", label: "มาเรียน" },
              { value: "late", label: "มาสาย" },
              { value: "absent", label: "ขาดเรียน" },
              { value: "completed", label: "เรียนเสร็จสิ้น" },
              { value: "cancelled", label: "ยกเลิก" },
            ],
            onChange: (val) => {
              setStatusFilter(val);
              setCurrentPage(1);
            },
          },
        ]}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetFilters}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        gridColumns={gridColumns}
        onGridColumnsChange={setGridColumns}
      />

      {paginatedEntries.length === 0 ? (
        <div
          id="music-school-schedule-day-empty"
          className="music-school-schedule-day__box-4 flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-schedule-day-icon-5" className="music-school-schedule-day__icon-5 ri-calendar-2-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p id="music-school-schedule-day-desc-2" className="music-school-schedule-day__desc-2 mt-2 text-xs lg:text-sm font-normal text-[#f5f5f5]">
            {dayEntries.length === 0
              ? "ยังไม่มีคาบเรียนในวันนี้"
              : "ไม่พบรายการที่ตรงกับเงื่อนไข"}
          </p>
          {hasActiveFilters ? (
            <Button
              id="music-school-schedule-day-btn-4"
              type="button"
              variant="secondary"
              size="sm"
              onClick={resetFilters}
              className="music-school-schedule-day__btn-4 mt-3 text-[#1b84ff]"
            >
              ล้างตัวกรองทั้งหมด
            </Button>
          ) : (
            <Button
              id="music-school-schedule-day-btn-5"
              type="button"
              size="sm"
              onClick={() => {
                setEditingSchedule(null);
                setCreateOpen(true);
              }}
              className="music-school-schedule-day__btn-5 mt-3"
            >
              + จองคาบวันนี้
            </Button>
          )}
        </div>
      ) : viewMode === "grid" ? (
        <div
          id="music-school-schedule-day-grid"
          className={`music-school-schedule-day__box-5 ${GRID_COLS_CLASS[gridColumns]}`}
        >
          {paginatedEntries.map((entry, _idx) => {
            const {
              schedule,
              enrollment,
              student,
              teacher,
              course,
              pkg,
              attStatus,
            } = entry;
            const remaining = pkg?.remaining_sessions ?? 0;
            const effectiveStatus = attStatus ?? schedule.status;
            const canQuickCheckIn =
              !attStatus &&
              schedule.status === "scheduled" &&
              Boolean(student) &&
              Boolean(enrollment?.student_package_id);

            return (
              <Card
                key={entry.key}
                id={`music-school-day-card-${entry.key}`}
                className="music-school-schedule-day__box-6 flex flex-col justify-between p-5"
              >
                <div id={`music-school-schedule-day-box-7-${_idx}`} className="music-school-schedule-day__box-7">
                  <div id={`music-school-schedule-day-box-8-${_idx}`} className="music-school-schedule-day__box-8 flex items-start justify-between gap-2">
                    <span id={`music-school-schedule-day-text-${_idx}`} className="music-school-schedule-day__text inline-flex items-center gap-1.5 font-mono text-xs lg:text-sm font-normal text-[#9a9cae]">
                      <i
                        id={`music-school-schedule-day-icon-6-${_idx}`} className="music-school-schedule-day__icon-6 ri-time-line text-xs lg:text-sm text-[#1b84ff]"
                        aria-hidden="true"
                      />
                      {schedule.start_time}–{schedule.end_time}
                    </span>
                    <StatusBadge
                      id={`music-school-day-card-status-${entry.key}`}
                      value={effectiveStatus}
                    />
                  </div>

                  <div id={`music-school-schedule-day-box-9-${_idx}`} className="music-school-schedule-day__box-9 mt-3">
                    {student ? (
                      <Link
                        id={`music-school-day-card-student-${entry.key}`}
                        href={`/students/${student.id}`}
                        className="music-school-schedule-day__link-2 inline-flex items-center gap-2 text-base font-normal text-[#f5f5f5] transition hover:text-[#1b84ff]"
                      >
                        <span id={`music-school-schedule-day-text-2-${_idx}`} className="music-school-schedule-day__text-2 flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1b84ff]/10 text-xs lg:text-sm text-[#1b84ff]">
                          {student.avatar_url ? (
                            <img
                              src={student.avatar_url}
                              alt={student.full_name}
                              id={`music-school-schedule-day-img-${_idx}`} className="music-school-schedule-day__img h-full w-full object-cover"
                            />
                          ) : (
                            <i id={`music-school-schedule-day-icon-7-${_idx}`} className="music-school-schedule-day__icon-7 ri-user-3-line" aria-hidden="true" />
                          )}
                        </span>
                        {student.full_name}
                        <i
                          id={`music-school-schedule-day-icon-8-${_idx}`} className="music-school-schedule-day__icon-8 ri-arrow-right-up-line text-xs lg:text-sm text-[#1b84ff]"
                          aria-hidden="true"
                        />
                      </Link>
                    ) : (
                      <span id={`music-school-schedule-day-text-3-${_idx}`} className="music-school-schedule-day__text-3 text-xs lg:text-sm font-normal text-[#9a9cae]">
                        ยังไม่มีนักเรียน
                      </span>
                    )}
                    <p id={`music-school-schedule-day-desc-3-${_idx}`} className="music-school-schedule-day__desc-3 mt-1 text-xs lg:text-sm font-normal text-[#1b84ff]">
                      {course?.title ?? "คอร์สเรียน"} ({course?.instrument ?? "-"})
                    </p>
                  </div>

                  <div id={`music-school-schedule-day-box-10-${_idx}`} className="music-school-schedule-day__box-10 mt-3 space-y-1 rounded-lg bg-[#16181f] p-3 text-xs lg:text-sm text-[#9a9cae]">
                    <p id={`music-school-schedule-day-desc-4-${_idx}`} className="music-school-schedule-day__desc-4 flex items-center justify-between">
                      <span id={`music-school-schedule-day-text-4-${_idx}`} className="music-school-schedule-day__text-4">ครูผู้สอน</span>
                      <span id={`music-school-schedule-day-text-5-${_idx}`} className="music-school-schedule-day__text-5 font-normal text-[#f5f5f5]">
                        {teacher?.full_name ?? "-"}
                      </span>
                    </p>
                    <p id={`music-school-schedule-day-desc-5-${_idx}`} className="music-school-schedule-day__desc-5 flex items-center justify-between">
                      <span id={`music-school-schedule-day-text-6-${_idx}`} className="music-school-schedule-day__text-6">ห้อง / ประเภท</span>
                      <span id={`music-school-schedule-day-text-7-${_idx}`} className="music-school-schedule-day__text-7 font-normal text-[#f5f5f5]">
                        {schedule.room || "-"} •{" "}
                        {schedule.class_type === "group" ? "กลุ่ม" : "เดี่ยว"}
                      </span>
                    </p>
                    {pkg && (
                      <p id={`music-school-schedule-day-desc-6-${_idx}`} className="music-school-schedule-day__desc-6 flex items-center justify-between">
                        <span id={`music-school-schedule-day-text-8-${_idx}`} className="music-school-schedule-day__text-8">แพ็กเกจคงเหลือ</span>
                        <span
                          id={`music-school-schedule-day-text-9-${_idx}`} className={`music-school-schedule-day__text-9 font-normal ${
                            remaining <= 2 ? "text-[#f6c000]" : "text-[#f5f5f5]"
                          }`}
                        >
                          เหลือ {remaining} ครั้ง
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                <div id={`music-school-schedule-day-box-11-${_idx}`} className="music-school-schedule-day__box-11 mt-4 grid grid-cols-2 gap-2 border-t border-[#1e2028] pt-3">
                  {canQuickCheckIn && student && (
                    <Button
                      id={`music-school-day-card-checkin-${entry.key}`}
                      type="button"
                      onClick={() =>
                        setConfirmCheckIn({
                          scheduleId: schedule.id,
                          studentId: student.id,
                          studentName: student.full_name,
                          courseTitle: course?.title ?? "คอร์สเรียน",
                          timeLabel: `${schedule.start_time}–${schedule.end_time}`,
                        })
                      }
                      className="music-school-schedule-day__btn-6 h-auto w-full bg-[#16a34a] px-3 py-2 text-white hover:bg-[#15803d]"
                    >
                      Check in
                    </Button>
                  )}
                  <Button
                    id={`music-school-day-card-manage-${entry.key}`}
                    type="button"
                    onClick={() => setDetailTarget(schedule)}
                    className={`music-school-schedule-day__btn-7 h-auto ${
                      canQuickCheckIn && student ? "" : "col-span-2"
                    } w-full px-3 py-2`}
                  >
                    Manage
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div
          id="music-school-schedule-day-list"
          className="music-school-schedule-day__box-12 overflow-hidden rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <div id="music-school-schedule-day-box-13" className="music-school-schedule-day__box-13 overflow-x-auto">
            <Table id="music-school-schedule-day-table" className="music-school-schedule-day__table">
              <TableHeader id="music-school-schedule-day-thead" className="music-school-schedule-day__thead">
                <TableRow id="music-school-schedule-day-row" className="music-school-schedule-day__row">
                  <TableHead id="music-school-schedule-day-th" className="music-school-schedule-day__th py-3">เวลา</TableHead>
                  <TableHead id="music-school-schedule-day-th-2" className="music-school-schedule-day__th-2 py-3">นักเรียน</TableHead>
                  <TableHead id="music-school-schedule-day-th-3" className="music-school-schedule-day__th-3 py-3">คอร์สเรียน / ครู</TableHead>
                  <TableHead id="music-school-schedule-day-th-4" className="music-school-schedule-day__th-4 py-3">ห้อง / ประเภท</TableHead>
                  <TableHead id="music-school-schedule-day-th-5" className="music-school-schedule-day__th-5 py-3">คงเหลือ</TableHead>
                  <TableHead id="music-school-schedule-day-th-6" className="music-school-schedule-day__th-6 py-3">สถานะ</TableHead>
                  <TableHead id="music-school-schedule-day-th-7" className="music-school-schedule-day__th-7 py-3 text-right">จัดการ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody id="music-school-schedule-day-tbody" className="music-school-schedule-day__tbody">
                {paginatedEntries.map((entry, _idx) => {
                  const {
                    schedule,
                    enrollment,
                    student,
                    teacher,
                    course,
                    pkg,
                    attStatus,
                  } = entry;
                  const remaining = pkg?.remaining_sessions ?? 0;
                  const effectiveStatus = attStatus ?? schedule.status;
                  const canQuickCheckIn =
                    !attStatus &&
                    schedule.status === "scheduled" &&
                    Boolean(student) &&
                    Boolean(enrollment?.student_package_id);

                  return (
                    <TableRow
                      key={entry.key}
                      id={`music-school-day-row-${entry.key}`}
                      className="music-school-schedule-day__row-2 hover:bg-[#16181f]/60"
                    >
                      <TableCell id={`music-school-schedule-day-cell-${_idx}`} className="music-school-schedule-day__cell whitespace-nowrap font-mono font-normal text-[#9a9cae]">
                        <span id={`music-school-schedule-day-text-10-${_idx}`} className="music-school-schedule-day__text-10 inline-flex items-center gap-1.5">
                          <i
                            id={`music-school-schedule-day-icon-9-${_idx}`} className="music-school-schedule-day__icon-9 ri-time-line text-xs lg:text-sm text-[#1b84ff]"
                            aria-hidden="true"
                          />
                          {schedule.start_time}–{schedule.end_time}
                        </span>
                      </TableCell>
                      <TableCell id={`music-school-schedule-day-cell-2-${_idx}`} className="music-school-schedule-day__cell-2 whitespace-nowrap">
                        {student ? (
                          <Link
                            id={`music-school-day-row-student-${entry.key}`}
                            href={`/students/${student.id}`}
                            className="music-school-schedule-day__link-3 inline-flex items-center gap-2 font-normal text-[#f5f5f5] hover:text-[#1b84ff]"
                          >
                            <span id={`music-school-schedule-day-text-11-${_idx}`} className="music-school-schedule-day__text-11 flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1b84ff]/10 text-xs lg:text-sm text-[#1b84ff]">
                              {student.avatar_url ? (
                                <img
                                  src={student.avatar_url}
                                  alt={student.full_name}
                                  id={`music-school-schedule-day-img-2-${_idx}`} className="music-school-schedule-day__img-2 h-full w-full object-cover"
                                />
                              ) : (
                                <i
                                  id={`music-school-schedule-day-icon-10-${_idx}`} className="music-school-schedule-day__icon-10 ri-user-3-line"
                                  aria-hidden="true"
                                />
                              )}
                            </span>
                            {student.full_name}
                            <i
                              id={`music-school-schedule-day-icon-11-${_idx}`} className="music-school-schedule-day__icon-11 ri-arrow-right-up-line text-xs lg:text-sm text-[#1b84ff]"
                              aria-hidden="true"
                            />
                          </Link>
                        ) : (
                          <span id={`music-school-schedule-day-text-12-${_idx}`} className="music-school-schedule-day__text-12 text-[#6b6e7f]">ไม่มีนักเรียน</span>
                        )}
                      </TableCell>
                      <TableCell id={`music-school-schedule-day-cell-3-${_idx}`} className="music-school-schedule-day__cell-3">
                        <p id={`music-school-schedule-day-desc-7-${_idx}`} className="music-school-schedule-day__desc-7 font-normal text-[#f5f5f5]">
                          {course?.title ?? "คอร์สเรียน"}
                        </p>
                        <p id={`music-school-schedule-day-desc-8-${_idx}`} className="music-school-schedule-day__desc-8 mt-0.5 text-xs lg:text-sm text-[#9a9cae]">
                          {teacher?.full_name ?? "-"}
                        </p>
                      </TableCell>
                      <TableCell id={`music-school-schedule-day-cell-4-${_idx}`} className="music-school-schedule-day__cell-4 whitespace-nowrap text-[#9a9cae]">
                        {schedule.room || "-"} •{" "}
                        {schedule.class_type === "group" ? "กลุ่ม" : "เดี่ยว"}
                      </TableCell>
                      <TableCell id={`music-school-schedule-day-cell-5-${_idx}`} className="music-school-schedule-day__cell-5 whitespace-nowrap font-normal">
                        {pkg ? (
                          <span
                            id={`music-school-schedule-day-text-13-${_idx}`} className={`music-school-schedule-day__text-13 ${remaining <= 2
                                ? "text-[#f6c000]"
                                : "text-[#1b84ff]"}`}
                          >
                            เหลือ {remaining} ครั้ง
                          </span>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell id={`music-school-schedule-day-cell-6-${_idx}`} className="music-school-schedule-day__cell-6 whitespace-nowrap">
                        <StatusBadge
                          id={`music-school-day-row-status-${entry.key}`}
                          value={effectiveStatus}
                        />
                      </TableCell>
                      <TableCell id={`music-school-schedule-day-cell-7-${_idx}`} className="music-school-schedule-day__cell-7 whitespace-nowrap text-right">
                        <div id={`music-school-schedule-day-box-14-${_idx}`} className="music-school-schedule-day__box-14 inline-flex items-center gap-1.5">
                          {canQuickCheckIn && student && (
                            <Button
                              id={`music-school-day-row-checkin-${entry.key}`}
                              type="button"
                              size="sm"
                              onClick={() =>
                                setConfirmCheckIn({
                                  scheduleId: schedule.id,
                                  studentId: student.id,
                                  studentName: student.full_name,
                                  courseTitle: course?.title ?? "คอร์สเรียน",
                                  timeLabel: `${schedule.start_time}–${schedule.end_time}`,
                                })
                              }
                              className="music-school-schedule-day__btn-8 h-auto rounded-md bg-[#16a34a] px-2.5 py-1 text-white hover:bg-[#15803d]"
                            >
                              Check in
                            </Button>
                          )}
                          <Button
                            id={`music-school-day-row-manage-${entry.key}`}
                            type="button"
                            size="sm"
                            onClick={() => setDetailTarget(schedule)}
                            className="music-school-schedule-day__btn-9 h-auto rounded-md px-2.5 py-1 text-white"
                          >
                            Manage
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <Pagination
        idPrefix="music-school-schedule-day"
        currentPage={safePage}
        totalItems={filteredEntries.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setCurrentPage(1);
        }}
      />

      <ScheduleFormModal
        open={createOpen}
        initialDate={dateStr}
        editingSchedule={editingSchedule}
        existingSchedules={schedules}
        existingEnrollments={enrollments}
        teachers={teachers}
        students={students}
        packages={packages}
        courses={courses}
        onClose={() => {
          setCreateOpen(false);
          setEditingSchedule(null);
        }}
        onSubmit={handleSaveSchedule}
      />

      <ScheduleDetailModal
        open={Boolean(resolvedDetailTarget)}
        schedule={resolvedDetailTarget}
        enrollments={enrollments}
        students={students}
        packages={packages}
        attendanceLogs={attendance}
        teacher={teachers.find(
          (t) => t.id === resolvedDetailTarget?.teacher_id
        )}
        course={courses.find(
          (c) => c.id === resolvedDetailTarget?.course_id
        )}
        onClose={() => setDetailTarget(null)}
        onBulkCheckIn={handleBulkAttendance}
        onEdit={(sch) => {
          setEditingSchedule(sch);
          setCreateOpen(true);
        }}
        onCancel={handleCancelSchedule}
      />

      <CheckInConfirmModal
        target={confirmCheckIn}
        onClose={() => setConfirmCheckIn(null)}
        onConfirm={(t) =>
          handleBulkAttendance(t.scheduleId, [
            { student_id: t.studentId, status: "present" },
          ])
        }
      />
    </div>
  );
}
