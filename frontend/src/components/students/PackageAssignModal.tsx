"use client";

import { format, isValid, parseISO } from "date-fns";
import { th } from "date-fns/locale";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import Calendar from "@/components/ui/Calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { isValidTimeRange } from "@/lib/schedule-utils";
import type {
  Course,
  Room,
  Schedule,
  ScheduleEnrollment,
  User,
} from "@/types/models";

interface PackageAssignModalProps {
  open: boolean;
  studentId: string;
  courses: Course[];
  teachers: User[];
  rooms: Room[];
  schedules: Schedule[];
  enrollments: ScheduleEnrollment[];
  onClose: () => void;
  onSubmit: (data: {
    course_id: string;
    total_sessions: number;
    teacher_id?: string;
    start_time?: string;
    end_time?: string;
    room?: string;
    scheduled_dates: string[];
  }) => void | Promise<void>;
}

const INPUT_CLASS =
  "mt-1.5 w-full rounded-lg bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]";

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function addMinutesToTime(startTime: string, durationMinutes: number): string {
  const total = Math.min(23 * 60 + 59, toMinutes(startTime) + durationMinutes);
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export default function PackageAssignModal({
  open,
  studentId,
  courses,
  teachers,
  rooms,
  schedules,
  enrollments,
  onClose,
  onSubmit,
}: PackageAssignModalProps) {
  const activeCourses = useMemo(
    () => courses.filter((c) => c.is_active),
    [courses]
  );
  const activeTeachers = useMemo(
    () => teachers.filter((t) => t.role === "teacher" && t.is_active),
    [teachers]
  );
  const activeRooms = useMemo(
    () => rooms.filter((r) => r.is_active),
    [rooms]
  );

  const [courseId, setCourseId] = useState(activeCourses[0]?.id ?? "");
  const [sessions, setSessions] = useState(
    activeCourses[0]?.default_sessions ?? 10
  );
  const [teacherId, setTeacherId] = useState(activeTeachers[0]?.id ?? "");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState(() =>
    addMinutesToTime("10:00", activeCourses[0]?.duration_minutes ?? 60)
  );
  const [room, setRoom] = useState("");
  const [selectedDates, setSelectedDates] = useState<Date[]>([]);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const defaultCourse = activeCourses[0];
    setCourseId(defaultCourse?.id ?? "");
    setSessions(defaultCourse?.default_sessions ?? 10);
    setTeacherId(activeTeachers[0]?.id ?? "");
    setStartTime("10:00");
    setEndTime(
      addMinutesToTime("10:00", defaultCourse?.duration_minutes ?? 60)
    );
    setRoom("");
    setSelectedDates([]);
    setCalendarOpen(false);
    setSubmitError(null);
    setSubmitting(false);
  }, [open, activeCourses, activeTeachers]);

  const selectedCourse = useMemo(
    () => activeCourses.find((c) => c.id === courseId),
    [activeCourses, courseId]
  );

  const handleCourseChange = (id: string) => {
    setCourseId(id);
    const found = activeCourses.find((c) => c.id === id);
    if (found) {
      setSessions(found.default_sessions);
      setEndTime(addMinutesToTime(startTime, found.duration_minutes || 60));
    }
  };

  const handleStartTimeChange = (nextStart: string) => {
    setStartTime(nextStart);
    if (nextStart) {
      const duration = selectedCourse?.duration_minutes ?? 60;
      setEndTime(addMinutesToTime(nextStart, duration));
    }
  };

  const { conflictDates, conflictReasons } = useMemo(() => {
    const reasons = new Map<string, string[]>();
    if (!isValidTimeRange(startTime, endTime)) {
      return { conflictDates: [] as Date[], conflictReasons: reasons };
    }

    const cStart = toMinutes(startTime);
    const cEnd = toMinutes(endTime);
    const normalizedRoom = room.trim().toLowerCase();
    const studentScheduleIds = new Set(
      enrollments
        .filter((e) => e.student_id === studentId && e.status === "enrolled")
        .map((e) => e.schedule_id)
    );

    for (const s of schedules) {
      if (s.status === "cancelled") continue;
      const eStart = toMinutes(s.start_time);
      const eEnd = toMinutes(s.end_time);
      if (!(cStart < eEnd && cEnd > eStart)) continue;

      const dateReasons: string[] = [];
      if (teacherId && s.teacher_id === teacherId) {
        dateReasons.push("ครูติดสอน");
      }
      if (
        normalizedRoom &&
        (s.room || "").trim().toLowerCase() === normalizedRoom
      ) {
        dateReasons.push("ห้องไม่ว่าง");
      }
      if (studentScheduleIds.has(s.id)) {
        dateReasons.push("นักเรียนมีเรียน");
      }

      if (dateReasons.length > 0) {
        const existing = reasons.get(s.scheduled_date) ?? [];
        for (const r of dateReasons) {
          if (!existing.includes(r)) existing.push(r);
        }
        reasons.set(s.scheduled_date, existing);
      }
    }

    const dates: Date[] = [];
    for (const dateStr of reasons.keys()) {
      const parsed = parseISO(dateStr);
      if (isValid(parsed)) dates.push(parsed);
    }

    return { conflictDates: dates, conflictReasons: reasons };
  }, [schedules, enrollments, studentId, teacherId, room, startTime, endTime]);

  const sortedSelectedDates = useMemo(() => {
    return [...selectedDates]
      .map((date) => ({
        date,
        dateStr: format(date, "yyyy-MM-dd"),
      }))
      .sort((a, b) => a.dateStr.localeCompare(b.dateStr));
  }, [selectedDates]);

  const selectedConflicts = useMemo(() => {
    return sortedSelectedDates.filter((item) =>
      conflictReasons.has(item.dateStr)
    );
  }, [sortedSelectedDates, conflictReasons]);

  const hasInvalidTimeForSchedule =
    selectedDates.length > 0 && !isValidTimeRange(startTime, endTime);
  const missingTeacherForSchedule = selectedDates.length > 0 && !teacherId;
  const exceedsSessions = selectedDates.length > sessions;
  const hasScheduleValidationError =
    selectedConflicts.length > 0 ||
    hasInvalidTimeForSchedule ||
    missingTeacherForSchedule ||
    exceedsSessions;

  const handleRemoveDate = (dateStrToRemove: string) => {
    setSelectedDates((prev) =>
      prev.filter((d) => format(d, "yyyy-MM-dd") !== dateStrToRemove)
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId || sessions < 1 || submitting) return;

    if (selectedDates.length > 0) {
      if (!teacherId) {
        setSubmitError("กรุณาเลือกครูผู้สอนสำหรับวันเรียนที่กำหนด");
        return;
      }
      if (!isValidTimeRange(startTime, endTime)) {
        setSubmitError("เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น");
        return;
      }
      if (selectedDates.length > sessions) {
        setSubmitError("จำนวนวันที่เลือกเกินจำนวนครั้งของแพ็กเกจ");
        return;
      }
      if (selectedConflicts.length > 0) {
        setSubmitError(
          "มีวันที่เลือกซ้ำซ้อนกับตารางเรียนอื่น กรุณาเปลี่ยนวันหรือเวลา"
        );
        return;
      }
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const scheduled_dates = sortedSelectedDates.map((item) => item.dateStr);
      await onSubmit({
        course_id: courseId,
        total_sessions: sessions,
        ...(scheduled_dates.length > 0
          ? {
              teacher_id: teacherId,
              start_time: startTime,
              end_time: endTime,
              room: room || undefined,
            }
          : {}),
        scheduled_dates,
      });
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "เพิ่มแพ็กเกจไม่สำเร็จ"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="เพิ่ม / ต่อแพ็กเกจเรียน"
      maxWidthClass="max-w-2xl"
    >
      <form
        id="music-school-package-form"
        onSubmit={handleSubmit}
        className="music-school-package-form space-y-4"
      >
        {submitError && (
          <div
            id="music-school-package-form-box"
            className="music-school-package-form__box rounded-lg bg-[#f8285a]/10 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
          >
            {submitError}
          </div>
        )}

        <div
          id="music-school-package-top-grid"
          className="music-school-package-form__top-grid grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <div
            id="music-school-package-course-field"
            className="music-school-package-form__field sm:col-span-2"
          >
            <label
              id="music-school-package-course-label"
              htmlFor="music-school-package-course-select"
              className="music-school-package-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              เลือกคอร์สเรียน
            </label>
            <select
              id="music-school-package-course-select"
              value={courseId}
              onChange={(e) => handleCourseChange(e.target.value)}
              className={`music-school-package-form__select ${INPUT_CLASS}`}
            >
              {activeCourses.map((c) => (
                <option
                  key={c.id}
                  id={`music-school-package-course-option-${c.id}`}
                  value={c.id}
                  className="music-school-package-form__option"
                >
                  {c.title} ({c.instrument}) — {c.price.toLocaleString()} บ.
                </option>
              ))}
            </select>
          </div>

          <div
            id="music-school-package-sessions-field"
            className="music-school-package-form__field"
          >
            <label
              id="music-school-package-sessions-label"
              htmlFor="music-school-package-sessions-input"
              className="music-school-package-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              จำนวนครั้งที่ซื้อ
            </label>
            <input
              id="music-school-package-sessions-input"
              type="number"
              min={1}
              max={100}
              required
              value={sessions}
              onChange={(e) => setSessions(Number(e.target.value))}
              className={`music-school-package-form__input ${INPUT_CLASS}`}
            />
          </div>
        </div>

        <div
          id="music-school-package-schedule-section"
          className="music-school-package-form__schedule-section space-y-3 rounded-xl border border-[#1e2028] bg-[#14151b] p-4"
        >
          <div
            id="music-school-package-schedule-header"
            className="music-school-package-form__schedule-header flex flex-wrap items-center justify-between gap-2"
          >
            <span
              id="music-school-package-schedule-title"
              className="music-school-package-form__schedule-title text-xs lg:text-sm font-normal text-[#f5f5f5]"
            >
              กำหนดวันเรียนล่วงหน้า (ไม่บังคับ — เลือกได้ 0 ถึง {sessions} วัน)
            </span>
            <span
              id="music-school-package-schedule-counter"
              className={`music-school-package-form__schedule-counter rounded-full px-2.5 py-0.5 text-xs lg:text-sm ${
                exceedsSessions
                  ? "bg-[#f8285a]/15 text-[#f8285a]"
                  : "bg-[#1b84ff]/15 text-[#1b84ff]"
              }`}
            >
              เลือกแล้ว {selectedDates.length} / {sessions} ครั้ง
            </span>
          </div>

          <div
            id="music-school-package-schedule-grid"
            className="music-school-package-form__schedule-grid grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <div
              id="music-school-package-teacher-field"
              className="music-school-package-form__field"
            >
              <label
                id="music-school-package-teacher-label"
                htmlFor="music-school-package-teacher-select"
                className="music-school-package-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                ครูผู้สอน
              </label>
              <select
                id="music-school-package-teacher-select"
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className={`music-school-package-form__select ${INPUT_CLASS}`}
              >
                <option
                  id="music-school-package-teacher-option-empty"
                  value=""
                  className="music-school-package-form__option"
                >
                  -- เลือกครูผู้สอน --
                </option>
                {activeTeachers.map((t) => (
                  <option
                    key={t.id}
                    id={`music-school-package-teacher-option-${t.id}`}
                    value={t.id}
                    className="music-school-package-form__option"
                  >
                    {t.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div
              id="music-school-package-room-field"
              className="music-school-package-form__field"
            >
              <label
                id="music-school-package-room-label"
                htmlFor="music-school-package-room-select"
                className="music-school-package-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                ห้องเรียน (ไม่บังคับ)
              </label>
              <select
                id="music-school-package-room-select"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className={`music-school-package-form__select ${INPUT_CLASS}`}
              >
                <option
                  id="music-school-package-room-option-empty"
                  value=""
                  className="music-school-package-form__option"
                >
                  -- ไม่ระบุห้อง --
                </option>
                {activeRooms.map((r) => (
                  <option
                    key={r.id}
                    id={`music-school-package-room-option-${r.id}`}
                    value={r.name}
                    className="music-school-package-form__option"
                  >
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div
              id="music-school-package-start-time-field"
              className="music-school-package-form__field"
            >
              <label
                id="music-school-package-start-time-label"
                htmlFor="music-school-package-start-time-input"
                className="music-school-package-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                เวลาเริ่ม
              </label>
              <input
                id="music-school-package-start-time-input"
                type="time"
                value={startTime}
                onChange={(e) => handleStartTimeChange(e.target.value)}
                className={`music-school-package-form__input ${INPUT_CLASS}`}
              />
            </div>

            <div
              id="music-school-package-end-time-field"
              className="music-school-package-form__field"
            >
              <label
                id="music-school-package-end-time-label"
                htmlFor="music-school-package-end-time-input"
                className="music-school-package-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                เวลาสิ้นสุด
              </label>
              <input
                id="music-school-package-end-time-input"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={`music-school-package-form__input ${INPUT_CLASS}`}
              />
            </div>
          </div>

          <div
            id="music-school-package-dates-field"
            className="music-school-package-form__field space-y-2"
          >
            <div
              id="music-school-package-dates-controls"
              className="music-school-package-form__dates-controls flex flex-wrap items-center justify-between gap-2"
            >
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger asChild>
                  <button
                    id="music-school-package-dates-trigger"
                    type="button"
                    aria-expanded={calendarOpen}
                    className="music-school-package-form__dates-trigger inline-flex items-center gap-2 rounded-lg border border-[#26272f] bg-[#16181f] px-3 py-2 text-xs lg:text-sm font-normal text-[#f5f5f5] transition hover:bg-[#1b1d26] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]"
                  >
                    <i
                      id="music-school-package-dates-icon"
                      className="music-school-package-form__dates-icon ri-calendar-check-line text-xs lg:text-sm text-[#1b84ff]"
                      aria-hidden="true"
                    />
                    เลือกวันเรียนบนปฏิทิน
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  id="music-school-package-dates-popover"
                  className="music-school-package-form__popover w-auto border-0 bg-transparent p-0 shadow-2xl shadow-black/60"
                >
                  <Calendar
                    id="music-school-package-calendar"
                    mode="multiple"
                    max={Math.max(1, sessions)}
                    selected={selectedDates}
                    onSelect={(dates) => setSelectedDates(dates ?? [])}
                    conflictDates={conflictDates}
                  />
                </PopoverContent>
              </Popover>

              {selectedDates.length > 0 && (
                <button
                  id="music-school-package-clear-dates-btn"
                  type="button"
                  onClick={() => setSelectedDates([])}
                  className="music-school-package-form__clear-dates-btn inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs lg:text-sm text-[#9a9cae] transition hover:bg-[#1b1d26] hover:text-[#f8285a]"
                >
                  <i
                    id="music-school-package-clear-dates-icon"
                    className="music-school-package-form__clear-dates-icon ri-delete-bin-line text-xs lg:text-sm"
                    aria-hidden="true"
                  />
                  ล้างวันทั้งหมด
                </button>
              )}
            </div>

            {sortedSelectedDates.length > 0 && (
              <div
                id="music-school-package-chips-list"
                className="music-school-package-form__chips-list flex flex-wrap gap-1.5 pt-1"
              >
                {sortedSelectedDates.map(({ date, dateStr }) => {
                  const reasons = conflictReasons.get(dateStr);
                  const hasConflict = Boolean(reasons && reasons.length > 0);
                  return (
                    <span
                      key={dateStr}
                      id={`music-school-package-chip-${dateStr}`}
                      className={`music-school-package-form__chip inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs lg:text-sm ${
                        hasConflict
                          ? "border-[#f8285a]/50 bg-[#f8285a]/15 text-[#f8285a]"
                          : "border-[#26272f] bg-[#16181f] text-[#f5f5f5]"
                      }`}
                    >
                      <span
                        id={`music-school-package-chip-label-${dateStr}`}
                        className="music-school-package-form__chip-label"
                      >
                        {format(date, "d MMM yy", { locale: th })}
                        {hasConflict && reasons
                          ? ` (${reasons.join(", ")})`
                          : ""}
                      </span>
                      <button
                        id={`music-school-package-chip-remove-${dateStr}`}
                        type="button"
                        onClick={() => handleRemoveDate(dateStr)}
                        aria-label={`ลบวันที่ ${dateStr}`}
                        className="music-school-package-form__chip-remove inline-flex h-4 w-4 items-center justify-center rounded text-current opacity-70 transition hover:opacity-100"
                      >
                        <i
                          id={`music-school-package-chip-remove-icon-${dateStr}`}
                          className="music-school-package-form__chip-remove-icon ri-close-line text-xs lg:text-sm"
                          aria-hidden="true"
                        />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            {hasInvalidTimeForSchedule && (
              <div
                id="music-school-package-time-warning"
                className="music-school-package-form__warning rounded-lg bg-[#f8285a]/10 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
              >
                เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น
              </div>
            )}

            {missingTeacherForSchedule && (
              <div
                id="music-school-package-teacher-warning"
                className="music-school-package-form__warning rounded-lg bg-[#f8285a]/10 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
              >
                กรุณาเลือกครูผู้สอนสำหรับวันเรียนที่กำหนด
              </div>
            )}

            {exceedsSessions && (
              <div
                id="music-school-package-sessions-warning"
                className="music-school-package-form__warning rounded-lg bg-[#f8285a]/10 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
              >
                จำนวนวันที่เลือก ({selectedDates.length}) เกินจำนวนครั้งของแพ็กเกจ (
                {sessions})
              </div>
            )}

            {selectedConflicts.length > 0 && (
              <div
                id="music-school-package-conflict-warning"
                className="music-school-package-form__warning rounded-lg bg-[#f8285a]/10 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
              >
                พบวันเรียนที่เวลาซ้ำซ้อน {selectedConflicts.length} วัน (สีแดง)
                กรุณาเปลี่ยนวัน เวลา ครู หรือห้องเรียนก่อนบันทึก
              </div>
            )}
          </div>
        </div>

        <div
          id="music-school-package-form-actions"
          className="music-school-package-form__actions flex justify-end gap-2 pt-2"
        >
          <button
            id="music-school-package-cancel-btn"
            type="button"
            onClick={onClose}
            className="music-school-package-form__cancel-btn rounded-lg bg-[#f8285a] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#e11d48]"
          >
            ยกเลิก
          </button>
          <button
            id="music-school-package-submit-btn"
            type="submit"
            disabled={submitting || hasScheduleValidationError}
            className="music-school-package-form__submit-btn inline-flex items-center gap-1.5 rounded-lg bg-[#1b84ff] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#156fd6] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <i
              id="music-school-package-form-submit-icon"
              className="music-school-package-form__submit-icon ri-add-line"
              aria-hidden="true"
            />
            {submitting ? "กำลังบันทึก..." : "เพิ่มแพ็กเกจ"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
