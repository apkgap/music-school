"use client";

import { format, isValid, parseISO } from "date-fns";
import { th } from "date-fns/locale";
import Link from "next/link";
import { useState } from "react";
import Modal from "@/components/Modal";
import StatusBadge from "@/components/StatusBadge";
import CheckInConfirmModal, {
  type CheckInConfirmTarget,
} from "@/components/schedules/CheckInConfirmModal";
import type {
  AttendanceLog,
  AttendanceStatus,
  Course,
  Schedule,
  ScheduleEnrollment,
  StudentPackage,
  User,
} from "@/types/models";

interface DaySchedulesModalProps {
  open: boolean;
  dateStr: string;
  schedules: Schedule[];
  enrollments: ScheduleEnrollment[];
  students: User[];
  teachers: User[];
  courses: Course[];
  packages: StudentPackage[];
  attendanceLogs: AttendanceLog[];
  onClose: () => void;
  onBookForDate: (dateStr: string) => void;
  onOpenClassDetail: (schedule: Schedule) => void;
  onQuickCheckIn: (
    scheduleId: string,
    items: { student_id: string; status: AttendanceStatus }[]
  ) => void;
}

const STATUS_ICON_COLOR: Record<Schedule["status"], string> = {
  scheduled: "text-[#1b84ff]",
  completed: "text-[#1b84ff]",
  cancelled: "text-[#6b6e7f]",
  no_show: "text-[#f8285a]",
};

export default function DaySchedulesModal({
  open,
  dateStr,
  schedules,
  enrollments,
  students,
  teachers,
  courses,
  packages,
  attendanceLogs,
  onClose,
  onBookForDate,
  onOpenClassDetail,
  onQuickCheckIn,
}: DaySchedulesModalProps) {
  const [confirmCheckIn, setConfirmCheckIn] =
    useState<CheckInConfirmTarget | null>(null);
  if (!open || !dateStr) return null;

  const parsed = parseISO(dateStr);
  const formattedDate = isValid(parsed)
    ? format(parsed, "EEEEที่ d MMMM yyyy", { locale: th })
    : dateStr;

  const daySchedules = schedules
    .filter((s) => s.scheduled_date === dateStr)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));

  const studentRows = daySchedules.flatMap((sch) => {
    const course = courses.find((c) => c.id === sch.course_id);
    const teacher = teachers.find((t) => t.id === sch.teacher_id);
    const schEnrollments = enrollments.filter(
      (e) => e.schedule_id === sch.id && e.status === "enrolled"
    );

    return schEnrollments.map((enr) => {
      const student = students.find((s) => s.id === enr.student_id);
      const pkg = packages.find((p) => p.id === enr.student_package_id);
      const att = attendanceLogs.find(
        (a) => a.schedule_id === sch.id && a.student_id === enr.student_id
      );
      return { enr, sch, course, teacher, student, pkg, att };
    });
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`รายชื่อนักเรียนเข้าเรียน • ${formattedDate}`}
      maxWidthClass="max-w-2xl"
    >
      <div
        id="music-school-day-modal"
        className="music-school-day-modal space-y-4"
      >
        {/* Summary & Quick Book Header */}
        <div
          id="music-school-day-modal-header"
          className="music-school-day-modal__header flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#16181f] px-4 py-3 text-xs lg:text-sm"
        >
          <span id="music-school-day-modal-text" className="music-school-day-modal__text text-[#9a9cae]">
            มีทั้งหมด{" "}
            <strong id="music-school-day-modal-strong" className="music-school-day-modal__strong text-[#f5f5f5]">{daySchedules.length}</strong>{" "}
            คาบ • นักเรียน{" "}
            <strong id="music-school-day-modal-strong-2" className="music-school-day-modal__strong-2 text-[#1b84ff]">{studentRows.length}</strong> คน
          </span>
          <button
            id="music-school-day-modal-book-btn"
            type="button"
            onClick={() => {
              onClose();
              onBookForDate(dateStr);
            }}
            className="music-school-day-modal__btn inline-flex items-center gap-1 rounded-lg bg-[#1b84ff] px-3 py-1.5 text-xs lg:text-sm font-normal text-white transition hover:bg-[#156fd6]"
          >
            <i id="music-school-day-modal-icon" className="music-school-day-modal__icon ri-add-line text-xs lg:text-sm" />
            จองคาบวันนี้
          </button>
        </div>

        {/* Stacked Student List */}
        {studentRows.length === 0 ? (
          <div
            id="music-school-day-modal-empty"
            className="music-school-day-modal__empty rounded-lg bg-[#16181f] p-8 text-center"
          >
            <i id="music-school-day-modal-icon-2" className="music-school-day-modal__icon-2 ri-calendar-2-line text-2xl text-[#6b6e7f]" />
            <p id="music-school-day-modal-desc" className="music-school-day-modal__desc mt-2 text-xs lg:text-sm text-[#9a9cae]">
              ยังไม่มีนักเรียนลงเรียนในวันนี้
            </p>
          </div>
        ) : (
          <div
            id="music-school-day-modal-list"
            className="music-school-day-modal__list max-h-[55vh] space-y-2 overflow-y-auto pr-1"
          >
            {studentRows.map(
              ({ enr, sch, course, teacher, student, pkg, att }, _idx) => (
                <div
                  key={enr.id}
                  id={`music-school-day-modal-row-${enr.id}`}
                  className="music-school-day-modal__row flex flex-col justify-between gap-3 rounded-lg bg-[#16181f] p-3.5 transition hover:bg-[#1b1d26] sm:flex-row sm:items-center"
                >
                  <div id={`music-school-day-modal-box-${_idx}`} className="music-school-day-modal__box min-w-0 flex-1 space-y-1">
                    <div id={`music-school-day-modal-box-2-${_idx}`} className="music-school-day-modal__box-2 flex flex-wrap items-center gap-2">
                      <span id={`music-school-day-modal-text-2-${_idx}`} className="music-school-day-modal__text-2 inline-flex items-center gap-1.5 font-mono text-xs lg:text-sm font-normal text-[#9a9cae]">
                        <i
                          id={`music-school-day-modal-icon-3-${_idx}`} className={`music-school-day-modal__icon-3 ri-time-line text-xs lg:text-sm leading-none ${STATUS_ICON_COLOR[sch.status]}`}
                          aria-hidden="true"
                        />
                        {sch.start_time}–{sch.end_time}
                      </span>

                      <Link
                        id={`music-school-day-modal-student-link-${enr.id}`}
                        href={`/students/${enr.student_id}`}
                        onClick={onClose}
                        className="music-school-day-modal__link inline-flex items-center gap-1 text-xs lg:text-sm font-normal text-[#f5f5f5] transition hover:text-[#1b84ff]"
                      >
                        <span id={`music-school-day-modal-text-3-${_idx}`} className="music-school-day-modal__text-3">{student?.full_name || "ไม่ระบุนักเรียน"}</span>
                        <i
                          id={`music-school-day-modal-icon-4-${_idx}`} className="music-school-day-modal__icon-4 ri-arrow-right-up-line text-xs lg:text-sm text-[#1b84ff]"
                          aria-hidden="true"
                        />
                      </Link>

                      {sch.class_type === "group" && (
                        <span id={`music-school-day-modal-text-4-${_idx}`} className="music-school-day-modal__text-4 rounded bg-[#a855f7]/15 px-1.5 py-0.5 text-xs lg:text-sm font-normal text-[#c084fc]">
                          กลุ่ม
                        </span>
                      )}
                    </div>

                    <p id={`music-school-day-modal-desc-2-${_idx}`} className="music-school-day-modal__desc-2 truncate text-xs lg:text-sm text-[#9a9cae]">
                      {sch.class_type === "group"
                        ? sch.title || course?.title
                        : course?.title}{" "}
                      • {teacher?.full_name} • {sch.room || "-"}
                    </p>
                  </div>

                  <div id={`music-school-day-modal-box-3-${_idx}`} className="music-school-day-modal__box-3 flex flex-wrap items-center gap-2">
                    <span id={`music-school-day-modal-text-5-${_idx}`} className="music-school-day-modal__text-5 text-xs lg:text-sm font-normal text-[#1b84ff]">
                      เหลือ {pkg?.remaining_sessions ?? 0} ครั้ง
                    </span>

                    <StatusBadge
                      id={`music-school-day-modal-status-${enr.id}`}
                      value={att?.status ?? sch.status}
                    />

                    {sch.status !== "cancelled" && !att && (
                      <button
                        id={`music-school-day-modal-checkin-${enr.id}`}
                        type="button"
                        onClick={() =>
                          setConfirmCheckIn({
                            scheduleId: sch.id,
                            studentId: enr.student_id,
                            studentName:
                              student?.full_name || "ไม่ระบุนักเรียน",
                            courseTitle: course?.title || "คอร์สเรียน",
                            timeLabel: `${sch.start_time}–${sch.end_time}`,
                          })
                        }
                        className="music-school-day-modal__btn-2 rounded-md bg-[#16a34a] px-2.5 py-1 text-xs lg:text-sm font-normal text-white transition hover:bg-[#15803d]"
                      >
                        Check in
                      </button>
                    )}

                    <button
                      id={`music-school-day-modal-manage-${enr.id}`}
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenClassDetail(sch);
                      }}
                      className="music-school-day-modal__btn-3 rounded-md bg-[#1b84ff] px-2.5 py-1 text-xs lg:text-sm font-normal text-white transition hover:bg-[#156fd8]"
                    >
                      Manage
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </div>
      <CheckInConfirmModal
        target={confirmCheckIn}
        onClose={() => setConfirmCheckIn(null)}
        onConfirm={(t) =>
          onQuickCheckIn(t.scheduleId, [
            { student_id: t.studentId, status: "present" },
          ])
        }
      />
    </Modal>
  );
}
