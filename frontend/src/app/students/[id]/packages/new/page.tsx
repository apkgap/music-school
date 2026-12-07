"use client";

import type { DateClickInfo, EventDisplayInfo, EventInput } from "@fullcalendar/react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import PageSkeleton from "@/components/PageSkeleton";
import StatusBadge from "@/components/StatusBadge";
import PackageCalendar from "@/components/students/PackageCalendar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSchoolData } from "@/hooks/useSchoolData";
import { createPackageWithSchedules, fetchStudentDetail } from "@/lib/api";
import type { StudentWithProfile } from "@/types/models";

interface ConflictItem {
  scheduleId: string;
  reasons: string[];
  summary: string;
}

const thaiFullDate = new Intl.DateTimeFormat("th-TH", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

function addMinutesToTime(hhmm: string, minutes: number): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return "11:00";
  const total = Math.min(23 * 60 + 59, Math.max(0, h * 60 + m + minutes));
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, "0")}:${String(nm).padStart(2, "0")}`;
}

function timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && aEnd > bStart;
}

function formatYMD(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

const LEVEL_LABELS: Record<string, string> = {
  beginner: "เริ่มต้น (Beginner)",
  intermediate: "กลาง (Intermediate)",
  advanced: "สูง (Advanced)",
  all: "ทุกระดับ",
};

export default function NewStudentPackagePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const studentId = params?.id ?? "";
  const { data: schoolData, loading, reload } = useSchoolData();


  const [studentDetail, setStudentDetail] = useState<StudentWithProfile | null>(null);

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    fetchStudentDetail(studentId)
      .then((res) => {
        if (active) setStudentDetail(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [studentId]);

  const student =
    studentDetail?.user ??
    schoolData.users.find((u) => u.id === studentId && u.role === "student");

  const activeCourses = useMemo(
    () => schoolData.courses.filter((c) => c.is_active),
    [schoolData.courses]
  );
  const activeTeachers = useMemo(
    () => schoolData.users.filter((u) => u.role === "teacher" && u.is_active),
    [schoolData.users]
  );
  const activeRooms = useMemo(
    () => schoolData.rooms.filter((r) => r.is_active),
    [schoolData.rooms]
  );

  const [courseId, setCourseId] = useState("");
  const [sessions, setSessions] = useState(10);
  const [teacherId, setTeacherId] = useState("");
  const [room, setRoom] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");
  const [customTitle, setCustomTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId && activeCourses.length > 0) {
      const first = activeCourses[0];
      setCourseId(first.id);
      setSessions(first.default_sessions);
      setEndTime(addMinutesToTime("10:00", first.duration_minutes || 60));
    }
  }, [activeCourses, courseId]);

  useEffect(() => {
    if (!teacherId && activeTeachers.length > 0) {
      setTeacherId(activeTeachers[0].id);
    }
  }, [activeTeachers, teacherId]);

  const selectedCourse = useMemo(
    () => activeCourses.find((c) => c.id === courseId) ?? null,
    [activeCourses, courseId]
  );
  const selectedTeacher = useMemo(
    () => activeTeachers.find((t) => t.id === teacherId) ?? null,
    [activeTeachers, teacherId]
  );

  const teachersById = useMemo(
    () => new Map(schoolData.users.filter((u) => u.role === "teacher").map((u) => [u.id, u])),
    [schoolData.users]
  );
  const coursesById = useMemo(
    () => new Map(schoolData.courses.map((c) => [c.id, c])),
    [schoolData.courses]
  );
  const studentsById = useMemo(
    () => new Map(schoolData.users.filter((u) => u.role === "student").map((u) => [u.id, u])),
    [schoolData.users]
  );

  const enrolledScheduleIdsForStudent = useMemo(() => {
    const set = new Set<string>();
    for (const enr of schoolData.enrollments) {
      if (enr.student_id === studentId && enr.status === "enrolled") {
        set.add(enr.schedule_id);
      }
    }
    return set;
  }, [schoolData.enrollments, studentId]);

  const enrolledStudentsBySchedule = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const enr of schoolData.enrollments) {
      if (enr.status !== "enrolled") continue;
      const stName = studentsById.get(enr.student_id)?.full_name;
      if (!stName) continue;
      const arr = map.get(enr.schedule_id);
      if (arr) arr.push(stName);
      else map.set(enr.schedule_id, [stName]);
    }
    return map;
  }, [schoolData.enrollments, studentsById]);

  const handleCourseChange = (id: string) => {
    setCourseId(id);
    const found = activeCourses.find((c) => c.id === id);
    if (found) {
      setSessions(found.default_sessions);
      setEndTime(addMinutesToTime(startTime, found.duration_minutes || 60));
      setSelectedDates((prev) => prev.slice(0, found.default_sessions));
    }
  };

  const handleSessionsChange = (val: number) => {
    const safeVal = Number.isNaN(val) ? 1 : Math.max(1, Math.min(100, val));
    setSessions(safeVal);
    setSelectedDates((prev) => prev.slice(0, safeVal));
  };

  const handleStartTimeChange = (val: string) => {
    setStartTime(val);
    const dur = selectedCourse?.duration_minutes ?? 60;
    setEndTime(addMinutesToTime(val, dur));
  };

  const invalidTimeRange = !startTime || !endTime || endTime <= startTime;
  const trimmedRoom = room.trim();

  // Compute conflict details per date for the chosen teacher, room, student, and time window
  const conflictsByDate = useMemo(() => {
    const map = new Map<string, ConflictItem[]>();
    if (invalidTimeRange) return map;

    for (const sch of schoolData.schedules) {
      if (sch.status === "cancelled") continue;
      if (!timesOverlap(startTime, endTime, sch.start_time, sch.end_time)) continue;

      const reasons: string[] = [];
      if (teacherId && sch.teacher_id === teacherId) {
        reasons.push("ครูติดสอน");
      }
      if (trimmedRoom && (sch.room ?? "").trim() === trimmedRoom) {
        reasons.push(`ห้อง ${trimmedRoom} ไม่ว่าง`);
      }
      if (enrolledScheduleIdsForStudent.has(sch.id)) {
        reasons.push("นักเรียนมีคาบเรียนอื่น");
      }
      if (reasons.length === 0) continue;

      const cTitle = sch.title || coursesById.get(sch.course_id)?.title || "คาบสอน";
      const tName = teachersById.get(sch.teacher_id)?.full_name || "ครู";
      const enrNames = enrolledStudentsBySchedule.get(sch.id) ?? [];
      const who = enrNames.length > 0 ? ` (${enrNames.join(", ")})` : "";
      const summary = `${sch.start_time}–${sch.end_time} · ${cTitle} · ${tName}${who}${
        sch.room ? ` · ${sch.room}` : ""
      }`;

      const list = map.get(sch.scheduled_date) ?? [];
      list.push({ scheduleId: sch.id, reasons, summary });
      map.set(sch.scheduled_date, list);
    }
    return map;
  }, [
    schoolData.schedules,
    teacherId,
    trimmedRoom,
    enrolledScheduleIdsForStudent,
    startTime,
    endTime,
    invalidTimeRange,
    coursesById,
    teachersById,
    enrolledStudentsBySchedule,
  ]);

  const selectedDateSet = useMemo(() => new Set(selectedDates), [selectedDates]);

  const selectedConflicts = useMemo(
    () => selectedDates.filter((d) => conflictsByDate.has(d)),
    [selectedDates, conflictsByDate]
  );

  // Build FullCalendar events:
  // 1) Existing schedules for the selected teacher, room, or student
  // 2) Draft events for the user's selectedDates
  const calendarEvents = useMemo<EventInput[]>(() => {
    const events: EventInput[] = [];
    const seenIds = new Set<string>();

    for (const sch of schoolData.schedules) {
      if (sch.status === "cancelled") continue;
      const isStudent = enrolledScheduleIdsForStudent.has(sch.id);
      const isTeacher = Boolean(teacherId && sch.teacher_id === teacherId);
      const isRoom = Boolean(trimmedRoom && (sch.room ?? "").trim() === trimmedRoom);

      if (!isStudent && !isTeacher && !isRoom) continue;
      if (seenIds.has(sch.id)) continue;
      seenIds.add(sch.id);

      const overlap =
        !invalidTimeRange && timesOverlap(startTime, endTime, sch.start_time, sch.end_time);
      const cTitle = sch.title || coursesById.get(sch.course_id)?.title || "คาบสอน";
      const tName = teachersById.get(sch.teacher_id)?.full_name || "ครู";
      const enrNames = enrolledStudentsBySchedule.get(sch.id) ?? [];
      const roleLabel = isStudent
        ? "คาบนักเรียน"
        : isTeacher && isRoom
        ? "ครู & ห้อง"
        : isTeacher
        ? `ครู: ${tName}`
        : `ห้อง: ${sch.room}`;

      events.push({
        id: `existing-${sch.id}`,
        title: `${sch.start_time} ${cTitle}`,
        start: `${sch.scheduled_date}T${sch.start_time}:00`,
        end: `${sch.scheduled_date}T${sch.end_time}:00`,
        extendedProps: {
          kind: overlap ? "conflict" : isStudent ? "student" : "busy",
          schedule: sch,
          roleLabel,
          courseTitle: cTitle,
          teacherName: tName,
          studentNames: enrNames.join(", "),
        },
      });
    }

    const sortedSelected = [...selectedDates].sort();
    sortedSelected.forEach((dStr, idx) => {
      const hasConflict = conflictsByDate.has(dStr);
      const st = startTime || "10:00";
      const et = endTime > st ? endTime : addMinutesToTime(st, 60);
      events.push({
        id: `draft-${dStr}`,
        title: `ครั้งที่ ${idx + 1}: ${customTitle.trim() || selectedCourse?.title || "แพ็กเกจใหม่"}`,
        start: `${dStr}T${st}:00`,
        end: `${dStr}T${et}:00`,
        extendedProps: {
          kind: hasConflict ? "draft-conflict" : "draft",
          sessionOrder: idx + 1,
          courseTitle: customTitle.trim() || selectedCourse?.title || "แพ็กเกจใหม่",
          teacherName: selectedTeacher?.full_name || "ยังไม่เลือกครู",
          roomName: trimmedRoom || "ไม่ระบุห้อง",
        },
      });
    });

    return events;
  }, [
    schoolData.schedules,
    enrolledScheduleIdsForStudent,
    teacherId,
    trimmedRoom,
    invalidTimeRange,
    startTime,
    endTime,
    coursesById,
    teachersById,
    enrolledStudentsBySchedule,
    selectedDates,
    conflictsByDate,
    customTitle,
    selectedCourse,
    selectedTeacher,
  ]);

  const toggleDate = (dStr: string) => {
    setSubmitError(null);
    setSelectedDates((prev) => {
      if (prev.includes(dStr)) {
        return prev.filter((item) => item !== dStr);
      }
      if (prev.length >= sessions) {
        setSubmitError(`เลือกวันเรียนได้สูงสุด ${sessions} ครั้งตามจำนวนแพ็กเกจ`);
        return prev;
      }
      return [...prev, dStr].sort();
    });
  };

  const handleDateClick = (info: DateClickInfo) => {
    const dStr = info.dateStr.slice(0, 10);
    toggleDate(dStr);
  };

  const handleFillWeekly = () => {
    setSubmitError(null);
    if (selectedDates.length === 0) {
      setSubmitError("กรุณาคลิกเลือกวันเริ่มต้นบนปฏิทินอย่างน้อย 1 วันก่อน");
      return;
    }
    const base = new Date(selectedDates[0] + "T00:00:00+07:00");
    const nextSet = new Set(selectedDates);
    let offsetWeeks = 1;
    while (nextSet.size < sessions && offsetWeeks <= 52) {
      const candidate = new Date(base);
      candidate.setDate(base.getDate() + offsetWeeks * 7);
      nextSet.add(formatYMD(candidate));
      offsetWeeks++;
    }
    setSelectedDates(Array.from(nextSet).sort().slice(0, sessions));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!student || !courseId || sessions < 1 || submitting) return;
    if (selectedDates.length > sessions) {
      setSubmitError(`จำนวนวันที่เลือกต้องไม่เกิน ${sessions} ครั้ง`);
      return;
    }
    if (selectedDates.length > 0) {
      if (!teacherId) {
        setSubmitError("กรุณาเลือกครูผู้สอนสำหรับวันเรียนที่กำหนด");
        return;
      }
      if (invalidTimeRange) {
        setSubmitError("เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น");
        return;
      }
      if (selectedConflicts.length > 0) {
        setSubmitError(
          `พบวันเวลาชน ${selectedConflicts.length} วัน กรุณาเปลี่ยนเวลา/ครู/ห้อง หรือนำวันที่ชนออก`
        );
        return;
      }
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      await createPackageWithSchedules({
        student_id: student.id,
        course_id: courseId,
        total_sessions: sessions,
        teacher_id: selectedDates.length > 0 ? teacherId : undefined,
        start_time: selectedDates.length > 0 ? startTime : undefined,
        end_time: selectedDates.length > 0 ? endTime : undefined,
        room: selectedDates.length > 0 && trimmedRoom ? trimmedRoom : undefined,
        title: selectedDates.length > 0 && customTitle.trim() ? customTitle.trim() : undefined,
        notes: selectedDates.length > 0 && notes.trim() ? notes.trim() : undefined,
        scheduled_dates: selectedDates,
      });
      await reload();
      router.push(`/students/${student.id}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "บันทึกแพ็กเกจและตารางเรียนไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && schoolData.users.length === 0) {
    return <PageSkeleton variant="detail" />;
  }

  if (!student) {
    return (
      <div
        id="music-school-package-new-not-found"
        className="music-school-package-new__not-found mx-auto max-w-3xl rounded-xl border border-[#1e2028] bg-[#111217] p-8 text-center"
      >
        <p
          id="music-school-package-new-not-found-text"
          className="music-school-package-new__not-found-text text-xs lg:text-sm text-[#9a9cae]"
        >
          ไม่พบข้อมูลนักเรียน
        </p>
        <Link
          id="music-school-package-new-not-found-back"
          href="/students"
          className="music-school-package-new__not-found-back mt-3 inline-flex items-center gap-1 text-xs lg:text-sm text-[#1b84ff] hover:underline"
        >
          <i id="music-school-package-new-not-found-icon" className="music-school-package-new__not-found-icon ri-arrow-left-line" aria-hidden="true" />
          กลับหน้ารายชื่อนักเรียน
        </Link>
      </div>
    );
  }

  const remainingUnscheduled = Math.max(0, sessions - selectedDates.length);
  const saveIssue = !courseId ? "เลือกคอร์สก่อนบันทึก"
    : sessions < 1 ? "ระบุจำนวนครั้งที่ซื้อก่อนบันทึก"
    : selectedConflicts.length > 0 ? "แก้คาบที่เวลาชนกันก่อนบันทึก"
    : selectedDates.length > 0 && !teacherId ? "เลือกครูผู้สอนสำหรับวันที่ลงตาราง"
    : selectedDates.length > 0 && invalidTimeRange ? "ตรวจเวลาเริ่มต้นและสิ้นสุดก่อนบันทึก"
    : null;

  return (
    <div
      id="music-school-package-new"
      className="music-school-package-new mx-auto max-w-7xl space-y-5"
    >
      <Link
        id="music-school-package-new-back-link"
        className="music-school-package-new__back-link inline-flex items-center gap-2 text-xs lg:text-sm text-[#9a9cae] hover:text-[#1b84ff]"
        href={`/students/${student.id}`}
      >
        <i id="music-school-package-new-back-icon" className="music-school-package-new__back-icon ri-arrow-left-line" aria-hidden="true" />
        กลับหน้าข้อมูลนักเรียน
      </Link>

      <header id="music-school-package-new-header" className="music-school-package-new__header flex flex-col gap-4 rounded-2xl border border-[#1e2028] bg-[#111217] p-4 sm:p-5 xl:flex-row xl:items-center xl:justify-between">
        <div id="music-school-package-new-header-info" className="music-school-package-new__header-info min-w-0">
          <h1 id="music-school-package-new-title" className="music-school-package-new__title text-2xl leading-tight text-[#f5f5f5] sm:text-[1.75rem]">เพิ่มแพ็กเกจเรียน</h1>
          <p id="music-school-package-new-subtitle" className="music-school-package-new__subtitle mt-1.5 text-xs lg:text-sm text-[#9a9cae]">เลือกคอร์สและจำนวนครั้ง แล้วจัดวันเรียนล่วงหน้าได้ตามต้องการ</p>
          <a id="music-school-package-new-review-link" className="music-school-package-new__review-link mt-2 inline-flex items-center gap-1 text-xs lg:text-sm text-[#1b84ff] hover:underline" href="#music-school-package-new-selected-card">
            ไปที่สรุปแพ็กเกจ
            <i id="music-school-package-new-review-link-icon" className="music-school-package-new__review-link-icon ri-arrow-down-line" aria-hidden="true" />
          </a>
        </div>
        <div id="music-school-package-new-header-stats" className="music-school-package-new__header-stats flex min-w-0 items-center gap-3 rounded-xl border border-[#1e2028] bg-[#16181f] px-3 py-2.5">
          <div id="music-school-package-new-student-avatar" className="music-school-package-new__student-avatar grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[#1b84ff]/10 text-[#1b84ff]">
            {student.avatar_url ? (
              <img id="music-school-package-new-student-photo" className="music-school-package-new__student-photo h-full w-full object-cover" src={student.avatar_url} alt="" width={40} height={40} />
            ) : (
              <i id="music-school-package-new-student-avatar-icon" className="music-school-package-new__student-avatar-icon ri-user-line text-lg" aria-hidden="true" />
            )}
          </div>
          <div id="music-school-package-new-student-summary" className="music-school-package-new__student-summary min-w-0 flex-1">
            <div id="music-school-package-new-title-row" className="music-school-package-new__title-row flex flex-wrap items-center gap-x-2 gap-y-1">
              <p id="music-school-package-new-student-name" className="music-school-package-new__student-name break-words text-xs lg:text-sm text-[#f5f5f5]">{student.full_name}</p>
              <StatusBadge id="music-school-package-new-student-status" value={student.is_active ? "active" : "inactive"} />
            </div>
            <p id="music-school-package-new-student-contact" className="music-school-package-new__student-contact break-words text-xs lg:text-sm text-[#9a9cae]">{student.email}{student.phone ? ` · ${student.phone}` : ""}</p>
          </div>
        </div>
      </header>

      {/* Main 2-Column Workspace */}
      <form
        id="music-school-package-new-form"
        onSubmit={handleSubmit}
        className="music-school-package-new__form grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[400px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-5 lg:[&>#music-school-package-new-calendar-card]:col-start-2 lg:[&>#music-school-package-new-calendar-card]:row-start-1 lg:[&>#music-school-package-new-calendar-card]:row-span-2"
      >
        {/* Package and lesson settings */}
        <div
          id="music-school-package-new-sidebar"
          className="music-school-package-new__sidebar min-w-0 space-y-4 lg:col-start-1 lg:row-start-1"
        >
          <Card
            id="music-school-package-new-course-card"
            className="music-school-package-new__course-card space-y-4 rounded-2xl border-[#1e2028] bg-[#111217] p-4 sm:p-5"
          >
            <div id="music-school-package-new-course-head" className="music-school-package-new__course-head relative min-h-10 border-b border-[#1e2028] pb-3 pl-12">
              <i id="music-school-package-new-course-heading-icon" className="music-school-package-new__course-heading-icon ri-book-open-line absolute left-0 top-0 grid h-9 w-9 place-items-center rounded-lg bg-sky-500/10 text-lg text-[#1b84ff]" aria-hidden="true" />
              <h2 id="music-school-package-new-course-heading" className="music-school-package-new__course-heading text-base font-normal text-[#f5f5f5]">
                ข้อมูลแพ็กเกจ
              </h2>
              <p id="music-school-package-new-course-desc" className="music-school-package-new__course-desc mt-0.5 text-xs lg:text-sm text-[#9a9cae]">
                เลือกคอร์สและจำนวนครั้งที่ซื้อ
              </p>
            </div>

            <div id="music-school-package-new-course-field" className="music-school-package-new__field">
              <Label
                id="music-school-package-new-course-label"
                htmlFor="music-school-package-new-course-select"
                className="music-school-package-new__label block text-[#9a9cae]"
              >
                คอร์สเรียน *
              </Label>
              <select
                id="music-school-package-new-course-select"
                value={courseId}
                onChange={(e) => handleCourseChange(e.target.value)}
                className="music-school-package-new__select mt-1.5 w-full rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none"
              >
                {activeCourses.map((c) => (
                  <option
                    key={c.id}
                    id={`music-school-package-new-course-option-${c.id}`}
                    value={c.id}
                    className="music-school-package-new__option"
                  >
                    {c.title} ({c.instrument})
                  </option>
                ))}
              </select>
            </div>

            {selectedCourse && (
              <div
                id="music-school-package-new-course-summary"
                className="music-school-package-new__course-summary grid grid-cols-2 gap-2 rounded-lg border border-[#1e2028] bg-[#16181f] p-3 text-xs lg:text-sm"
              >
                <div id="music-school-package-new-course-inst" className="music-school-package-new__course-stat">
                  <span id="music-school-package-new-course-inst-label" className="music-school-package-new__course-stat-label block text-[#6b6e7f]">เครื่องดนตรี</span>
                  <span id="music-school-package-new-course-inst-val" className="music-school-package-new__course-stat-val text-[#f5f5f5]">{selectedCourse.instrument}</span>
                </div>
                <div id="music-school-package-new-course-lvl" className="music-school-package-new__course-stat">
                  <span id="music-school-package-new-course-lvl-label" className="music-school-package-new__course-stat-label block text-[#6b6e7f]">ระดับ</span>
                  <span id="music-school-package-new-course-lvl-val" className="music-school-package-new__course-stat-val text-[#f5f5f5]">
                    {LEVEL_LABELS[selectedCourse.level] ?? selectedCourse.level}
                  </span>
                </div>
                <div id="music-school-package-new-course-dur" className="music-school-package-new__course-stat">
                  <span id="music-school-package-new-course-dur-label" className="music-school-package-new__course-stat-label block text-[#6b6e7f]">ความยาวต่อคาบ</span>
                  <span id="music-school-package-new-course-dur-val" className="music-school-package-new__course-stat-val text-[#f5f5f5]">{selectedCourse.duration_minutes} นาที</span>
                </div>
                <div id="music-school-package-new-course-price" className="music-school-package-new__course-stat">
                  <span id="music-school-package-new-course-price-label" className="music-school-package-new__course-stat-label block text-[#6b6e7f]">ราคาแพ็กเกจ</span>
                  <span id="music-school-package-new-course-price-val" className="music-school-package-new__course-stat-val text-[#17c653]">
                    {selectedCourse.price.toLocaleString()} บาท
                  </span>
                </div>
              </div>
            )}

            <div id="music-school-package-new-sessions-field" className="music-school-package-new__field">
              <Label
                id="music-school-package-new-sessions-label"
                htmlFor="music-school-package-new-sessions-input"
                className="music-school-package-new__label block text-[#9a9cae]"
              >
                จำนวนครั้งที่ซื้อ *
              </Label>
              <Input
                id="music-school-package-new-sessions-input"
                type="number"
                min={1}
                max={100}
                required
                value={sessions}
                onChange={(e) => handleSessionsChange(Number(e.target.value))}
                className="music-school-package-new__input mt-1.5 border-[#1e2028] bg-[#16181f]"
              />
            </div>
          </Card>

          <Card
            id="music-school-package-new-schedule-card"
            className="music-school-package-new__schedule-card space-y-4 rounded-2xl border-[#1e2028] bg-[#111217] p-4 sm:p-5"
          >
            <div id="music-school-package-new-schedule-head" className="music-school-package-new__schedule-head relative min-h-10 border-b border-[#1e2028] pb-3 pl-12">
              <i id="music-school-package-new-schedule-heading-icon" className="music-school-package-new__schedule-heading-icon ri-time-line absolute left-0 top-0 grid h-9 w-9 place-items-center rounded-lg bg-sky-500/10 text-lg text-[#1b84ff]" aria-hidden="true" />
              <h2 id="music-school-package-new-schedule-heading" className="music-school-package-new__schedule-heading text-base font-normal text-[#f5f5f5]">
                ตั้งค่าคาบเรียน
              </h2>
              <p id="music-school-package-new-schedule-desc" className="music-school-package-new__schedule-desc mt-0.5 text-xs lg:text-sm text-[#9a9cae]">
                ครู เวลา และห้องนี้ใช้กับทุกวันที่เลือก
              </p>
            </div>

            <div id="music-school-package-new-teacher-field" className="music-school-package-new__field">
              <Label
                id="music-school-package-new-teacher-label"
                htmlFor="music-school-package-new-teacher-select"
                className="music-school-package-new__label block text-[#9a9cae]"
              >
                ครูผู้สอน
              </Label>
              <select
                id="music-school-package-new-teacher-select"
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="music-school-package-new__select mt-1.5 w-full rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none"
              >
                <option id="music-school-package-new-teacher-empty" className="music-school-package-new__option" value="">
                  -- เลือกครูผู้สอน --
                </option>
                {activeTeachers.map((t) => (
                  <option
                    key={t.id}
                    id={`music-school-package-new-teacher-option-${t.id}`}
                    value={t.id}
                    className="music-school-package-new__option"
                  >
                    {t.full_name}{t.specialty ? ` (${t.specialty})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div id="music-school-package-new-room-field" className="music-school-package-new__field">
              <Label
                id="music-school-package-new-room-label"
                htmlFor="music-school-package-new-room-select"
                className="music-school-package-new__label block text-[#9a9cae]"
              >
                ห้องเรียน (ไม่บังคับ)
              </Label>
              <select
                id="music-school-package-new-room-select"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="music-school-package-new__select mt-1.5 w-full rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none"
              >
                <option id="music-school-package-new-room-empty" className="music-school-package-new__option" value="">
                  ไม่ระบุห้องเรียน
                </option>
                {activeRooms.map((r) => (
                  <option
                    key={r.id}
                    id={`music-school-package-new-room-option-${r.id}`}
                    value={r.name}
                    className="music-school-package-new__option"
                  >
                    {r.name}{r.instrument ? ` · ${r.instrument}` : ""} (จุ {r.capacity} คน)
                  </option>
                ))}
              </select>
            </div>

            <div id="music-school-package-new-time-grid" className="music-school-package-new__time-grid grid grid-cols-2 gap-3">
              <div id="music-school-package-new-start-field" className="music-school-package-new__field">
                <Label
                  id="music-school-package-new-start-label"
                  htmlFor="music-school-package-new-start-input"
                  className="music-school-package-new__label block text-[#9a9cae]"
                >
                  เวลาเริ่ม
                </Label>
                <Input
                  id="music-school-package-new-start-input"
                  type="time"
                  value={startTime}
                  onChange={(e) => handleStartTimeChange(e.target.value)}
                  className="music-school-package-new__input mt-1.5 border-[#1e2028] bg-[#16181f]"
                />
              </div>

              <div id="music-school-package-new-end-field" className="music-school-package-new__field">
                <Label
                  id="music-school-package-new-end-label"
                  htmlFor="music-school-package-new-end-input"
                  className="music-school-package-new__label block text-[#9a9cae]"
                >
                  เวลาสิ้นสุด
                </Label>
                <Input
                  id="music-school-package-new-end-input"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="music-school-package-new__input mt-1.5 border-[#1e2028] bg-[#16181f]"
                />
              </div>
            </div>

            {invalidTimeRange && (
              <p
                id="music-school-package-new-time-error"
                className="music-school-package-new__time-error text-xs lg:text-sm text-[#f8285a]"
              >
                เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น
              </p>
            )}

            <div id="music-school-package-new-title-field" className="music-school-package-new__field">
              <Label
                id="music-school-package-new-custom-title-label"
                htmlFor="music-school-package-new-custom-title-input"
                className="music-school-package-new__label block text-[#9a9cae]"
              >
                หัวข้อคาบเรียน (ไม่บังคับ)
              </Label>
              <Input
                id="music-school-package-new-custom-title-input"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={selectedCourse?.title || "เช่น Piano พื้นฐาน"}
                className="music-school-package-new__input mt-1.5 border-[#1e2028] bg-[#16181f]"
              />
            </div>

            <div id="music-school-package-new-notes-field" className="music-school-package-new__field">
              <Label
                id="music-school-package-new-notes-label"
                htmlFor="music-school-package-new-notes-input"
                className="music-school-package-new__label block text-[#9a9cae]"
              >
                หมายเหตุเพิ่มเติม (ไม่บังคับ)
              </Label>
              <Textarea
                id="music-school-package-new-notes-input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="เช่น เน้นเตรียมสอบเกรด หรือขอห้องที่มีเปียโนใหญ่"
                className="music-school-package-new__textarea mt-1.5 min-h-[68px] border-[#1e2028] bg-[#16181f]"
              />
            </div>
          </Card>

        </div>

        <PackageCalendar
          idBase="music-school-package-new"
          events={calendarEvents}
          onDateClick={handleDateClick}
          onEventClick={(info) => {
            if (info.event.start) toggleDate(formatYMD(info.event.start));
          }}
          dayCellClass={(arg) => {
            const date = formatYMD(arg.date);
            if (selectedDateSet.has(date)) return "!bg-[#1b84ff]/10 ring-2 ring-inset ring-[#1b84ff]";
            return conflictsByDate.has(date) ? "!bg-[#f8285a]/5" : "";
          }}
          legend={
          <div
            id="music-school-package-new-legend"
            className="music-school-package-new__legend flex flex-wrap items-center gap-4 text-xs lg:text-sm text-[#9a9cae]"
          >
            <span id="music-school-package-new-legend-draft" className="music-school-package-new__legend-item inline-flex items-center gap-1.5">
              <span id="music-school-package-new-legend-dot-draft" className="music-school-package-new__legend-dot h-2.5 w-2.5 rounded-full bg-[#1b84ff]" />
              วันที่เลือกสำหรับแพ็กเกจนี้
            </span>
            <span id="music-school-package-new-legend-student" className="music-school-package-new__legend-item inline-flex items-center gap-1.5">
              <span id="music-school-package-new-legend-dot-student" className="music-school-package-new__legend-dot h-2.5 w-2.5 rounded-full bg-[#17c653]" />
              คาบเดิมของนักเรียน
            </span>
            <span id="music-school-package-new-legend-busy" className="music-school-package-new__legend-item inline-flex items-center gap-1.5">
              <span id="music-school-package-new-legend-dot-busy" className="music-school-package-new__legend-dot h-2.5 w-2.5 rounded-full bg-[#f6c000]" />
              คาบของครู/ห้อง (เวลาไม่ชน)
            </span>
            <span id="music-school-package-new-legend-conflict" className="music-school-package-new__legend-item inline-flex items-center gap-1.5">
              <span id="music-school-package-new-legend-dot-conflict" className="music-school-package-new__legend-dot h-2.5 w-2.5 rounded-full bg-[#f8285a]" />
              เวลาชน (คลิกดูรายละเอียดได้)
            </span>
          </div>
          }
          renderEvent={(arg: EventDisplayInfo) => {
            const kind = String(arg.event.extendedProps.kind ?? "busy");
            const isDraft = kind === "draft" || kind === "draft-conflict";
            const colorClass =
              kind === "draft"
                ? "bg-[#1b84ff] text-white border-[#156fd6]"
                : kind === "draft-conflict" || kind === "conflict"
                ? "bg-[#f8285a] text-white border-[#e11d48]"
                : kind === "student"
                ? "bg-[#17c653]/15 text-[#15803d] border-[#17c653]/40"
                : "bg-[#f6c000]/20 text-[#92400e] border-[#f6c000]/40";

            const sub = isDraft
              ? `${arg.event.extendedProps.teacherName} · ${arg.event.extendedProps.roomName}`
              : `${arg.event.extendedProps.roleLabel}${
                  arg.event.extendedProps.studentNames
                    ? ` · ${arg.event.extendedProps.studentNames}`
                    : ""
                }`;

            return (
              <div
                id={`music-school-package-new-event-${arg.event.id}`}
                title={`${arg.event.title} (${sub})`}
                className={`music-school-package-new__event w-full truncate rounded border px-1.5 py-0.5 text-[11px] leading-tight ${colorClass}`}
              >
                <div
                  id={`music-school-package-new-event-title-${arg.event.id}`}
                  className="music-school-package-new__event-title truncate font-normal"
                >
                  {arg.event.title}
                </div>
                <div
                  id={`music-school-package-new-event-sub-${arg.event.id}`}
                  className="music-school-package-new__event-sub truncate opacity-90"
                >
                  {sub}
                </div>
              </div>
            );
          }}
        />

        {/* Selected Dates List */}
        <Card
          id="music-school-package-new-selected-card"
          className="music-school-package-new__selected-card min-w-0 scroll-mt-24 space-y-4 rounded-2xl border-[#1e2028] bg-[#111217] p-4 sm:p-5 lg:col-start-1 lg:row-start-2"
        >
          <div id="music-school-package-new-selected-head" className="music-school-package-new__selected-head flex items-center justify-between gap-2 border-b border-[#1e2028] pb-3">
            <div id="music-school-package-new-selected-title-wrap" className="music-school-package-new__selected-title-wrap">
              <h2 id="music-school-package-new-selected-heading" className="music-school-package-new__selected-heading text-base font-normal text-[#f5f5f5]">
                ตรวจสอบก่อนบันทึก
              </h2>
              <p id="music-school-package-new-selected-desc" className="music-school-package-new__selected-desc text-xs lg:text-sm text-[#9a9cae]">
                ตรวจวันเรียนและสิทธิ์ที่ยังไม่ได้ลงตาราง
              </p>
            </div>
          </div>

          <dl id="music-school-package-new-review-totals" className="music-school-package-new__review-totals grid grid-cols-3 gap-2 rounded-xl border border-[#1e2028] bg-[#16181f] p-3">
            {[
              { id: "purchased", label: "ซื้อทั้งหมด", value: sessions },
              { id: "booked", label: "เลือกวันแล้ว", value: selectedDates.length },
              { id: "remaining", label: "รอลงตาราง", value: remainingUnscheduled },
            ].map((item) => (
              <div key={item.id} id={`music-school-package-new-review-total-${item.id}`} className="music-school-package-new__review-total min-w-0">
                <dt id={`music-school-package-new-review-label-${item.id}`} className="music-school-package-new__review-label text-xs lg:text-sm leading-tight text-[#9a9cae]">{item.label}</dt>
                <dd id={`music-school-package-new-review-value-${item.id}`} className={`music-school-package-new__review-value mt-1 text-lg leading-none tabular-nums ${item.id === "booked" ? "text-[#1b84ff]" : "text-[#f5f5f5]"}`}>{item.value}</dd>
              </div>
            ))}
          </dl>

          <div id="music-school-package-new-quick-actions" className="music-school-package-new__quick-actions flex flex-wrap items-center gap-2">
            <Button
              id="music-school-package-new-fill-weekly-btn"
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleFillWeekly}
              disabled={selectedDates.length === 0 || selectedDates.length >= sessions}
              className="music-school-package-new__fill-weekly-btn text-xs lg:text-sm"
            >
              <i id="music-school-package-new-fill-weekly-icon" className="music-school-package-new__fill-weekly-icon ri-repeat-line" aria-hidden="true" />
              เติมทุกสัปดาห์จนครบ {sessions} ครั้ง
            </Button>
            {selectedDates.length > 0 && (
              <Button
                id="music-school-package-new-clear-dates-btn"
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedDates([])}
                className="music-school-package-new__clear-dates-btn text-xs lg:text-sm text-[#f8285a] hover:text-[#f8285a]"
              >
                <i id="music-school-package-new-clear-dates-icon" className="music-school-package-new__clear-dates-icon ri-delete-bin-line" aria-hidden="true" />
                ล้างทั้งหมด
              </Button>
            )}
          </div>

          {selectedDates.length === 0 ? (
            <div
              id="music-school-package-new-selected-empty"
              className="music-school-package-new__selected-empty rounded-lg border border-dashed border-[#1e2028] bg-[#16181f] p-4 text-center text-xs lg:text-sm text-[#9a9cae]"
            >
              ยังไม่มีวันเรียนที่เลือก เลือกในปฏิทิน หรือบันทึกแพ็กเกจก่อนแล้วนัดวันเรียนภายหลัง
            </div>
          ) : (
            <ul
              id="music-school-package-new-selected-list"
              className="music-school-package-new__selected-list max-h-72 space-y-2 overflow-y-auto pr-1"
            >
              {selectedDates.map((dStr, _idx) => {
                const items = conflictsByDate.get(dStr) ?? [];
                const hasConflict = items.length > 0;
                const formatted = thaiFullDate.format(new Date(dStr + "T00:00:00+07:00"));
                return (
                  <li
                    key={dStr}
                    id={`music-school-package-new-selected-item-${dStr}`}
                    className={`music-school-package-new__selected-item rounded-lg border p-3 text-xs lg:text-sm ${
                      hasConflict
                        ? "border-[#f8285a]/50 bg-[#f8285a]/10"
                        : "border-[#1e2028] bg-[#16181f]"
                    }`}
                  >
                    <div
                      id={`music-school-package-new-selected-row-${dStr}`}
                      className="music-school-package-new__selected-row flex items-start justify-between gap-2"
                    >
                      <div id={`music-school-package-new-selected-info-${dStr}`} className="music-school-package-new__selected-info space-y-1">
                        <div id={`music-school-package-new-selected-top-${dStr}`} className="music-school-package-new__selected-top flex flex-wrap items-center gap-1.5">
                          <span id={`music-school-package-new-selected-order-${dStr}`} className="music-school-package-new__selected-order rounded bg-[#1b84ff]/15 px-1.5 py-0.5 text-[11px] text-[#1b84ff]">
                            ครั้งที่ {_idx + 1}
                          </span>
                          <span id={`music-school-package-new-selected-date-${dStr}`} className="music-school-package-new__selected-date font-normal text-[#f5f5f5]">
                            {formatted}
                          </span>
                          <span
                            id={`music-school-package-new-selected-status-${dStr}`}
                            className={`music-school-package-new__selected-status text-[11px] ${
                              hasConflict ? "text-[#f8285a]" : "text-[#17c653]"
                            }`}
                          >
                            {hasConflict ? "· เวลาชน" : "· พร้อมจอง"}
                          </span>
                        </div>
                        <p id={`music-school-package-new-selected-meta-${dStr}`} className="music-school-package-new__selected-meta text-[#9a9cae]">
                          {startTime}–{endTime} · {selectedTeacher?.full_name || "ยังไม่เลือกครู"}
                          {trimmedRoom ? ` · ${trimmedRoom}` : ""}
                        </p>
                        {hasConflict && (
                          <div id={`music-school-package-new-selected-conflicts-${dStr}`} className="music-school-package-new__selected-conflicts space-y-0.5 pt-1 text-[11px] text-[#f8285a]">
                            {items.map((c, cIdx) => (
                              <p key={`${c.scheduleId}-${cIdx}`} id={`music-school-package-new-selected-conflict-line-${dStr}-${cIdx}`} className="music-school-package-new__selected-conflict-line">
                                • {c.reasons.join(" + ")}: {c.summary}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                      <button
                        id={`music-school-package-new-selected-remove-${dStr}`}
                        type="button"
                        onClick={() => toggleDate(dStr)}
                        aria-label={`นำวันที่ ${formatted} ออก`}
                        className="music-school-package-new__selected-remove shrink-0 rounded p-1 text-[#9a9cae] hover:bg-[#1e2028] hover:text-[#f8285a]"
                      >
                        <i id={`music-school-package-new-selected-remove-icon-${dStr}`} className="music-school-package-new__selected-remove-icon ri-close-line text-xs lg:text-sm" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {submitError && (
            <div
              id="music-school-package-new-submit-error"
              className="music-school-package-new__submit-error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
            >
              {submitError}
            </div>
          )}

          {saveIssue && !submitError && (
            <p id="music-school-package-new-save-hint" className="music-school-package-new__save-hint text-xs lg:text-sm text-[#9a9cae]" role="status">{saveIssue}</p>
          )}
          <div id="music-school-package-new-actions" className="music-school-package-new__actions grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 border-t border-[#1e2028] pt-3">
            <Button asChild variant="outline" className="music-school-package-new__cancel-wrap">
              <Link
                id="music-school-package-new-cancel-btn"
                href={`/students/${student.id}`}
                className="music-school-package-new__cancel-btn"
              >
                ยกเลิก
              </Link>
            </Button>
            <Button
              id="music-school-package-new-submit-btn"
              type="submit"
              disabled={submitting || saveIssue !== null}
              className="music-school-package-new__submit-btn min-h-10 min-w-0 whitespace-normal"
            >
              <i id="music-school-package-new-submit-icon" className="music-school-package-new__submit-icon ri-check-line text-base" aria-hidden="true" />
              {submitting
                ? "กำลังบันทึก..."
                : selectedDates.length > 0
                ? `บันทึกพร้อม ${selectedDates.length} คาบ`
                : "บันทึกแพ็กเกจ"}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
