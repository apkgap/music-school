"use client";

import { useEffect, useMemo, useState } from "react";
import Modal from "@/components/Modal";
import StatusBadge from "@/components/StatusBadge";
import type {
  AttendanceLog,
  AttendanceStatus,
  Course,
  Schedule,
  ScheduleEnrollment,
  StudentPackage,
  User,
} from "@/types/models";

interface BulkCheckInItem {
  student_id: string;
  status: AttendanceStatus;
  remarks?: string;
}

interface ScheduleDetailModalProps {
  open: boolean;
  schedule: Schedule | null;
  enrollments: ScheduleEnrollment[];
  students: User[];
  packages: StudentPackage[];
  attendanceLogs: AttendanceLog[];
  teacher?: User;
  course?: Course;
  onClose: () => void;
  onBulkCheckIn: (scheduleId: string, items: BulkCheckInItem[]) => void | Promise<void>;
  onEdit: (schedule: Schedule) => void;
  onCancel: (scheduleId: string) => void | Promise<void>;
}

interface DraftAttendanceEntry {
  status: AttendanceStatus;
  remarks: string;
}

const STATUS_OPTIONS: {
  value: AttendanceStatus;
  label: string;
  activeClass: string;
}[] = [
  {
    value: "present",
    label: "มาเรียน",
    activeClass: "bg-[#17c653] text-[#0d0e12]",
  },
  {
    value: "late",
    label: "สาย",
    activeClass: "bg-[#f6c000] text-[#0d0e12]",
  },
  {
    value: "absent",
    label: "ขาด",
    activeClass: "bg-[#f8285a] text-white",
  },
  {
    value: "excused",
    label: "ลา",
    activeClass: "bg-[#9a9cae] text-[#0d0e12]",
  },
];

export default function ScheduleDetailModal({
  open,
  schedule,
  enrollments,
  students,
  packages,
  attendanceLogs,
  teacher,
  course,
  onClose,
  onBulkCheckIn,
  onEdit,
  onCancel,
}: ScheduleDetailModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [draftMap, setDraftMap] = useState<
    Record<string, DraftAttendanceEntry>
  >({});

  const scheduleEnrollments = useMemo(() => {
    if (!schedule) return [];
    return enrollments.filter(
      (e) => e.schedule_id === schedule.id && e.status === "enrolled"
    );
  }, [enrollments, schedule]);

  const existingLogsMap = useMemo(() => {
    const map = new Map<string, AttendanceLog>();
    if (!schedule) return map;
    attendanceLogs
      .filter((a) => a.schedule_id === schedule.id)
      .forEach((a) => map.set(a.student_id, a));
    return map;
  }, [attendanceLogs, schedule]);

  useEffect(() => {
    if (!open || !schedule) return;
    setSearchQuery("");
    const nextDraft: Record<string, DraftAttendanceEntry> = {};
    scheduleEnrollments.forEach((enr) => {
      const existing = existingLogsMap.get(enr.student_id);
      nextDraft[enr.student_id] = {
        status: existing?.status ?? "present",
        remarks: existing?.remarks ?? "",
      };
    });
    setDraftMap(nextDraft);
  }, [open, schedule, scheduleEnrollments, existingLogsMap]);

  const enrolledRows = useMemo(() => {
    return scheduleEnrollments.map((enr) => {
      const student = students.find((s) => s.id === enr.student_id);
      const pkg = packages.find((p) => p.id === enr.student_package_id);
      const existingLog = existingLogsMap.get(enr.student_id);
      const draft = draftMap[enr.student_id] ?? {
        status: existingLog?.status ?? "present",
        remarks: existingLog?.remarks ?? "",
      };
      return {
        enrollment: enr,
        student,
        pkg,
        existingLog,
        draft,
      };
    });
  }, [scheduleEnrollments, students, packages, existingLogsMap, draftMap]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return enrolledRows;
    return enrolledRows.filter(({ student, enrollment }) =>
      (student?.full_name || enrollment.student_id).toLowerCase().includes(q)
    );
  }, [enrolledRows, searchQuery]);

  const counters = useMemo(() => {
    const counts: Record<AttendanceStatus, number> = {
      present: 0,
      late: 0,
      absent: 0,
      excused: 0,
    };
    enrolledRows.forEach(({ draft }) => {
      counts[draft.status] += 1;
    });
    return counts;
  }, [enrolledRows]);

  if (!schedule) return null;

  const isScheduled = schedule.status === "scheduled";
  const isCancelled = schedule.status === "cancelled";
  const isGroup = schedule.class_type === "group";
  const firstStudent = enrolledRows[0]?.student;

  const headerTitle = isGroup
    ? schedule.title || course?.title || "คลาสกลุ่ม"
    : firstStudent?.full_name || "ไม่ระบุนักเรียน";

  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setDraftMap((prev) => ({
      ...prev,
      [studentId]: {
        status,
        remarks: prev[studentId]?.remarks ?? "",
      },
    }));
  };

  const handleRemarksChange = (studentId: string, remarks: string) => {
    setDraftMap((prev) => ({
      ...prev,
      [studentId]: {
        status: prev[studentId]?.status ?? "present",
        remarks,
      },
    }));
  };

  const handleMarkAllPresent = () => {
    setDraftMap((prev) => {
      const next: Record<string, DraftAttendanceEntry> = { ...prev };
      scheduleEnrollments.forEach((enr) => {
        next[enr.student_id] = {
          status: "present",
          remarks: prev[enr.student_id]?.remarks ?? "",
        };
      });
      return next;
    });
  };

  const handleSaveBulkCheckIn = async () => {
    if (submitting) return;
    const items: BulkCheckInItem[] = scheduleEnrollments.map((enr) => {
      const entry = draftMap[enr.student_id];
      return {
        student_id: enr.student_id,
        status: entry?.status ?? "present",
        remarks: entry?.remarks?.trim() || undefined,
      };
    });
    setSubmitting(true);
    setActionError(null);
    try {
      await onBulkCheckIn(schedule.id, items);
      onClose();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "เช็กชื่อไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelClass = async () => {
    if (submitting) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await onCancel(schedule.id);
      onClose();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "ยกเลิกคาบไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="รายละเอียดคาบเรียน & เช็กชื่อ"
      maxWidthClass="max-w-2xl"
    >
      <div
        id="music-school-schedule-detail"
        className="music-school-schedule-detail space-y-4"
      >
        {actionError && (
          <div id="music-school-schedule-detail-box" className="music-school-schedule-detail__box rounded-lg bg-[#f8285a]/10 px-3 py-2 text-xs lg:text-sm text-[#f8285a]">
            {actionError}
          </div>
        )}
        {/* Class Header */}
        <div
          id="music-school-schedule-detail-header"
          className="music-school-schedule-detail__header rounded-lg bg-[#16181f] p-4"
        >
          <div id="music-school-schedule-detail-header-top" className="music-school-schedule-detail__header-top flex flex-wrap items-start justify-between gap-2">
            <div id="music-school-schedule-detail-box-2" className="music-school-schedule-detail__box-2 min-w-0 flex-1">
              <div id="music-school-schedule-detail-type-row" className="music-school-schedule-detail__type-row flex flex-wrap items-center gap-2">
                <span
                  id="music-school-schedule-detail-class-type"
                  className={`music-school-schedule-detail__class-type inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs lg:text-sm font-normal ${
                    isGroup
                      ? "bg-[#1b84ff]/10 text-[#f6c000]"
                      : "bg-[#1b84ff]/10 text-[#1b84ff]"
                  }`}
                >
                  <i
                    id="music-school-schedule-detail-icon" className={`music-school-schedule-detail__icon ${isGroup ? "ri-group-line" : "ri-user-line"}`}
                    aria-hidden="true"
                  />
                  {isGroup
                    ? `คลาสกลุ่ม • ${scheduleEnrollments.length}/${schedule.max_students} คน`
                    : "เรียนเดี่ยว (1:1)"}
                </span>
                <span id="music-school-schedule-detail-course" className="music-school-schedule-detail__course text-xs lg:text-sm font-normal text-[#9a9cae]">
                  {course?.instrument || "ดนตรี"} • {course?.title || "-"}
                </span>
              </div>

              <h4
                id="music-school-schedule-detail-title"
                className="music-school-schedule-detail__title mt-1.5 text-base font-normal text-[#f5f5f5]"
              >
                {headerTitle}
              </h4>
            </div>

            <StatusBadge
              id="music-school-schedule-detail-status"
              value={schedule.status}
            />
          </div>

          <dl
            id="music-school-schedule-detail-meta"
            className="music-school-schedule-detail__meta mt-3 grid gap-2.5 border-t border-[#26272f] pt-3 text-xs lg:text-sm sm:grid-cols-4"
          >
            <div id="music-school-schedule-detail-box-3" className="music-school-schedule-detail__box-3">
              <dt id="music-school-schedule-detail-dt" className="music-school-schedule-detail__dt text-[#6b6e7f]">วันที่เรียน</dt>
              <dd id="music-school-schedule-detail-dd" className="music-school-schedule-detail__dd mt-0.5 font-mono font-normal text-[#f5f5f5]">
                {schedule.scheduled_date}
              </dd>
            </div>
            <div id="music-school-schedule-detail-box-4" className="music-school-schedule-detail__box-4">
              <dt id="music-school-schedule-detail-dt-2" className="music-school-schedule-detail__dt-2 text-[#6b6e7f]">เวลา</dt>
              <dd id="music-school-schedule-detail-dd-2" className="music-school-schedule-detail__dd-2 mt-0.5 font-mono font-normal text-[#f5f5f5]">
                {schedule.start_time} – {schedule.end_time}
              </dd>
            </div>
            <div id="music-school-schedule-detail-box-5" className="music-school-schedule-detail__box-5">
              <dt id="music-school-schedule-detail-dt-3" className="music-school-schedule-detail__dt-3 text-[#6b6e7f]">ครูผู้สอน</dt>
              <dd id="music-school-schedule-detail-dd-3" className="music-school-schedule-detail__dd-3 mt-0.5 truncate font-normal text-[#f5f5f5]">
                {teacher?.full_name || "-"}
              </dd>
            </div>
            <div id="music-school-schedule-detail-box-6" className="music-school-schedule-detail__box-6">
              <dt id="music-school-schedule-detail-dt-4" className="music-school-schedule-detail__dt-4 text-[#6b6e7f]">ห้องเรียน</dt>
              <dd id="music-school-schedule-detail-dd-4" className="music-school-schedule-detail__dd-4 mt-0.5 truncate font-normal text-[#f5f5f5]">
                {schedule.room || "-"}
              </dd>
            </div>
            {schedule.notes && (
              <div id="music-school-schedule-detail-box-7" className="music-school-schedule-detail__box-7 sm:col-span-4">
                <dt id="music-school-schedule-detail-dt-5" className="music-school-schedule-detail__dt-5 text-[#6b6e7f]">หมายเหตุคาบเรียน</dt>
                <dd id="music-school-schedule-detail-dd-5" className="music-school-schedule-detail__dd-5 mt-0.5 text-[#9a9cae]">{schedule.notes}</dd>
              </div>
            )}
          </dl>
        </div>

        {/* Bulk Check-in Section */}
        {!isCancelled && (
          <div
            id="music-school-schedule-detail-checkin-section"
            className="music-school-schedule-detail__checkin-section space-y-3"
          >
            {/* Summary Counters + Quick Action */}
            <div
              id="music-school-schedule-detail-summary-bar"
              className="music-school-schedule-detail__summary-bar flex flex-wrap items-center justify-between gap-2"
            >
              <div
                id="music-school-schedule-detail-counters"
                className="music-school-schedule-detail__counters flex flex-wrap items-center gap-1.5 text-xs lg:text-sm font-normal"
              >
                <span
                  id="music-school-schedule-detail-count-present"
                  className="music-school-schedule-detail__counter rounded-md bg-[#1b84ff]/10 px-2.5 py-1 text-[#1b84ff]"
                >
                  มาเรียน {counters.present}
                </span>
                <span
                  id="music-school-schedule-detail-count-late"
                  className="music-school-schedule-detail__counter rounded-md bg-[#a855f7]/15 px-2.5 py-1 text-[#c084fc]"
                >
                  สาย {counters.late}
                </span>
                <span
                  id="music-school-schedule-detail-count-absent"
                  className="music-school-schedule-detail__counter rounded-md bg-[#f8285a]/12 px-2.5 py-1 text-[#f8285a]"
                >
                  ขาด {counters.absent}
                </span>
                <span
                  id="music-school-schedule-detail-count-excused"
                  className="music-school-schedule-detail__counter rounded-md bg-[#9a9cae]/12 px-2.5 py-1 text-[#9a9cae]"
                >
                  ลา {counters.excused}
                </span>
              </div>

              {scheduleEnrollments.length > 0 && (
                <button
                  id="music-school-schedule-detail-mark-all-present-btn"
                  type="button"
                  onClick={handleMarkAllPresent}
                  className="music-school-schedule-detail__quick-btn inline-flex items-center gap-1.5 rounded-lg bg-[#1b84ff]/10 px-3 py-1.5 text-xs lg:text-sm font-normal text-[#1b84ff] transition hover:bg-[#1b84ff] hover:text-white"
                >
                  <i id="music-school-schedule-detail-icon-2" className="music-school-schedule-detail__icon-2 ri-check-double-line text-xs lg:text-sm" aria-hidden="true" />
                  เช็กมาเรียนทั้งหมด
                </button>
              )}
            </div>

            {/* Search Input */}
            {scheduleEnrollments.length > 0 && (
              <div
                id="music-school-schedule-detail-search-wrap"
                className="music-school-schedule-detail__search-wrap relative"
              >
                <i
                  id="music-school-schedule-detail-icon-3" className="music-school-schedule-detail__icon-3 ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs lg:text-sm text-[#6b6e7f]"
                  aria-hidden="true"
                />
                <input
                  id="music-school-schedule-detail-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหารายชื่อนักเรียนที่ลงทะเบียน..."
                  className="music-school-schedule-detail__search-input w-full rounded-lg bg-[#16181f] py-2 pl-8 pr-3 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]"
                />
              </div>
            )}

            {/* Enrolled Student Rows */}
            <div
              id="music-school-schedule-detail-students-list"
              className="music-school-schedule-detail__students-list max-h-72 space-y-2 overflow-y-auto pr-1"
            >
              {scheduleEnrollments.length === 0 ? (
                <p
                  id="music-school-schedule-detail-students-empty"
                  className="music-school-schedule-detail__empty rounded-lg bg-[#16181f] p-4 text-center text-xs lg:text-sm text-[#6b6e7f]"
                >
                  ยังไม่มีนักเรียนลงทะเบียนในคาบเรียนนี้
                </p>
              ) : filteredRows.length === 0 ? (
                <p
                  id="music-school-schedule-detail-search-empty"
                  className="music-school-schedule-detail__empty rounded-lg bg-[#16181f] p-4 text-center text-xs lg:text-sm text-[#6b6e7f]"
                >
                  ไม่พบรายชื่อนักเรียนที่ตรงกับคำค้นหา
                </p>
              ) : (
                filteredRows.map(({ enrollment, student, pkg, existingLog, draft }, _idx) => (
                  <div
                    key={enrollment.id}
                    id={`music-school-schedule-detail-row-${enrollment.student_id}`}
                    className="music-school-schedule-detail__student-row rounded-lg bg-[#16181f] p-3"
                  >
                    <div id={`music-school-schedule-detail-box-8-${_idx}`} className="music-school-schedule-detail__box-8 flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
                      <div id={`music-school-schedule-detail-box-9-${_idx}`} className="music-school-schedule-detail__box-9 min-w-0">
                        <div id={`music-school-schedule-detail-box-10-${_idx}`} className="music-school-schedule-detail__box-10 flex flex-wrap items-center gap-2">
                          <p id={`music-school-schedule-detail-desc-${_idx}`} className="music-school-schedule-detail__desc truncate text-xs lg:text-sm font-normal text-[#f5f5f5]">
                            {student?.full_name || enrollment.student_id}
                          </p>
                          {existingLog?.session_deducted && (
                            <span id={`music-school-schedule-detail-text-${_idx}`} className="music-school-schedule-detail__text rounded bg-[#1b84ff]/10 px-1.5 py-0.5 text-xs lg:text-sm font-normal text-[#1b84ff]">
                              ตัดครั้งแล้ว
                            </span>
                          )}
                        </div>
                        <p id={`music-school-schedule-detail-desc-2-${_idx}`} className="music-school-schedule-detail__desc-2 mt-0.5 text-xs lg:text-sm text-[#9a9cae]">
                          แพ็กเกจคงเหลือ:{" "}
                          <span id={`music-school-schedule-detail-text-2-${_idx}`} className="music-school-schedule-detail__text-2 font-normal text-[#1b84ff]">
                            {pkg?.remaining_sessions ?? 0} /{" "}
                            {pkg?.total_sessions ?? 0} ครั้ง
                          </span>
                        </p>
                      </div>

                      <div
                        id={`music-school-schedule-detail-pills-${enrollment.student_id}`}
                        className="music-school-schedule-detail__status-pills flex flex-wrap items-center gap-1"
                      >
                        {STATUS_OPTIONS.map((opt) => {
                          const active = draft.status === opt.value;
                          return (
                            <button
                              key={opt.value}
                              id={`music-school-schedule-detail-status-${enrollment.student_id}-${opt.value}`}
                              type="button"
                              onClick={() =>
                                handleStatusChange(
                                  enrollment.student_id,
                                  opt.value
                                )
                              }
                              className={`music-school-schedule-detail__status-pill rounded-md px-2.5 py-1 text-xs lg:text-sm font-normal transition ${
                                active
                                  ? opt.activeClass
                                  : "bg-[#111217] text-[#9a9cae] hover:text-[#f5f5f5]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <input
                      id={`music-school-schedule-detail-remarks-${enrollment.student_id}`}
                      type="text"
                      value={draft.remarks}
                      onChange={(e) =>
                        handleRemarksChange(
                          enrollment.student_id,
                          e.target.value
                        )
                      }
                      placeholder="หมายเหตุการเช็กชื่อ (ถ้ามี)..."
                      className="music-school-schedule-detail__remarks-input mt-2 w-full rounded-md bg-[#111217] px-2.5 py-1.5 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]"
                    />
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div
          id="music-school-schedule-detail-actions"
          className="music-school-schedule-detail__actions flex flex-wrap items-center justify-between gap-2 border-t border-[#26272f] pt-3"
        >
          <div id="music-school-schedule-detail-box-11" className="music-school-schedule-detail__box-11 flex flex-wrap items-center gap-2">
            {isScheduled && (
              <>
                <button
                  id="music-school-schedule-detail-edit-btn"
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(schedule);
                  }}
                  className="music-school-schedule-detail__edit-btn inline-flex items-center gap-1.5 rounded-lg bg-[#16181f] px-3 py-2 text-xs lg:text-sm font-normal text-[#f5f5f5] transition hover:bg-[#1b1d26]"
                >
                  <i id="music-school-schedule-detail-icon-4" className="music-school-schedule-detail__icon-4 ri-edit-line text-xs lg:text-sm text-[#1b84ff]" aria-hidden="true" />
                  แก้ไขเวลา/ห้อง
                </button>
                <button
                  id="music-school-schedule-detail-cancel-btn"
                  type="button"
                  disabled={submitting}
                  onClick={handleCancelClass}
                  className="music-school-schedule-detail__cancel-btn inline-flex items-center gap-1.5 rounded-lg bg-[#f8285a] px-3 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#e11d48] disabled:opacity-50"
                >
                  <i id="music-school-schedule-detail-icon-5" className="music-school-schedule-detail__icon-5 ri-close-circle-line text-xs lg:text-sm" aria-hidden="true" />
                  ยกเลิกคาบ
                </button>
              </>
            )}
          </div>

          <div id="music-school-schedule-detail-box-12" className="music-school-schedule-detail__box-12 ml-auto flex items-center gap-2">
            <button
              id="music-school-schedule-detail-close-btn"
              type="button"
              onClick={onClose}
              className="music-school-schedule-detail__close-btn rounded-lg bg-[#16181f] px-4 py-2 text-xs lg:text-sm font-normal text-[#9a9cae] transition hover:bg-[#1b1d26] hover:text-[#f5f5f5]"
            >
              ปิด
            </button>
            {!isCancelled && scheduleEnrollments.length > 0 && (
              <button
                id="music-school-schedule-detail-bulk-submit-btn"
                type="button"
                onClick={handleSaveBulkCheckIn}
                className="music-school-schedule-detail__submit-btn inline-flex items-center gap-1.5 rounded-lg bg-[#17c653] px-4 py-2 text-xs lg:text-sm font-normal text-[#0d0e12] transition hover:bg-[#14b34b]"
              >
                <i id="music-school-schedule-detail-icon-6" className="music-school-schedule-detail__icon-6 ri-checkbox-circle-line text-xs lg:text-sm" aria-hidden="true" />
                บันทึกเช็กชื่อทั้งหมด
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
