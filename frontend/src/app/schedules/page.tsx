"use client";

import { format, isValid, parseISO } from "date-fns";
import { th } from "date-fns/locale";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import PageSkeleton from "@/components/PageSkeleton";
import PercentBar from "@/components/PercentBar";
import StatusBadge from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import CheckInConfirmModal, {
  type CheckInConfirmTarget,
} from "@/components/schedules/CheckInConfirmModal";
import FullCalendarBoard from "@/components/schedules/FullCalendarBoard";
import ScheduleDetailModal from "@/components/schedules/ScheduleDetailModal";
import ScheduleFormModal, {
  type ScheduleFormSubmitData,
} from "@/components/schedules/ScheduleFormModal";
import DatePicker from "@/components/ui/DatePicker";
import SearchableSelect from "@/components/ui/SearchableSelect";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSchoolData } from "@/hooks/useSchoolData";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import {
  bulkCheckIn,
  cancelSchedule,
  createSchedules,
  updateSchedule,
} from "@/lib/api";
import { findScheduleConflict } from "@/lib/schedule-utils";
import type { AttendanceStatus, Schedule } from "@/types/models";

const STATUS_ICON_COLOR: Record<Schedule["status"], string> = {
  scheduled: "text-[#1b84ff]",
  completed: "text-[#1b84ff]",
  cancelled: "text-[#6b6e7f]",
  no_show: "text-[#f8285a]",
};

export default function SchedulesPage() {
  const router = useRouter();
  const { user } = useCurrentUser();
  const { data: schoolData, loading, setData, reload } = useSchoolData();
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
  const [filterDate, setFilterDate] = useState("2026-12-06");
  const [filterTeacherId, setFilterTeacherId] = useState("");
  const selfFilteredRef = useRef(false);

  useEffect(() => {
    if (user?.role === "teacher" && !selfFilteredRef.current) {
      selfFilteredRef.current = true;
      setFilterTeacherId(user.id);
    }
  }, [user]);
  const [filterRoom, setFilterRoom] = useState("");
  const [filterInstrument, setFilterInstrument] = useState("");
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);
  const [bookingDate, setBookingDate] = useState("2026-12-06");
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
  const [detailTarget, setDetailTarget] = useState<Schedule | null>(null);
  const [confirmCheckIn, setConfirmCheckIn] =
    useState<CheckInConfirmTarget | null>(null);
  const [viewMode, setViewMode] = useState<"calendar" | "grid" | "list">(
    "calendar"
  );
  const [createOpen, setCreateOpen] = useState(false);

  const allRooms = Array.from(
    new Set(schedules.map((s) => s.room?.trim()).filter(Boolean))
  ) as string[];
  const allInstruments = Array.from(
    new Set(courses.map((c) => c.instrument))
  );

  const filteredByFacet = schedules.filter((s) => {
    if (filterTeacherId && s.teacher_id !== filterTeacherId) return false;
    if (filterRoom && (s.room || "") !== filterRoom) return false;
    if (filterInstrument) {
      const course = courses.find((c) => c.id === s.course_id);
      if (course?.instrument !== filterInstrument) return false;
    }
    return true;
  });

  const bookedDates = filteredByFacet
    .map((s) => parseISO(s.scheduled_date))
    .filter((d) => isValid(d));

  const parsedFilterDate = filterDate ? parseISO(filterDate) : undefined;
  const selectedCalendarDate =
    parsedFilterDate && isValid(parsedFilterDate)
      ? parsedFilterDate
      : undefined;

  const handleReschedule = (
    scheduleId: string,
    newDate: string,
    newStart?: string,
    newEnd?: string
  ): boolean => {
    const target = schedules.find((s) => s.id === scheduleId);
    if (!target) return false;

    const nextStart = newStart ?? target.start_time;
    const nextEnd = newEnd ?? target.end_time;
    const conflict = findScheduleConflict(
      schedules,
      {
        scheduled_date: newDate,
        start_time: nextStart,
        end_time: nextEnd,
        teacher_id: target.teacher_id,
        room: target.room ?? "",
      },
      scheduleId
    );

    if (conflict) {
      const targetTeacher = teachers.find((t) => t.id === target.teacher_id);
      const why =
        conflict.reason === "room"
          ? `ห้อง "${target.room || "-"}"`
          : `ครู "${targetTeacher?.full_name || "-"}"`;
      setConflictNotice(
        `ไม่สามารถย้ายได้: ${why} มีคาบซ้อนวันที่ ${newDate} ช่วง ${conflict.schedule.start_time}–${conflict.schedule.end_time}`
      );
      return false;
    }

    setConflictNotice(null);
    const selectedPackages = enrollments
      .filter((e) => e.schedule_id === scheduleId && e.status === "enrolled")
      .map((e) => ({
        student_id: e.student_id,
        student_package_id: e.student_package_id,
      }));
    void updateSchedule(scheduleId, {
      class_type: target.class_type,
      max_students: target.max_students,
      title: target.title,
      course_id: target.course_id,
      teacher_id: target.teacher_id,
      scheduled_date: newDate,
      start_time: nextStart,
      end_time: nextEnd,
      room: target.room,
      notes: target.notes,
      selected_packages: selectedPackages,
    }).then(() => reload());
    return true;
  };

  const handleOpenBookingForDate = (dateStr: string) => {
    setEditingSchedule(null);
    setBookingDate(dateStr);
    setCreateOpen(true);
  };

  const handleCancelSchedule = async (scheduleId: string) => {
    await cancelSchedule(scheduleId);
    await reload();
  };

  const visibleSchedules = filterDate
    ? filteredByFacet.filter((s) => s.scheduled_date === filterDate)
    : filteredByFacet;

  const rooms = Array.from(
    new Set(visibleSchedules.map((s) => s.room?.trim() || "ไม่ระบุห้อง"))
  );
  const timeSlots = Array.from(
    new Set(visibleSchedules.map((s) => s.start_time))
  ).sort((a, b) => a.localeCompare(b));

  const handleSaveSchedule = async (data: ScheduleFormSubmitData) => {
    setConflictNotice(null);
    try {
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
      await reload();
    } catch (err) {
      setConflictNotice(
        err instanceof Error ? err.message : "บันทึกตารางเรียนไม่สำเร็จ"
      );
    }
  };

  const handleBulkAttendance = async (
    scheduleId: string,
    items: { student_id: string; status: AttendanceStatus; remarks?: string }[]
  ) => {
    if (items.length === 0) return;
    setConflictNotice(null);

    // Optimistic update for instant click feedback
    const ts = new Date().toISOString();
    setData((prev) => {
      const schEnrollments = prev.enrollments.filter(
        (e) => e.schedule_id === scheduleId && e.status === "enrolled"
      );
      const nextAtt = [...prev.attendance];
      const pkgDelta = new Map<string, number>();

      for (const item of items) {
        const existingIdx = nextAtt.findIndex(
          (a) => a.schedule_id === scheduleId && a.student_id === item.student_id
        );
        const enr = schEnrollments.find((e) => e.student_id === item.student_id);
        const deduct = item.status === "present" || item.status === "late";
        if (existingIdx < 0) {
          if (enr && deduct) {
            pkgDelta.set(
              enr.student_package_id,
              (pkgDelta.get(enr.student_package_id) ?? 0) - 1
            );
          }
          nextAtt.unshift({
            id: `opt-${Date.now()}-${item.student_id}`,
            schedule_id: scheduleId,
            enrollment_id: enr?.id,
            student_id: item.student_id,
            teacher_id: "",
            status: item.status,
            session_deducted: deduct,
            checked_in_at: ts,
            remarks: item.remarks,
            created_at: ts,
            updated_at: ts,
          });
        }
      }

      const nextPackages =
        pkgDelta.size === 0
          ? prev.packages
          : prev.packages.map((p) => {
              const d = pkgDelta.get(p.id);
              if (!d) return p;
              const rem = Math.max(0, p.remaining_sessions + d);
              return { ...p, remaining_sessions: rem };
            });

      return {
        ...prev,
        attendance: nextAtt,
        packages: nextPackages,
      };
    });

    try {
      await bulkCheckIn(scheduleId, items);
      void reload();
    } catch (err) {
      setConflictNotice(
        err instanceof Error ? err.message : "เช็กชื่อไม่สำเร็จ"
      );
      void reload();
    }
  };

  const getScheduleDisplayData = (sch: Schedule) => {
    const schEnrollments = enrollments.filter(
      (e) => e.schedule_id === sch.id && e.status === "enrolled"
    );
    const firstEnr = schEnrollments[0];
    const firstStudent = firstEnr
      ? students.find((s) => s.id === firstEnr.student_id)
      : undefined;
    const firstPkg = firstEnr
      ? packages.find((p) => p.id === firstEnr.student_package_id)
      : undefined;
    const teacher = teachers.find((t) => t.id === sch.teacher_id);
    const course = courses.find((c) => c.id === sch.course_id);
    const schLogs = attendance.filter((a) => a.schedule_id === sch.id);

    const primaryLabel =
      sch.class_type === "group"
        ? `${sch.title || course?.title || "คลาสกลุ่ม"} (${
            schEnrollments.length
          }/${sch.max_students} คน)`
        : firstStudent?.full_name || "ไม่ระบุนักเรียน";

    return {
      schEnrollments,
      firstStudent,
      firstPkg,
      teacher,
      course,
      schLogs,
      primaryLabel,
    };
  };

  const resolvedDetailTarget = detailTarget
    ? schedules.find((s) => s.id === detailTarget.id) ?? detailTarget
    : null;

  if (loading && schedules.length === 0) {
    return <PageSkeleton variant="calendar" />;
  }

  return (
    <div
      id="music-school-schedules"
      className="music-school-schedules mx-auto max-w-7xl space-y-6"
    >
      {/* Page Header */}
      <div
        id="music-school-schedules-header"
        className="music-school-schedules__header flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div id="music-school-schedules-header-info" className="music-school-schedules__header-info">
          <h2
            id="music-school-schedules-title"
            className="music-school-schedules__title text-2xl font-normal text-[#f5f5f5]"
          >
            ตารางเรียน & เช็กชื่อ
          </h2>
          <p
            id="music-school-schedules-subtitle"
            className="music-school-schedules__subtitle mt-1 text-xs lg:text-sm text-[#9a9cae]"
          >
            รองรับเรียนเดี่ยว 1:1 และคลาสกลุ่มสูงสุด 40 คน (มาเรียน / มาสาย ตัดครั้ง -1 อัตโนมัติ)
          </p>
        </div>

        <div
          id="music-school-schedules-header-actions"
          className="music-school-schedules__header-actions flex flex-wrap items-center gap-2.5"
        >
          {/* View Toggle */}
          <div
            id="music-school-schedules-view-toggle"
            className="music-school-schedules__view-toggle inline-flex rounded-lg bg-[#16181f] p-1"
          >
            <Button
              id="music-school-schedules-view-calendar-btn"
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setViewMode("calendar")}
              className={`music-school-schedules__view-btn h-auto gap-1.5 rounded-md px-3 py-1.5 ${
                viewMode === "calendar"
                  ? "music-school-schedules__view-btn--active bg-[#1b1c22] text-[#f5f5f5] hover:bg-[#1b1c22]"
                  : "text-[#9a9cae] hover:bg-transparent hover:text-[#f5f5f5]"
              }`}
            >
              <i id="music-school-schedules-view-icon" className="music-school-schedules__view-icon ri-calendar-2-line text-xs lg:text-sm text-[#1b84ff]" />
              ปฏิทิน
            </Button>
            <Button
              id="music-school-schedules-view-grid-btn"
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setViewMode("grid")}
              className={`music-school-schedules__view-btn h-auto gap-1.5 rounded-md px-3 py-1.5 ${
                viewMode === "grid"
                  ? "music-school-schedules__view-btn--active bg-[#1b1c22] text-[#f5f5f5] hover:bg-[#1b1c22]"
                  : "text-[#9a9cae] hover:bg-transparent hover:text-[#f5f5f5]"
              }`}
            >
              <i id="music-school-schedules-view-icon-2" className="music-school-schedules__view-icon ri-layout-grid-line text-xs lg:text-sm text-[#1b84ff]" />
              Time-Grid
            </Button>
            <Button
              id="music-school-schedules-view-list-btn"
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setViewMode("list")}
              className={`music-school-schedules__view-btn h-auto gap-1.5 rounded-md px-3 py-1.5 ${
                viewMode === "list"
                  ? "music-school-schedules__view-btn--active bg-[#1b1c22] text-[#f5f5f5] hover:bg-[#1b1c22]"
                  : "text-[#9a9cae] hover:bg-transparent hover:text-[#f5f5f5]"
              }`}
            >
              <i id="music-school-schedules-view-icon-3" className="music-school-schedules__view-icon ri-list-check-2 text-xs lg:text-sm text-[#1b84ff]" />
              List
            </Button>
          </div>

          <Button
            id="music-school-schedules-add-btn"
            type="button"
            onClick={() => {
              setEditingSchedule(null);
              setCreateOpen(true);
            }}
            className="music-school-schedules__add-btn gap-1.5"
          >
            <i id="music-school-schedules-add-icon" className="music-school-schedules__add-icon ri-add-line text-base" />
            จองคาบเรียน
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div
        id="music-school-schedules-filters"
        className="music-school-schedules__filters flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1e2028] bg-[#111217] p-4"
      >
        <div id="music-school-schedules-filter-controls" className="music-school-schedules__filter-controls flex flex-wrap items-center gap-2.5">
          <DatePicker
            id="music-school-schedules-date-filter"
            value={filterDate}
            onChange={setFilterDate}
            allowClear
            placeholder="ทุกวัน (เลือกวันที่)"
            bookedDates={bookedDates}
            className="min-w-[190px]"
          />

          <SearchableSelect
            id="music-school-schedules-teacher-filter"
            value={filterTeacherId}
            placeholder="ครูทุกคน"
            searchPlaceholder="ค้นหาชื่อครู..."
            emptyText="ไม่พบครูที่ตรงกับคำค้นหา"
            options={teachers.map((t) => ({
              value: t.id,
              label: t.full_name,
              sublabel: t.specialty,
            }))}
            onChange={setFilterTeacherId}
          />

          <select
            id="music-school-schedules-room-filter"
            value={filterRoom}
            onChange={(e) => setFilterRoom(e.target.value)}
            className="music-school-schedules__filter-select rounded-lg bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] transition hover:bg-[#1b1d26] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]"
          >
            <option id="music-school-schedules-option" className="music-school-schedules__option" value="">ทุกห้องเรียน</option>
            {allRooms.map((r, _idx) => (
              <option id={`music-school-schedules-option-2-${_idx}`} className="music-school-schedules__option-2" key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            id="music-school-schedules-instrument-filter"
            value={filterInstrument}
            onChange={(e) => setFilterInstrument(e.target.value)}
            className="music-school-schedules__filter-select rounded-lg bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] transition hover:bg-[#1b1d26] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]"
          >
            <option id="music-school-schedules-option-3" className="music-school-schedules__option-3" value="">ทุกเครื่องดนตรี</option>
            {allInstruments.map((inst, _idx) => (
              <option id={`music-school-schedules-option-4-${_idx}`} className="music-school-schedules__option-4" key={inst} value={inst}>
                {inst}
              </option>
            ))}
          </select>

          {(filterDate || filterTeacherId || filterRoom || filterInstrument) && (
            <Button
              id="music-school-schedules-reset-filters-btn"
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setFilterDate("");
                setFilterTeacherId("");
                setFilterRoom("");
                setFilterInstrument("");
              }}
              className="music-school-schedules__btn h-auto px-2.5 py-2 text-[#1b84ff]"
            >
              ล้างตัวกรอง
            </Button>
          )}
        </div>

        <div
          id="music-school-schedules-summary"
          className="music-school-schedules__summary flex items-center gap-4 text-xs lg:text-sm text-[#9a9cae]"
        >
          <span
            id="music-school-schedules-scheduled-count"
            className="music-school-schedules__summary-item inline-flex items-center gap-1.5"
          >
            <i
              id="music-school-schedules-summary-icon" className="music-school-schedules__summary-icon ri-time-line text-xs lg:text-sm text-[#1b84ff]"
              aria-hidden="true"
            />
            รอเข้าเรียน:{" "}
            <strong id="music-school-schedules-summary-value" className="music-school-schedules__summary-value text-[#f5f5f5]">
              {visibleSchedules.filter((s) => s.status === "scheduled").length}
            </strong>
          </span>
          <span
            id="music-school-schedules-completed-count"
            className="music-school-schedules__summary-item inline-flex items-center gap-1.5"
          >
            <i
              id="music-school-schedules-summary-icon-2" className="music-school-schedules__summary-icon ri-check-line text-xs lg:text-sm text-[#1b84ff]"
              aria-hidden="true"
            />
            เสร็จสิ้น:{" "}
            <strong id="music-school-schedules-summary-value-2" className="music-school-schedules__summary-value text-[#f5f5f5]">
              {visibleSchedules.filter((s) => s.status === "completed").length}
            </strong>
          </span>
        </div>
      </div>

      {conflictNotice && (
        <div
          id="music-school-schedules-conflict-banner"
          className="music-school-schedules__conflict-banner flex items-center justify-between gap-3 rounded-xl bg-[#f8285a]/10 px-4 py-3 text-xs lg:text-sm text-[#f8285a]"
        >
          <span id="music-school-schedules-text" className="music-school-schedules__text">
            <i id="music-school-schedules-icon" className="music-school-schedules__icon ri-error-warning-line mr-1.5" aria-hidden="true" />
            {conflictNotice}
          </span>
          <Button
            id="music-school-schedules-conflict-close"
            type="button"
            variant="link"
            size="sm"
            onClick={() => setConflictNotice(null)}
            className="music-school-schedules__btn-2 h-auto p-0 text-[#f8285a]"
          >
            ปิด
          </Button>
        </div>
      )}

      {viewMode === "calendar" ? (
        /* FullCalendar (shadcn-style) + Left Legend & Selected Day Panel */
        <div
          id="music-school-schedules-calendar-layout"
          className="music-school-schedules__calendar-layout grid grid-cols-1 gap-6 xl:grid-cols-12"
        >
          {/* Left Panel: Legend + Selected Day Classes */}
          <div
            id="music-school-schedules-calendar-panel"
            className="music-school-schedules__calendar-panel space-y-4 xl:col-span-3"
          >
            {/* Legend Card */}
            <Card
              id="music-school-schedules-legend-card"
              className="music-school-schedules__legend-card p-4"
            >
              <div id="music-school-schedules-box" className="music-school-schedules__box flex items-center justify-between">
                <h3
                  id="music-school-schedules-legend-title"
                  className="music-school-schedules__legend-title flex items-center gap-1.5 text-xs lg:text-sm font-normal text-[#f5f5f5]"
                >
                  <i
                    id="music-school-schedules-icon-2" className="music-school-schedules__icon-2 ri-palette-line text-xs lg:text-sm text-[#1b84ff]"
                    aria-hidden="true"
                  />
                  คำอธิบายสี
                </h3>
                <span id="music-school-schedules-text-2" className="music-school-schedules__text-2 text-xs lg:text-sm text-[#6b6e7f]">
                  เกิน 3 คนแสดง +N
                </span>
              </div>

              <div
                id="music-school-schedules-legend-list"
                className="music-school-schedules__legend-list mt-3 grid grid-cols-2 gap-2"
              >
                <div
                  id="music-school-schedules-legend-piano"
                  className="music-school-schedules__legend-row flex items-center gap-2.5 rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2"
                >
                  <span id="music-school-schedules-text-3" className="music-school-schedules__text-3 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1b84ff] text-xs lg:text-sm text-white">
                    <i id="music-school-schedules-icon-3" className="music-school-schedules__icon-3 ri-user-3-fill" aria-hidden="true" />
                  </span>
                  <div id="music-school-schedules-box-2" className="music-school-schedules__box-2 min-w-0">
                    <p id="music-school-schedules-desc" className="music-school-schedules__desc truncate text-xs lg:text-sm font-normal text-[#f5f5f5]">
                      Piano
                    </p>
                    <p id="music-school-schedules-desc-2" className="music-school-schedules__desc-2 text-xs lg:text-sm text-[#6b6e7f]">60 นาที</p>
                  </div>
                </div>

                <div
                  id="music-school-schedules-legend-guitar"
                  className="music-school-schedules__legend-row flex items-center gap-2.5 rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2"
                >
                  <span id="music-school-schedules-text-4" className="music-school-schedules__text-4 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#06b6d4] text-xs lg:text-sm text-[#0d0e12]">
                    <i id="music-school-schedules-icon-4" className="music-school-schedules__icon-4 ri-user-3-fill" aria-hidden="true" />
                  </span>
                  <div id="music-school-schedules-box-3" className="music-school-schedules__box-3 min-w-0">
                    <p id="music-school-schedules-desc-3" className="music-school-schedules__desc-3 truncate text-xs lg:text-sm font-normal text-[#f5f5f5]">
                      Guitar
                    </p>
                    <p id="music-school-schedules-desc-4" className="music-school-schedules__desc-4 text-xs lg:text-sm text-[#6b6e7f]">60 นาที</p>
                  </div>
                </div>

                <div
                  id="music-school-schedules-legend-vocal"
                  className="music-school-schedules__legend-row flex items-center gap-2.5 rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2"
                >
                  <span id="music-school-schedules-text-5" className="music-school-schedules__text-5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f6c000] text-xs lg:text-sm text-[#0d0e12]">
                    <i id="music-school-schedules-icon-5" className="music-school-schedules__icon-5 ri-user-3-fill" aria-hidden="true" />
                  </span>
                  <div id="music-school-schedules-box-4" className="music-school-schedules__box-4 min-w-0">
                    <p id="music-school-schedules-desc-5" className="music-school-schedules__desc-5 truncate text-xs lg:text-sm font-normal text-[#f5f5f5]">
                      Vocal
                    </p>
                    <p id="music-school-schedules-desc-6" className="music-school-schedules__desc-6 text-xs lg:text-sm text-[#6b6e7f]">45 นาที</p>
                  </div>
                </div>

                <div
                  id="music-school-schedules-legend-drum"
                  className="music-school-schedules__legend-row flex items-center gap-2.5 rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2"
                >
                  <span id="music-school-schedules-text-6" className="music-school-schedules__text-6 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#a855f7] text-xs lg:text-sm text-white">
                    <i id="music-school-schedules-icon-6" className="music-school-schedules__icon-6 ri-user-3-fill" aria-hidden="true" />
                  </span>
                  <div id="music-school-schedules-box-5" className="music-school-schedules__box-5 min-w-0">
                    <p id="music-school-schedules-desc-7" className="music-school-schedules__desc-7 truncate text-xs lg:text-sm font-normal text-[#f5f5f5]">
                      Drum
                    </p>
                    <p id="music-school-schedules-desc-8" className="music-school-schedules__desc-8 text-xs lg:text-sm text-[#6b6e7f]">60 นาที</p>
                  </div>
                </div>
              </div>

              <div
                id="music-school-schedules-legend-completed"
                className="music-school-schedules__box-6 mt-2 flex items-center justify-between rounded-lg border border-[#17c653]/25 bg-[#17c653]/15 px-3 py-2 text-xs lg:text-sm"
              >
                <span id="music-school-schedules-text-7" className="music-school-schedules__text-7 inline-flex items-center gap-2 font-normal text-[#15803d] dark:text-[#17c653]">
                  <span id="music-school-schedules-text-8" className="music-school-schedules__text-8 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#17c653] text-xs lg:text-sm text-white">
                    <i id="music-school-schedules-icon-7" className="music-school-schedules__icon-7 ri-check-line font-normal" aria-hidden="true" />
                  </span>
                  เช็กชื่อแล้ว
                </span>
                <span id="music-school-schedules-text-9" className="music-school-schedules__text-9 text-xs lg:text-sm text-[#15803d] dark:text-[#17c653]">
                  หักแพ็กเกจแล้ว
                </span>
              </div>
            </Card>

            {/* Today's Agenda Card */}
            <Card
              id="music-school-schedules-day-card"
              className="music-school-schedules__day-card p-4"
            >
              {(() => {
                const todayDate = new Date();
                const todayStr = format(todayDate, "yyyy-MM-dd");
                const todaySchedules = filteredByFacet.filter(
                  (s) => s.scheduled_date === todayStr
                );
                const dayStudentRows = todaySchedules
                  .slice()
                  .sort((a, b) => a.start_time.localeCompare(b.start_time))
                  .flatMap((sch) => {
                    const course = courses.find(
                      (c) => c.id === sch.course_id
                    );
                    const teacher = teachers.find(
                      (t) => t.id === sch.teacher_id
                    );
                    const schEnrollments = enrollments.filter(
                      (e) =>
                        e.schedule_id === sch.id && e.status === "enrolled"
                    );

                    return schEnrollments.map((enr) => {
                      const student = students.find(
                        (s) => s.id === enr.student_id
                      );
                      const pkg = packages.find(
                        (p) => p.id === enr.student_package_id
                      );
                      const att = attendance.find(
                        (a) =>
                          a.schedule_id === sch.id &&
                          a.student_id === enr.student_id
                      );
                      return {
                        enr,
                        sch,
                        course,
                        teacher,
                        student,
                        pkg,
                        att,
                      };
                    });
                  });

                return (
                  <>
                    <div id="music-school-schedules-box-7" className="music-school-schedules__box-7 flex items-center justify-between gap-2">
                      <div id="music-school-schedules-box-8" className="music-school-schedules__box-8">
                        <p id="music-school-schedules-desc-9" className="music-school-schedules__desc-9 text-xs lg:text-sm font-normal text-[#6b6e7f]">
                          วันนี้
                        </p>
                        <h3
                          id="music-school-schedules-day-title"
                          className="music-school-schedules__day-title text-xs lg:text-sm font-normal text-[#f5f5f5]"
                        >
                          {format(todayDate, "EEEE d MMM yyyy", {
                            locale: th,
                          })}
                        </h3>
                      </div>
                      <Button
                        id="music-school-schedules-day-book-btn"
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => handleOpenBookingForDate(todayStr)}
                        className="music-school-schedules__btn-3 h-auto px-2.5 py-1 text-[#1b84ff]"
                      >
                        + จองวันนี้
                      </Button>
                    </div>

                    <div
                      id="music-school-schedules-calendar-agenda"
                      className="music-school-schedules__calendar-agenda mt-3 space-y-2"
                    >
                      {dayStudentRows.length === 0 ? (
                        <div
                          id="music-school-schedules-empty"
                          className="music-school-schedules__empty rounded-lg bg-[#16181f] p-5 text-center"
                        >
                          <p id="music-school-schedules-empty-text" className="music-school-schedules__empty-text text-xs lg:text-sm text-[#9a9cae]">
                            ยังไม่มีคาบเรียนในวันนี้
                          </p>
                        </div>
                      ) : (
                        <>
                          <div
                            id="music-school-schedules-day-roster-meta"
                            className="music-school-schedules__day-roster-meta flex items-center justify-between text-xs lg:text-sm text-[#9a9cae]"
                          >
                            <span id="music-school-schedules-text-10" className="music-school-schedules__text-10">
                              รายชื่อเข้าเรียนวันนี้{" "}
                              <strong id="music-school-schedules-strong" className="music-school-schedules__strong text-[#f5f5f5]">
                                {dayStudentRows.length}
                              </strong>{" "}
                              คน
                            </span>
                            <Link
                              id="music-school-schedules-day-open-link"
                              href={`/schedules/day/${todayStr}`}
                              className="music-school-schedules__link font-normal text-[#1b84ff] hover:underline"
                            >
                              เปิดหน้ารายวัน →
                            </Link>
                          </div>

                      <div
                        id="music-school-schedules-day-roster-list"
                        className="music-school-schedules__day-roster-list max-h-[540px] space-y-2.5 overflow-y-auto pr-1"
                      >
                        {dayStudentRows.map(
                          ({
                            enr,
                            sch,
                            course,
                            teacher,
                            student,
                            pkg,
                            att,
                          }, _idx) => {
                            const remaining = pkg?.remaining_sessions ?? 0;
                            const total = pkg?.total_sessions ?? 0;
                            const pct =
                              total > 0
                                ? Math.min(100, Math.round((remaining / total) * 100))
                                : 0;
                            const courseTitle =
                              sch.class_type === "group"
                                ? sch.title || course?.title
                                : course?.title;

                            return (
                              <Card
                                key={enr.id}
                                id={`music-school-schedules-day-student-${enr.id}`}
                                className="music-school-schedules__cal-item rounded-2xl border-white/[0.06] bg-[#18181b] p-4 shadow-sm transition hover:bg-[#1f1f23]"
                              >
                                {/* HeroUI User Header */}
                                <div id={`music-school-schedules-box-9-${_idx}`} className="music-school-schedules__box-9 flex items-center justify-between gap-2.5">
                                  <Link
                                    id={`music-school-schedules-student-link-${enr.id}`}
                                    href={`/students/${enr.student_id}`}
                                    className="music-school-schedules__student-link flex min-w-0 items-center gap-2.5 transition hover:opacity-85"
                                  >
                                    <span id={`music-school-schedules-text-11-${_idx}`} className="music-school-schedules__text-11 inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1b84ff]/10 ring-2 ring-[#e5e7eb] dark:ring-[#27272a]">
                                      {student?.avatar_url ? (
                                        <img
                                          src={student.avatar_url}
                                          alt={student.full_name}
                                          id={`music-school-schedules-img-${_idx}`} className="music-school-schedules__img h-full w-full object-cover"
                                        />
                                      ) : (
                                        <i
                                          id={`music-school-schedules-icon-8-${_idx}`} className="music-school-schedules__icon-8 ri-user-line text-xs lg:text-sm text-[#a1a1aa]"
                                          aria-hidden="true"
                                        />
                                      )}
                                    </span>
                                    <div id={`music-school-schedules-box-10-${_idx}`} className="music-school-schedules__box-10 min-w-0">
                                      <p id={`music-school-schedules-desc-10-${_idx}`} className="music-school-schedules__desc-10 truncate text-xs lg:text-sm font-normal text-[#f4f4f5]">
                                        {student?.full_name || "ไม่ระบุนักเรียน"}
                                      </p>
                                      <p id={`music-school-schedules-desc-11-${_idx}`} className="music-school-schedules__desc-11 truncate text-xs lg:text-sm text-[#a1a1aa]">
                                        {sch.start_time}–{sch.end_time} •{" "}
                                        {sch.class_type === "group" ? "กลุ่ม" : "เดี่ยว"}
                                      </p>
                                    </div>
                                  </Link>

                                  <div id={`music-school-schedules-box-11-${_idx}`} className="music-school-schedules__box-11 shrink-0">
                                    <StatusBadge
                                      id={`music-school-schedules-cal-status-${enr.id}`}
                                      value={att?.status ?? sch.status}
                                    />
                                  </div>
                                </div>

                                {/* HeroUI Body: Course + Progress */}
                                <div id={`music-school-schedules-box-12-${_idx}`} className="music-school-schedules__box-12 mt-3 space-y-2 border-t border-white/[0.06] pt-3">
                                  <p id={`music-school-schedules-desc-12-${_idx}`} className="music-school-schedules__desc-12 truncate text-xs lg:text-sm text-[#f5f5f5]">
                                    {courseTitle} • {teacher?.full_name}
                                  </p>
                                  <div id={`music-school-schedules-box-13-${_idx}`} className="music-school-schedules__box-13 space-y-1.5">
                                    <div id={`music-school-schedules-box-14-${_idx}`} className="music-school-schedules__box-14 flex items-center justify-between text-xs lg:text-sm">
                                      <span id={`music-school-schedules-text-12-${_idx}`} className="music-school-schedules__text-12 text-[#a1a1aa]">
                                        สิทธิ์เรียนคงเหลือ
                                      </span>
                                      <span id={`music-school-schedules-text-13-${_idx}`} className="music-school-schedules__text-13 text-[#f4f4f5]">
                                        {remaining}
                                        {total > 0 ? ` / ${total} ครั้ง` : " ครั้ง"}
                                      </span>
                                    </div>
                                    <PercentBar
                                      id={`music-school-schedules-cal-percent-${enr.id}`}
                                      percent={pct}
                                    />
                                  </div>
                                </div>

                                {/* HeroUI Footer Actions */}
                                <div id={`music-school-schedules-box-15-${_idx}`} className="music-school-schedules__box-15 mt-3.5 grid grid-cols-2 gap-2">
                                  {sch.status !== "cancelled" && !att && (
                                    <Button
                                      id={`music-school-schedules-quick-checkin-${enr.id}`}
                                      type="button"
                                      variant="secondary"
                                      onClick={() =>
                                        setConfirmCheckIn({
                                          scheduleId: sch.id,
                                          studentId: enr.student_id,
                                          studentName:
                                            student?.full_name ||
                                            "ไม่ระบุนักเรียน",
                                          courseTitle:
                                            courseTitle || "คอร์สเรียน",
                                          timeLabel: `${sch.start_time}–${sch.end_time}`,
                                        })
                                      }
                                      className="music-school-schedules__btn-4 h-auto w-full rounded-xl bg-[#f4f4f5] px-3 py-2 text-[#09090b] hover:bg-white"
                                    >
                                      Check in
                                    </Button>
                                  )}
                                  <Button
                                    id={`music-school-schedules-cal-checkin-btn-${enr.id}`}
                                    type="button"
                                    variant="secondary"
                                    onClick={() => setDetailTarget(sch)}
                                    className={`music-school-schedules__btn-5 h-auto ${
                                      sch.status !== "cancelled" && !att
                                        ? ""
                                        : "col-span-2"
                                    } w-full rounded-xl bg-[#1b84ff]/10 px-3 py-2 text-[#1b84ff] hover:bg-[#1b84ff] hover:text-white`}
                                  >
                                    Manage
                                  </Button>
                                </div>
                              </Card>
                            );
                          }
                        )}
                      </div>
                        </>
                      )}
                    </div>
                  </>
                );
              })()}
            </Card>
          </div>

          {/* Right Panel: FullCalendar */}
          <div
            id="music-school-schedules-fullcalendar-wrap"
            className="music-school-schedules__fullcalendar-wrap xl:col-span-9"
          >
            <FullCalendarBoard
              schedules={filteredByFacet}
              enrollments={enrollments}
              students={students}
              teachers={teachers}
              courses={courses}
              selectedDate={filterDate}
              onSelectDate={(d) => {
                router.push(`/schedules/day/${d}`);
              }}
              onEventClick={(sch) => setDetailTarget(sch)}
              onReschedule={handleReschedule}
            />
          </div>
        </div>
      ) : visibleSchedules.length === 0 ? (
        <div
          id="music-school-schedules-empty"
          className="music-school-schedules__empty rounded-xl border border-[#1e2028] bg-[#111217] p-10 text-center"
        >
          <i id="music-school-schedules-empty-icon" className="music-school-schedules__empty-icon ri-calendar-2-line text-3xl text-[#6b6e7f]" />
          <p id="music-school-schedules-empty-text-2" className="music-school-schedules__empty-text mt-2 text-xs lg:text-sm text-[#9a9cae]">
            ไม่พบคาบเรียนในวันที่เลือก
          </p>
        </div>
      ) : viewMode === "grid" ? (
        /* Time-Grid (เวลา × ห้องเรียน) */
        <div
          id="music-school-schedules-grid-wrap"
          className="music-school-schedules__grid-wrap overflow-x-auto rounded-xl border border-[#26272f] bg-[#111217]"
        >
          <Table
            id="music-school-schedules-grid-table"
            className="music-school-schedules__grid-table min-w-[720px] border-collapse"
          >
            <TableHeader
              id="music-school-schedules-grid-thead"
              className="music-school-schedules__grid-thead border-none bg-transparent normal-case tracking-normal"
            >
              <TableRow id="music-school-schedules-grid-head-row" className="music-school-schedules__grid-head-row border-b border-[#26272f] bg-[#14161c] text-xs lg:text-sm font-normal text-[#9a9cae] hover:bg-[#14161c]">
                <TableHead
                  id="music-school-schedules-time-col"
                  className="music-school-schedules__grid-th music-school-schedules__grid-th--time w-28 border-r border-[#26272f]"
                >
                  <span id="music-school-schedules-grid-th-inner" className="music-school-schedules__grid-th-inner inline-flex items-center gap-1.5">
                    <i id="music-school-schedules-grid-th-icon" className="music-school-schedules__grid-th-icon ri-time-line text-[#1b84ff]" />
                    เวลา
                  </span>
                </TableHead>
                {rooms.map((room, roomIdx) => (
                  <TableHead
                    key={room}
                    id={`music-school-schedules-room-col-${roomIdx}`}
                    className="music-school-schedules__grid-th music-school-schedules__grid-th--room border-r border-[#26272f] last:border-r-0"
                  >
                    <span id={`music-school-schedules-grid-th-inner-2-${roomIdx}`} className="music-school-schedules__grid-th-inner inline-flex items-center gap-1.5 text-[#f5f5f5]">
                      <i id={`music-school-schedules-grid-th-icon-2-${roomIdx}`} className="music-school-schedules__grid-th-icon ri-door-open-line text-[#1b84ff]" />
                      {room}
                    </span>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody
              id="music-school-schedules-grid-tbody"
              className="music-school-schedules__grid-tbody divide-[#26272f]"
            >
              {timeSlots.map((slot, slotIdx) => (
                <TableRow
                  key={slot}
                  id={`music-school-schedules-slot-row-${slotIdx}`}
                  className="music-school-schedules__grid-row align-top hover:bg-transparent"
                >
                  <TableCell id={`music-school-schedules-grid-time-cell-${slotIdx}`} className="music-school-schedules__grid-time-cell border-r border-[#26272f] bg-[#14161c]/50 py-4 align-top font-mono text-xs lg:text-sm font-normal text-[#f5f5f5]">
                    {slot}
                  </TableCell>
                  {rooms.map((room, roomIdx) => {
                    const cellSchedules = visibleSchedules.filter(
                      (s) =>
                        s.start_time === slot &&
                        (s.room?.trim() || "ไม่ระบุห้อง") === room
                    );

                    return (
                      <TableCell
                        key={room}
                        id={`music-school-schedules-cell-${slotIdx}-${roomIdx}`}
                        className="music-school-schedules__grid-cell border-r border-[#26272f] p-3 align-top last:border-r-0"
                      >
                        {cellSchedules.length === 0 ? (
                          <div
                            id={`music-school-schedules-empty-cell-${slotIdx}-${roomIdx}`}
                            className="music-school-schedules__empty-cell flex h-24 items-center justify-center rounded-lg bg-[#16181f]/40 text-xs lg:text-sm text-[#6b6e7f]"
                          >
                            ว่าง
                          </div>
                        ) : (
                          <div id={`music-school-schedules-cell-list-${slotIdx}-${roomIdx}`} className="music-school-schedules__cell-list space-y-2.5">
                            {cellSchedules.map((sch, _idx2) => {
                              const {
                                schEnrollments,
                                firstPkg,
                                teacher,
                                course,
                                schLogs,
                                primaryLabel,
                              } = getScheduleDisplayData(sch);
                              const presentOrLate = schLogs.filter(
                                (a) =>
                                  a.status === "present" || a.status === "late"
                              ).length;

                              return (
                                <div
                                  key={sch.id}
                                  id={`music-school-schedules-grid-card-${sch.id}`}
                                  className={`music-school-schedules__grid-card music-school-schedules__grid-card--${sch.status} rounded-lg bg-[#16181f] p-3 transition hover:bg-[#1b1d26]`}
                                >
                                  <div id={`music-school-schedules-card-top-${slotIdx}-${roomIdx}-${_idx2}`} className="music-school-schedules__card-top flex flex-wrap items-center justify-between gap-1.5">
                                    <span id={`music-school-schedules-card-time-${slotIdx}-${roomIdx}-${_idx2}`} className="music-school-schedules__card-time inline-flex items-center gap-1.5 font-mono text-xs lg:text-sm text-[#9a9cae]">
                                      <i
                                        id={`music-school-schedules-icon-9-${slotIdx}-${roomIdx}-${_idx2}`} className={`music-school-schedules__icon-9 ri-time-line text-xs lg:text-sm leading-none ${STATUS_ICON_COLOR[sch.status]}`}
                                        aria-hidden="true"
                                      />
                                      {sch.scheduled_date} • {sch.start_time}–
                                      {sch.end_time}
                                    </span>
                                    <StatusBadge
                                      id={`music-school-schedules-grid-status-${sch.id}`}
                                      value={sch.status}
                                    />
                                  </div>

                                  <div id={`music-school-schedules-box-16-${slotIdx}-${roomIdx}-${_idx2}`} className="music-school-schedules__box-16 mt-2 flex flex-wrap items-center gap-1.5">
                                    {sch.class_type === "group" && (
                                      <span id={`music-school-schedules-text-14-${slotIdx}-${roomIdx}-${_idx2}`} className="music-school-schedules__text-14 rounded bg-[#a855f7]/15 px-1.5 py-0.5 text-xs lg:text-sm font-normal text-[#c084fc]">
                                        กลุ่ม
                                      </span>
                                    )}
                                    <p id={`music-school-schedules-card-student-${slotIdx}-${roomIdx}-${_idx2}`} className="music-school-schedules__card-student text-xs lg:text-sm font-normal text-[#f5f5f5]">
                                      {primaryLabel}
                                    </p>
                                  </div>
                                  <p id={`music-school-schedules-card-course-${slotIdx}-${roomIdx}-${_idx2}`} className="music-school-schedules__card-course text-xs lg:text-sm text-[#9a9cae]">
                                    {course?.title}
                                  </p>

                                  <div id={`music-school-schedules-card-meta-${slotIdx}-${roomIdx}-${_idx2}`} className="music-school-schedules__card-meta mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#26272f] pt-2 text-xs lg:text-sm text-[#9a9cae]">
                                    <span id={`music-school-schedules-card-teacher-${slotIdx}-${roomIdx}-${_idx2}`} className="music-school-schedules__card-teacher">
                                      ครู: {teacher?.full_name}
                                    </span>
                                    <span id={`music-school-schedules-card-remaining-${slotIdx}-${roomIdx}-${_idx2}`} className="music-school-schedules__card-remaining font-normal text-[#1b84ff]">
                                      {sch.class_type === "group"
                                        ? `${schEnrollments.length}/${sch.max_students} คน`
                                        : `เหลือ ${firstPkg?.remaining_sessions ?? 0} ครั้ง`}
                                    </span>
                                  </div>

                                  {schLogs.length > 0 && (
                                    <div id={`music-school-schedules-card-attendance-${slotIdx}-${roomIdx}-${_idx2}`} className="music-school-schedules__card-attendance mt-2">
                                      {sch.class_type === "group" ? (
                                        <span id={`music-school-schedules-text-15-${slotIdx}-${roomIdx}-${_idx2}`} className="music-school-schedules__text-15 inline-flex items-center gap-1 rounded-full bg-[#1b84ff]/10 px-2.5 py-0.5 text-xs lg:text-sm font-normal text-[#1b84ff]">
                                          เช็กชื่อแล้ว {schLogs.length}/
                                          {schEnrollments.length} (เข้าเรียน{" "}
                                          {presentOrLate})
                                        </span>
                                      ) : (
                                        <StatusBadge
                                          id={`music-school-schedules-grid-att-${sch.id}`}
                                          value={schLogs[0].status}
                                        />
                                      )}
                                    </div>
                                  )}

                                  <Button
                                    id={`music-school-schedules-grid-checkin-btn-${sch.id}`}
                                    type="button"
                                    variant={sch.status === "scheduled" ? "default" : "secondary"}
                                    size="sm"
                                    onClick={() => setDetailTarget(sch)}
                                    className={`music-school-schedules__checkin-btn mt-3 h-auto w-full gap-1.5 px-3 py-1.5 ${
                                      sch.status === "scheduled"
                                        ? "bg-[#17c653] text-[#0d0e12] hover:bg-[#15b24b]"
                                        : "bg-[#111217] text-[#9a9cae] hover:bg-[#111217] hover:text-[#f5f5f5]"
                                    }`}
                                  >
                                    <i id={`music-school-schedules-checkin-icon-${slotIdx}-${roomIdx}-${_idx2}`} className="music-school-schedules__checkin-icon ri-checkbox-circle-line" />
                                    {sch.status === "scheduled"
                                      ? sch.class_type === "group"
                                        ? `เช็กชื่อกลุ่ม (${schEnrollments.length} คน)`
                                        : "เช็กชื่อ (-1 ครั้ง)"
                                      : "รายละเอียด / เช็กชื่อ"}
                                  </Button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        /* List View */
        <div
          id="music-school-schedules-list"
          className="music-school-schedules__list space-y-3"
        >
          {visibleSchedules.map((sch, _idx) => {
            const {
              schEnrollments,
              firstPkg,
              teacher,
              course,
              schLogs,
              primaryLabel,
            } = getScheduleDisplayData(sch);
            const presentOrLate = schLogs.filter(
              (a) => a.status === "present" || a.status === "late"
            ).length;

            return (
              <Card
                key={sch.id}
                id={`music-school-schedules-list-card-${sch.id}`}
                className="music-school-schedules__list-card flex flex-col justify-between gap-4 border-[#26272f] p-5 transition hover:border-[#363845] sm:flex-row sm:items-center"
              >
                <div id={`music-school-schedules-list-info-${_idx}`} className="music-school-schedules__list-info space-y-1.5">
                  <div id={`music-school-schedules-list-badges-${_idx}`} className="music-school-schedules__list-badges flex flex-wrap items-center gap-2">
                    <span id={`music-school-schedules-list-time-${_idx}`} className="music-school-schedules__list-time rounded bg-[#16181f] px-2.5 py-0.5 font-mono text-xs lg:text-sm font-normal text-[#f5f5f5]">
                      {sch.scheduled_date} • {sch.start_time}–{sch.end_time}
                    </span>
                    {sch.class_type === "group" && (
                      <span id={`music-school-schedules-list-type-${_idx}`} className="music-school-schedules__list-type inline-flex items-center gap-1 rounded-full bg-[#a855f7]/15 px-2.5 py-0.5 text-xs lg:text-sm font-normal text-[#c084fc]">
                        <i id={`music-school-schedules-icon-10-${_idx}`} className="music-school-schedules__icon-10 ri-group-line" aria-hidden="true" />
                        คลาสกลุ่ม
                      </span>
                    )}
                    <StatusBadge
                      id={`music-school-schedules-list-status-${sch.id}`}
                      value={sch.status}
                    />
                    {schLogs.length > 0 &&
                      (sch.class_type === "group" ? (
                        <span
                          id={`music-school-schedules-list-att-${sch.id}`}
                          className="music-school-schedules__text-16 inline-flex items-center gap-1 rounded-full bg-[#1b84ff]/10 px-2.5 py-0.5 text-xs lg:text-sm font-normal text-[#1b84ff]"
                        >
                          เช็กชื่อ {schLogs.length}/{schEnrollments.length} (เข้า{" "}
                          {presentOrLate})
                        </span>
                      ) : (
                        <StatusBadge
                          id={`music-school-schedules-list-att-${sch.id}`}
                          value={schLogs[0].status}
                        />
                      ))}
                  </div>
                  <p id={`music-school-schedules-list-title-${_idx}`} className="music-school-schedules__list-title text-base font-normal text-[#f5f5f5]">
                    {sch.class_type === "group"
                      ? primaryLabel
                      : `${primaryLabel} — ${course?.title || "-"}`}
                  </p>
                  <p id={`music-school-schedules-list-meta-${_idx}`} className="music-school-schedules__list-meta flex flex-wrap items-center gap-3 text-xs lg:text-sm text-[#9a9cae]">
                    <span id={`music-school-schedules-list-meta-item-${_idx}`} className="music-school-schedules__list-meta-item">
                      ครู: {teacher?.full_name}
                    </span>
                    <span id={`music-school-schedules-list-meta-item-2-${_idx}`} className="music-school-schedules__list-meta-item">
                      • ห้อง: {sch.room || "-"}
                    </span>
                    <span id={`music-school-schedules-list-meta-item-3-${_idx}`} className="music-school-schedules__list-meta-item">
                      {sch.class_type === "group" ? (
                        <>
                          • นักเรียนในคลาส:{" "}
                          <strong id={`music-school-schedules-list-remaining-${_idx}`} className="music-school-schedules__list-remaining text-[#1b84ff]">
                            {schEnrollments.length} / {sch.max_students} คน
                          </strong>
                        </>
                      ) : (
                        <>
                          • แพ็กเกจคงเหลือ:{" "}
                          <strong id={`music-school-schedules-list-remaining-2-${_idx}`} className="music-school-schedules__list-remaining text-[#1b84ff]">
                            {firstPkg?.remaining_sessions ?? 0} ครั้ง
                          </strong>
                        </>
                      )}
                    </span>
                  </p>
                </div>

                <Button
                  id={`music-school-schedules-list-checkin-btn-${sch.id}`}
                  type="button"
                  variant={sch.status === "scheduled" ? "default" : "secondary"}
                  onClick={() => setDetailTarget(sch)}
                  className={`music-school-schedules__checkin-btn shrink-0 gap-1.5 ${
                    sch.status === "scheduled"
                      ? "bg-[#17c653] text-[#0d0e12] hover:bg-[#15b24b]"
                      : "bg-[#16181f] text-[#9a9cae] hover:bg-[#1b1d26] hover:text-[#f5f5f5]"
                  }`}
                >
                  <i id={`music-school-schedules-checkin-icon-2-${_idx}`} className="music-school-schedules__checkin-icon ri-checkbox-circle-line text-xs lg:text-sm" />
                  {sch.status === "scheduled"
                    ? sch.class_type === "group"
                      ? `เช็กชื่อทั้งหมด (${schEnrollments.length} คน)`
                      : "เช็กชื่อเข้าเรียน (-1)"
                    : "รายละเอียด / เช็กชื่อ"}
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      <ScheduleFormModal
        open={createOpen}
        initialDate={bookingDate}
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
