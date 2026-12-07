"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import DatePicker from "@/components/ui/DatePicker";
import SearchableSelect from "@/components/ui/SearchableSelect";
import { fetchRooms } from "@/lib/api";
import {
  findScheduleConflict,
  generateRecurringDates,
  isValidTimeRange,
} from "@/lib/schedule-utils";
import type {
  ClassType,
  Course,
  Room,
  Schedule,
  ScheduleEnrollment,
  StudentPackage,
  User,
} from "@/types/models";

export interface ScheduleFormSubmitData {
  id?: string;
  class_type: ClassType;
  max_students: number;
  title?: string;
  course_id: string;
  teacher_id: string;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  room: string;
  notes: string;
  repeat_weeks: number;
  selected_packages: {
    student_package_id: string;
    student_id: string;
  }[];
}

interface ScheduleFormModalProps {
  open: boolean;
  initialDate?: string;
  editingSchedule?: Schedule | null;
  existingSchedules: Schedule[];
  existingEnrollments?: ScheduleEnrollment[];
  teachers: User[];
  students: User[];
  packages: StudentPackage[];
  courses: Course[];
  onClose: () => void;
  onSubmit: (data: ScheduleFormSubmitData) => void | Promise<void>;
}

const INPUT_CLASS =
  "mt-1.5 w-full rounded-lg bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]";

export default function ScheduleFormModal({
  open,
  initialDate,
  editingSchedule,
  existingSchedules,
  existingEnrollments = [],
  teachers,
  students,
  packages,
  courses,
  onClose,
  onSubmit,
}: ScheduleFormModalProps) {
  const activePackages = useMemo(
    () =>
      packages.filter((p) => p.status === "active" && p.remaining_sessions > 0),
    [packages]
  );

  const selectablePackages = useMemo(() => {
    if (!editingSchedule) return activePackages;
    const enrolledPkgIds = new Set(
      existingEnrollments
        .filter(
          (e) => e.schedule_id === editingSchedule.id && e.status === "enrolled"
        )
        .map((e) => e.student_package_id)
    );
    return packages.filter(
      (p) =>
        (p.status === "active" && p.remaining_sessions > 0) ||
        enrolledPkgIds.has(p.id)
    );
  }, [editingSchedule, existingEnrollments, packages, activePackages]);

  const [classType, setClassType] = useState<ClassType>("private");
  const [maxStudents, setMaxStudents] = useState(10);
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [packageId, setPackageId] = useState(activePackages[0]?.id ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [selectedPackageIds, setSelectedPackageIds] = useState<string[]>([]);
  const [groupSearch, setGroupSearch] = useState("");
  const [teacherId, setTeacherId] = useState(teachers[0]?.id ?? "");
  const [date, setDate] = useState(initialDate || "2026-12-06");
  const [startTime, setStartTime] = useState("14:00");
  const [endTime, setEndTime] = useState("15:00");
  const [room, setRoom] = useState("Piano Room A");
  const [roomsList, setRoomsList] = useState<Room[]>([]);
  const [notes, setNotes] = useState("");
  const [repeatWeeks, setRepeatWeeks] = useState(1);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetchRooms()
      .then((items) => {
        if (active) setRoomsList(items.filter((r) => r.is_active));
      })
      .catch(() => {
        // Keep fallback options if rooms endpoint fails
      });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    setFormError(null);
    setGroupSearch("");
    if (!open) return;

    if (editingSchedule) {
      const enrolledPkgIds = existingEnrollments
        .filter(
          (e) => e.schedule_id === editingSchedule.id && e.status === "enrolled"
        )
        .map((e) => e.student_package_id);

      setClassType(editingSchedule.class_type);
      setMaxStudents(
        editingSchedule.class_type === "group"
          ? Math.max(2, Math.min(40, editingSchedule.max_students || 10))
          : 10
      );
      setTitle(editingSchedule.title ?? "");
      setCourseId(editingSchedule.course_id);
      setPackageId(enrolledPkgIds[0] ?? activePackages[0]?.id ?? "");
      setSelectedPackageIds(enrolledPkgIds);
      setTeacherId(editingSchedule.teacher_id);
      setDate(editingSchedule.scheduled_date);
      setStartTime(editingSchedule.start_time);
      setEndTime(editingSchedule.end_time);
      setRoom(editingSchedule.room ?? "");
      setNotes(editingSchedule.notes ?? "");
      setRepeatWeeks(1);
    } else {
      const firstPkg = activePackages[0];
      setClassType("private");
      setMaxStudents(10);
      setTitle("");
      setCourseId(firstPkg?.course_id ?? courses[0]?.id ?? "");
      setPackageId(firstPkg?.id ?? "");
      setSelectedPackageIds(firstPkg ? [firstPkg.id] : []);
      setTeacherId(teachers[0]?.id ?? "");
      setDate(initialDate || "2026-12-06");
      setStartTime("14:00");
      setEndTime("15:00");
      setRoom("Piano Room A");
      setNotes("");
      setRepeatWeeks(1);
    }
  }, [
    open,
    initialDate,
    editingSchedule,
    existingEnrollments,
    activePackages,
    courses,
    teachers,
  ]);

  const selectedPrivatePkg = packages.find((p) => p.id === packageId);
  const selectedGroupPkgs = useMemo(
    () =>
      selectedPackageIds
        .map((id) => packages.find((p) => p.id === id))
        .filter((p): p is StudentPackage => Boolean(p)),
    [selectedPackageIds, packages]
  );

  const selectedStudentIds = useMemo(
    () => new Set(selectedGroupPkgs.map((p) => p.student_id)),
    [selectedGroupPkgs]
  );

  const filteredGroupPackages = useMemo(() => {
    const q = groupSearch.trim().toLowerCase();
    if (!q) return selectablePackages;
    return selectablePackages.filter((p) => {
      const student = students.find((s) => s.id === p.student_id);
      const course = courses.find((c) => c.id === p.course_id);
      return (
        (student?.full_name || "").toLowerCase().includes(q) ||
        (course?.title || "").toLowerCase().includes(q) ||
        (course?.instrument || "").toLowerCase().includes(q)
      );
    });
  }, [groupSearch, selectablePackages, students, courses]);

  const maxWeeks = useMemo(() => {
    if (editingSchedule) return 1;
    if (classType === "private") {
      return Math.min(10, Math.max(1, selectedPrivatePkg?.remaining_sessions ?? 1));
    }
    if (selectedGroupPkgs.length === 0) return 10;
    const minRemaining = Math.min(
      ...selectedGroupPkgs.map((p) => p.remaining_sessions)
    );
    return Math.min(10, Math.max(1, minRemaining));
  }, [editingSchedule, classType, selectedPrivatePkg, selectedGroupPkgs]);

  const handleClassTypeChange = (nextType: ClassType) => {
    setFormError(null);
    setClassType(nextType);
    if (nextType === "group") {
      setMaxStudents((prev) => Math.max(2, Math.min(40, prev || 10)));
      if (!courseId && courses[0]?.id) {
        setCourseId(courses[0].id);
      }
      if (selectedPackageIds.length === 0 && packageId) {
        setSelectedPackageIds([packageId]);
      }
    } else if (selectedPackageIds[0]) {
      setPackageId(selectedPackageIds[0]);
    }
  };

  const toggleGroupPackage = (pkg: StudentPackage) => {
    setFormError(null);
    const isChecked = selectedPackageIds.includes(pkg.id);
    if (isChecked) {
      setSelectedPackageIds((prev) => prev.filter((id) => id !== pkg.id));
      return;
    }

    if (selectedPackageIds.length >= maxStudents) {
      setFormError(`เลือกได้สูงสุด ${maxStudents} คนตามจำนวนที่ตั้งไว้`);
      return;
    }

    if (selectedStudentIds.has(pkg.student_id)) {
      setFormError("ไม่สามารถเลือกนักเรียนคนเดียวกันซ้ำในคลาสเดียวได้");
      return;
    }

    setSelectedPackageIds((prev) => [...prev, pkg.id]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    if (!teacherId) {
      setFormError("กรุณาเลือกครูผู้สอน");
      return;
    }

    if (classType === "private") {
      if (!selectedPrivatePkg) {
        setFormError("กรุณาเลือกแพ็กเกจนักเรียนและครูผู้สอน");
        return;
      }
    } else {
      if (maxStudents < 2 || maxStudents > 40) {
        setFormError("จำนวนรับของคลาสกลุ่มต้องอยู่ระหว่าง 2 ถึง 40 คน");
        return;
      }
      if (!courseId) {
        setFormError("กรุณาเลือกคอร์สเรียนสำหรับคลาสกลุ่ม");
        return;
      }
      if (selectedGroupPkgs.length === 0) {
        setFormError("กรุณาเลือกนักเรียนอย่างน้อย 1 คนสำหรับคลาสกลุ่ม");
        return;
      }
      if (selectedGroupPkgs.length > maxStudents) {
        setFormError(
          `จำนวนนักเรียนที่เลือก (${selectedGroupPkgs.length}) เกินจำนวนรับสูงสุด (${maxStudents} คน)`
        );
        return;
      }
    }

    if (!isValidTimeRange(startTime, endTime)) {
      setFormError("เวลาจบต้องมากกว่าเวลาเริ่ม");
      return;
    }

    const effectiveWeeks = editingSchedule ? 1 : Math.min(repeatWeeks, maxWeeks);
    const datesToCheck = editingSchedule
      ? [date]
      : generateRecurringDates(date, effectiveWeeks);

    for (const d of datesToCheck) {
      const conflict = findScheduleConflict(
        existingSchedules,
        {
          scheduled_date: d,
          start_time: startTime,
          end_time: endTime,
          teacher_id: teacherId,
          room: room.trim(),
        },
        editingSchedule?.id
      );

      if (conflict) {
        const who =
          conflict.reason === "room"
            ? `ห้อง "${room.trim()}"`
            : `ครูผู้สอน`;
        setFormError(
          `เวลาชนกับคาบอื่น: ${who} ไม่ว่างวันที่ ${d} ช่วง ${conflict.schedule.start_time}–${conflict.schedule.end_time}`
        );
        return;
      }
    }

    const selectedPackagesPayload =
      classType === "private" && selectedPrivatePkg
        ? [
            {
              student_package_id: selectedPrivatePkg.id,
              student_id: selectedPrivatePkg.student_id,
            },
          ]
        : selectedGroupPkgs.map((p) => ({
            student_package_id: p.id,
            student_id: p.student_id,
          }));

    const resolvedCourseId =
      classType === "private" && selectedPrivatePkg
        ? selectedPrivatePkg.course_id
        : courseId;

    setSubmitting(true);
    try {
      await onSubmit({
        id: editingSchedule?.id,
        class_type: classType,
        max_students: classType === "group" ? maxStudents : 1,
        title: classType === "group" ? title.trim() || undefined : undefined,
        course_id: resolvedCourseId,
        teacher_id: teacherId,
        scheduled_date: date,
        start_time: startTime,
        end_time: endTime,
        room: room.trim(),
        notes: notes.trim(),
        repeat_weeks: effectiveWeeks,
        selected_packages: selectedPackagesPayload,
      });
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "บันทึกคาบเรียนไม่สำเร็จ"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingSchedule ? "แก้ไขคาบเรียน" : "จอง / สร้างคาบเรียน"}
      maxWidthClass="max-w-xl"
    >
      <form
        id="music-school-schedule-form"
        onSubmit={handleSubmit}
        className="music-school-schedule-form space-y-4"
      >
        {/* Class Type Selector */}
        <div
          id="music-school-schedule-type-field"
          className="music-school-schedule-form__field"
        >
          <span
            id="music-school-schedule-type-label"
            className="music-school-schedule-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            รูปแบบคลาสเรียน
          </span>
          <div
            id="music-school-schedule-type-toggle"
            className="music-school-schedule-form__type-toggle mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg bg-[#16181f] p-1"
          >
            <button
              id="music-school-schedule-type-private-btn"
              type="button"
              disabled={Boolean(editingSchedule)}
              onClick={() => handleClassTypeChange("private")}
              className={`music-school-schedule-form__type-btn ${
                classType === "private"
                  ? "music-school-schedule-form__type-btn--active bg-[#1b84ff] text-white"
                  : "text-[#9a9cae] hover:text-[#f5f5f5]"
              } inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs lg:text-sm font-normal transition disabled:opacity-60`}
            >
              <i id="music-school-schedule-form-icon" className="music-school-schedule-form__icon ri-user-line text-xs lg:text-sm" aria-hidden="true" />
              เรียนเดี่ยว (1:1)
            </button>
            <button
              id="music-school-schedule-type-group-btn"
              type="button"
              disabled={Boolean(editingSchedule)}
              onClick={() => handleClassTypeChange("group")}
              className={`music-school-schedule-form__type-btn ${
                classType === "group"
                  ? "music-school-schedule-form__type-btn--active bg-[#1b84ff] text-white"
                  : "text-[#9a9cae] hover:text-[#f5f5f5]"
              } inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs lg:text-sm font-normal transition disabled:opacity-60`}
            >
              <i id="music-school-schedule-form-icon-2" className="music-school-schedule-form__icon-2 ri-group-line text-xs lg:text-sm" aria-hidden="true" />
              คลาสกลุ่ม (2–40 คน)
            </button>
          </div>
        </div>

        {classType === "private" ? (
          <div
            id="music-school-schedule-package-field"
            className="music-school-schedule-form__field"
          >
            <label
              id="music-school-schedule-package-label"
              htmlFor="music-school-schedule-package-select"
              className="music-school-schedule-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              นักเรียน & แพ็กเกจ
            </label>
            <select
              id="music-school-schedule-package-select"
              value={packageId}
              disabled={Boolean(editingSchedule)}
              onChange={(e) => setPackageId(e.target.value)}
              required
              className={`music-school-schedule-form__select ${INPUT_CLASS} disabled:opacity-60`}
            >
              {selectablePackages.map((p) => {
                const student = students.find((s) => s.id === p.student_id);
                const course = courses.find((c) => c.id === p.course_id);
                return (
                  <option
                    key={p.id}
                    id={`music-school-schedule-package-option-${p.id}`}
                    value={p.id}
                    className="music-school-schedule-form__option"
                  >
                    {student?.full_name} — {course?.title} (เหลือ{" "}
                    {p.remaining_sessions} ครั้ง)
                  </option>
                );
              })}
            </select>
          </div>
        ) : (
          <div
            id="music-school-schedule-group-section"
            className="music-school-schedule-form__group-section space-y-3"
          >
            <div
              id="music-school-schedule-group-meta-row"
              className="music-school-schedule-form__row grid gap-3 sm:grid-cols-3"
            >
              <div
                id="music-school-schedule-title-field"
                className="music-school-schedule-form__field sm:col-span-2"
              >
                <label
                  id="music-school-schedule-title-label"
                  htmlFor="music-school-schedule-title-input"
                  className="music-school-schedule-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
                >
                  ชื่อคลาสกลุ่ม / Workshop
                </label>
                <input
                  id="music-school-schedule-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="เช่น Vocal & Ensemble Workshop"
                  className={`music-school-schedule-form__input ${INPUT_CLASS}`}
                />
              </div>
              <div
                id="music-school-schedule-max-students-field"
                className="music-school-schedule-form__field"
              >
                <label
                  id="music-school-schedule-max-students-label"
                  htmlFor="music-school-schedule-max-students-input"
                  className="music-school-schedule-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
                >
                  รับสูงสุด (2–40)
                </label>
                <input
                  id="music-school-schedule-max-students-input"
                  type="number"
                  min={2}
                  max={40}
                  required
                  value={maxStudents}
                  onChange={(e) =>
                    setMaxStudents(
                      Math.max(2, Math.min(40, Number(e.target.value) || 2))
                    )
                  }
                  className={`music-school-schedule-form__input ${INPUT_CLASS}`}
                />
              </div>
            </div>

            <div
              id="music-school-schedule-course-field"
              className="music-school-schedule-form__field"
            >
              <label
                id="music-school-schedule-course-label"
                htmlFor="music-school-schedule-course-select"
                className="music-school-schedule-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                คอร์สหลักของคลาส
              </label>
              <select
                id="music-school-schedule-course-select"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                required
                className={`music-school-schedule-form__select ${INPUT_CLASS}`}
              >
                {courses.map((c) => (
                  <option
                    key={c.id}
                    id={`music-school-schedule-course-option-${c.id}`}
                    value={c.id}
                    className="music-school-schedule-form__option"
                  >
                    {c.instrument} — {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div
              id="music-school-schedule-group-packages-field"
              className="music-school-schedule-form__field"
            >
              <div id="music-school-schedule-form-group-header" className="music-school-schedule-form__group-header flex items-center justify-between gap-2">
                <label
                  id="music-school-schedule-group-search-label"
                  htmlFor="music-school-schedule-group-search-input"
                  className="music-school-schedule-form__label text-xs lg:text-sm font-normal text-[#9a9cae]"
                >
                  เลือกนักเรียน & แพ็กเกจในกลุ่ม
                </label>
                <span
                  id="music-school-schedule-group-count"
                  className="music-school-schedule-form__group-count rounded-full bg-[#1b84ff]/10 px-2.5 py-0.5 text-xs lg:text-sm font-normal text-[#1b84ff]"
                >
                  เลือกแล้ว {selectedPackageIds.length} / {maxStudents} คน
                </span>
              </div>

              <div id="music-school-schedule-form-search-wrap" className="music-school-schedule-form__search-wrap relative mt-1.5">
                <i
                  id="music-school-schedule-form-icon-3" className="music-school-schedule-form__icon-3 ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs lg:text-sm text-[#6b6e7f]"
                  aria-hidden="true"
                />
                <input
                  id="music-school-schedule-group-search-input"
                  type="text"
                  value={groupSearch}
                  onChange={(e) => setGroupSearch(e.target.value)}
                  placeholder="ค้นหาชื่อนักเรียนหรือชื่อคอร์ส..."
                  className="music-school-schedule-form__search-input w-full rounded-lg bg-[#16181f] py-2 pl-8 pr-3 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]"
                />
              </div>

              <div
                id="music-school-schedule-group-packages-list"
                className="music-school-schedule-form__group-list mt-2 max-h-44 space-y-1.5 overflow-y-auto rounded-lg bg-[#16181f] p-2"
              >
                {filteredGroupPackages.length === 0 ? (
                  <p
                    id="music-school-schedule-group-packages-empty"
                    className="music-school-schedule-form__group-empty py-4 text-center text-xs lg:text-sm text-[#6b6e7f]"
                  >
                    ไม่พบแพ็กเกจนักเรียนที่ตรงกับคำค้นหา
                  </p>
                ) : (
                  filteredGroupPackages.map((p, _idx) => {
                    const student = students.find((s) => s.id === p.student_id);
                    const course = courses.find((c) => c.id === p.course_id);
                    const checked = selectedPackageIds.includes(p.id);
                    const duplicateStudent =
                      !checked && selectedStudentIds.has(p.student_id);
                    const atCapacity =
                      !checked && selectedPackageIds.length >= maxStudents;
                    const disabled = duplicateStudent || atCapacity;

                    return (
                      <label
                        key={p.id}
                        id={`music-school-schedule-group-pkg-row-${p.id}`}
                        htmlFor={`music-school-schedule-group-pkg-${p.id}`}
                        className={`music-school-schedule-form__group-item flex cursor-pointer items-center justify-between gap-2.5 rounded-md px-2.5 py-2 text-xs lg:text-sm transition ${
                          checked
                            ? "bg-[#1b84ff]/10 text-[#f5f5f5]"
                            : disabled
                            ? "cursor-not-allowed bg-[#111217]/50 text-[#6b6e7f] opacity-60"
                            : "bg-[#111217] text-[#f5f5f5] hover:bg-[#1b1d26]"
                        }`}
                      >
                        <div id={`music-school-schedule-form-box-${_idx}`} className="music-school-schedule-form__box flex min-w-0 items-center gap-2.5">
                          <input
                            id={`music-school-schedule-group-pkg-${p.id}`}
                            type="checkbox"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => toggleGroupPackage(p)}
                            className="music-school-schedule-form__checkbox h-3.5 w-3.5 shrink-0 rounded accent-[#1b84ff]"
                          />
                          <div id={`music-school-schedule-form-box-2-${_idx}`} className="music-school-schedule-form__box-2 min-w-0">
                            <p id={`music-school-schedule-form-desc-${_idx}`} className="music-school-schedule-form__desc truncate font-normal">
                              {student?.full_name || p.student_id}
                            </p>
                            <p id={`music-school-schedule-form-desc-2-${_idx}`} className="music-school-schedule-form__desc-2 truncate text-xs lg:text-sm text-[#9a9cae]">
                              {course?.title || "-"}
                              {duplicateStudent ? " • เลือกนักเรียนนี้แล้ว" : ""}
                            </p>
                          </div>
                        </div>
                        <span id={`music-school-schedule-form-text-${_idx}`} className="music-school-schedule-form__text shrink-0 rounded bg-[#16181f] px-2 py-0.5 text-xs lg:text-sm font-normal text-[#1b84ff]">
                          เหลือ {p.remaining_sessions} ครั้ง
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        <div
          id="music-school-schedule-teacher-field"
          className="music-school-schedule-form__field"
        >
          <label
            id="music-school-schedule-teacher-label"
            htmlFor="music-school-schedule-teacher-select"
            className="music-school-schedule-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            ครูผู้สอน
          </label>
          <SearchableSelect
            id="music-school-schedule-teacher-select"
            value={teacherId}
            allowClear={false}
            placeholder="เลือกครูผู้สอน"
            searchPlaceholder="ค้นหาชื่อครู..."
            emptyText="ไม่พบครูที่ตรงกับคำค้นหา"
            options={teachers.map((t) => ({
              value: t.id,
              label: t.full_name,
              sublabel: t.specialty,
            }))}
            onChange={setTeacherId}
            triggerClassName="mt-1.5 w-full py-2 text-xs lg:text-sm"
          />
        </div>

        <div
          id="music-school-schedule-datetime-row"
          className="music-school-schedule-form__row grid gap-3 sm:grid-cols-3"
        >
          <div
            id="music-school-schedule-date-field"
            className="music-school-schedule-form__field"
          >
            <label
              id="music-school-schedule-date-label"
              htmlFor="music-school-schedule-date-input-trigger"
              className="music-school-schedule-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              วันที่เรียน
            </label>
            <DatePicker
              id="music-school-schedule-date-input"
              value={date}
              onChange={setDate}
              placeholder="เลือกวันที่เรียน"
              className="mt-1.5 w-full"
            />
          </div>
          <div
            id="music-school-schedule-start-field"
            className="music-school-schedule-form__field"
          >
            <label
              id="music-school-schedule-start-label"
              htmlFor="music-school-schedule-start-input"
              className="music-school-schedule-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              เวลาเริ่ม
            </label>
            <input
              id="music-school-schedule-start-input"
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className={`music-school-schedule-form__input ${INPUT_CLASS}`}
            />
          </div>
          <div
            id="music-school-schedule-end-field"
            className="music-school-schedule-form__field"
          >
            <label
              id="music-school-schedule-end-label"
              htmlFor="music-school-schedule-end-input"
              className="music-school-schedule-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              เวลาจบ
            </label>
            <input
              id="music-school-schedule-end-input"
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className={`music-school-schedule-form__input ${INPUT_CLASS}`}
            />
          </div>
        </div>

        <div
          id="music-school-schedule-room-repeat-row"
          className="music-school-schedule-form__row grid gap-3 sm:grid-cols-2"
        >
          <div
            id="music-school-schedule-room-field"
            className="music-school-schedule-form__field"
          >
            <label
              id="music-school-schedule-room-label"
              htmlFor="music-school-schedule-room-input"
              className="music-school-schedule-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              ห้องเรียน
            </label>
            <select
              id="music-school-schedule-room-input"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              className={`music-school-schedule-form__input ${INPUT_CLASS}`}
            >
              {roomsList.length === 0 ? (
                <option id="music-school-schedule-form-option" className="music-school-schedule-form__option" value={room || "Piano Room A"}>
                  {room || "Piano Room A"}
                </option>
              ) : (
                <>
                  {room && !roomsList.some((r) => r.name === room) && (
                    <option id="music-school-schedule-form-option-2" className="music-school-schedule-form__option-2" value={room}>{room}</option>
                  )}
                  {roomsList.map((r, _idx) => (
                    <option id={`music-school-schedule-form-option-3-${_idx}`} className="music-school-schedule-form__option-3" key={r.id} value={r.name}>
                      {r.name} ({r.capacity} ที่นั่ง)
                    </option>
                  ))}
                </>
              )}
            </select>
          </div>

          {!editingSchedule && (
            <div
              id="music-school-schedule-repeat-field"
              className="music-school-schedule-form__field"
            >
              <label
                id="music-school-schedule-repeat-label"
                htmlFor="music-school-schedule-repeat-input"
                className="music-school-schedule-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                จองต่อเนื่องรายสัปดาห์ (สูงสุด {maxWeeks} สัปดาห์)
              </label>
              <input
                id="music-school-schedule-repeat-input"
                type="number"
                min={1}
                max={maxWeeks}
                value={Math.min(repeatWeeks, maxWeeks)}
                onChange={(e) =>
                  setRepeatWeeks(
                    Math.max(1, Math.min(maxWeeks, Number(e.target.value) || 1))
                  )
                }
                className={`music-school-schedule-form__input ${INPUT_CLASS}`}
              />
            </div>
          )}
        </div>

        <div
          id="music-school-schedule-notes-field"
          className="music-school-schedule-form__field"
        >
          <label
            id="music-school-schedule-notes-label"
            htmlFor="music-school-schedule-notes-input"
            className="music-school-schedule-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            หมายเหตุ
          </label>
          <input
            id="music-school-schedule-notes-input"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={`music-school-schedule-form__input ${INPUT_CLASS}`}
          />
        </div>

        {formError && (
          <div
            id="music-school-schedule-form-error"
            className="music-school-schedule-form__error rounded-lg bg-[#f8285a]/12 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
          >
            <i id="music-school-schedule-form-icon-4" className="music-school-schedule-form__icon-4 ri-error-warning-line mr-1.5" aria-hidden="true" />
            {formError}
          </div>
        )}

        <div
          id="music-school-schedule-form-actions"
          className="music-school-schedule-form__actions flex justify-end gap-2 pt-2"
        >
          <button
            id="music-school-schedule-cancel-btn"
            type="button"
            onClick={onClose}
            className="music-school-schedule-form__cancel-btn rounded-lg bg-[#f8285a] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#e11d48]"
          >
            ยกเลิก
          </button>
          <button
            id="music-school-schedule-submit-btn"
            type="submit"
            className="music-school-schedule-form__submit-btn rounded-lg bg-[#1b84ff] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#156fd6]"
          >
            {editingSchedule
              ? "บันทึกการแก้ไข"
              : repeatWeeks > 1
              ? `สร้าง ${Math.min(repeatWeeks, maxWeeks)} คาบเรียน`
              : "สร้างคาบเรียน"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
