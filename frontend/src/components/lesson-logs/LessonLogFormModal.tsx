"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import ImageUploader from "@/components/ImageUploader";
import Modal from "@/components/Modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getApiBaseUrl } from "@/lib/api";
import type {
  LessonLog,
  Schedule,
  ScheduleEnrollment,
  User,
} from "@/types/models";

interface LessonLogFormModalProps {
  open: boolean;
  schedules: Schedule[];
  enrollments?: ScheduleEnrollment[];
  students: User[];
  /** When set, the modal works in edit mode and seeds every field from this log. */
  editingLog?: LessonLog | null;
  onClose: () => void;
  onSubmit: (data: {
    schedule_id: string;
    student_id: string;
    teacher_id: string;
    topic: string;
    summary: string;
    homework: string;
    practice_minutes: number;
    image_path?: string;
    image_size_bytes?: number;
  }) => void | Promise<void>;
}

const INPUT_CLASS =
  "mt-1.5 w-full rounded-lg bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]";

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

export default function LessonLogFormModal({
  open,
  schedules,
  enrollments = [],
  students,
  editingLog = null,
  onClose,
  onSubmit,
}: LessonLogFormModalProps) {
  const [scheduleId, setScheduleId] = useState(schedules[0]?.id ?? "");
  const [studentId, setStudentId] = useState("");
  const [topic, setTopic] = useState("");
  const [summary, setSummary] = useState("");
  const [homework, setHomework] = useState("");
  const [practiceMinutes, setPracticeMinutes] = useState(20);
  const [imageUrl, setImageUrl] = useState<string | undefined>();
  const [imageSize, setImageSize] = useState<number | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const selectedSchedule = schedules.find((s) => s.id === scheduleId);

  const enrolledStudents = useMemo(() => {
    const enrolledIds = enrollments
      .filter((e) => e.schedule_id === scheduleId && e.status === "enrolled")
      .map((e) => e.student_id);
    const uniqueIds = Array.from(new Set(enrolledIds));
    return uniqueIds
      .map((id) => students.find((st) => st.id === id))
      .filter((st): st is User => Boolean(st));
  }, [enrollments, scheduleId, students]);

  useEffect(() => {
    if (!open || editingLog) return;
    if (schedules.length > 0 && !schedules.some((s) => s.id === scheduleId)) {
      setScheduleId(schedules[0].id);
    }
  }, [open, schedules, scheduleId, editingLog]);

  useEffect(() => {
    if (!open || editingLog) return;
    if (enrolledStudents.length > 0) {
      if (!enrolledStudents.some((st) => st.id === studentId)) {
        setStudentId(enrolledStudents[0].id);
      }
    } else if (!students.some((st) => st.id === studentId)) {
      setStudentId(students[0]?.id ?? "");
    }
  }, [open, scheduleId, enrolledStudents, students, studentId, editingLog]);

  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    setSubmitting(false);
    if (editingLog) {
      setScheduleId(editingLog.schedule_id);
      setStudentId(editingLog.student_id);
      setTopic(editingLog.topic);
      setSummary(editingLog.summary ?? "");
      setHomework(editingLog.homework ?? "");
      setPracticeMinutes(editingLog.practice_minutes ?? 20);
      setImageUrl(editingLog.image_path);
      setImageSize(editingLog.image_size_bytes);
      return;
    }
    setTopic("");
    setSummary("");
    setHomework("");
    setPracticeMinutes(20);
    setImageUrl(undefined);
    setImageSize(undefined);
    if (schedules.length > 0 && !schedules.some((s) => s.id === scheduleId)) {
      setScheduleId(schedules[0].id);
    }
    // scheduleId intentionally not in deps: in edit mode a manual schedule
    // change must not re-seed the whole form back to the stored log.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingLog, schedules]);

  const handleScheduleChange = (nextScheduleId: string) => {
    setScheduleId(nextScheduleId);
    const nextEnrolled = enrollments.find(
      (e) => e.schedule_id === nextScheduleId && e.status === "enrolled"
    );
    setStudentId(nextEnrolled?.student_id ?? students[0]?.id ?? "");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const sch = schedules.find((s) => s.id === scheduleId);
    const resolvedStudentId =
      studentId || enrolledStudents[0]?.id || students[0]?.id || "";
    if (!resolvedStudentId || !topic.trim() || submitting) return;
    if (!sch && !editingLog) return;
    if (!sch && editingLog) {
      setSubmitError("ไม่พบคาบเรียนของบันทึกนี้ในตารางเรียนปัจจุบัน");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onSubmit({
        schedule_id: scheduleId || editingLog?.schedule_id || "",
        student_id: resolvedStudentId,
        teacher_id: sch?.teacher_id ?? editingLog?.teacher_id ?? "",
        topic: topic.trim(),
        summary: summary.trim(),
        homework: homework.trim(),
        practice_minutes: practiceMinutes,
        image_path: imageUrl,
        image_size_bytes: imageSize,
      });
      setTopic("");
      setSummary("");
      setHomework("");
      setImageUrl(undefined);
      setImageSize(undefined);
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "บันทึกผลการเรียนไม่สำเร็จ"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const selectableStudents = useMemo(() => {
    const base =
      enrolledStudents.length > 0 ? enrolledStudents : students;
    if (
      editingLog &&
      !base.some((st) => st.id === editingLog.student_id)
    ) {
      const editedStudent = students.find(
        (st) => st.id === editingLog.student_id
      );
      if (editedStudent) return [editedStudent, ...base];
    }
    return base;
  }, [enrolledStudents, students, editingLog]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingLog ? "แก้ไขบันทึกผลการเรียน" : "บันทึกผลการเรียน"}
    >
      <form
        id="music-school-lesson-log-form"
        onSubmit={handleSubmit}
        className="music-school-lesson-log-form space-y-4"
      >
        {submitError && (
          <div id="music-school-lesson-log-form-box" className="music-school-lesson-log-form__box rounded-lg bg-[#f8285a]/10 px-3 py-2 text-xs lg:text-sm text-[#f8285a]">
            {submitError}
          </div>
        )}
        {editingLog && (
          <div
            id="music-school-lesson-log-form-locked-note"
            className="music-school-lesson-log-form__locked-note rounded-lg bg-[#1b84ff]/10 px-3 py-2 text-xs lg:text-sm text-[#1b84ff]"
          >
            กำลังแก้ไขบันทึก — คาบเรียนและนักเรียนผูกกับบันทึกเดิม แก้ไขได้เฉพาะหัวข้อ
            สรุป การบ้าน เวลาซ้อม และรูปภาพ
          </div>
        )}
        <div
          id="music-school-lesson-log-schedule-field"
          className="music-school-lesson-log-form__field"
        >
          <label
            id="music-school-lesson-log-schedule-label"
            htmlFor="music-school-lesson-log-schedule-select"
            className="music-school-lesson-log-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            คาบเรียน
          </label>
          <select
            id="music-school-lesson-log-schedule-select"
            value={scheduleId}
            onChange={(e) => handleScheduleChange(e.target.value)}
            disabled={Boolean(editingLog)}
            required
            className={`music-school-lesson-log-form__select ${INPUT_CLASS}`}
          >
            {schedules.map((s) => {
              const schEnrollments = enrollments.filter(
                (enr) => enr.schedule_id === s.id && enr.status === "enrolled"
              );
              const firstStudent = schEnrollments[0]
                ? students.find((st) => st.id === schEnrollments[0].student_id)
                : undefined;
              const label =
                s.class_type === "group"
                  ? `${s.title || "คลาสกลุ่ม"} (${schEnrollments.length}/${
                      s.max_students
                    } คน)`
                  : firstStudent?.full_name || "ไม่ระบุนักเรียน";

              return (
                <option
                  key={s.id}
                  id={`music-school-lesson-log-schedule-option-${s.id}`}
                  value={s.id}
                  className="music-school-lesson-log-form__option"
                >
                  {s.scheduled_date} {s.start_time} — {label}
                </option>
              );
            })}
          </select>
        </div>

        <div
          id="music-school-lesson-log-student-field"
          className="music-school-lesson-log-form__field"
        >
          <label
            id="music-school-lesson-log-student-label"
            htmlFor="music-school-lesson-log-student-select"
            className="music-school-lesson-log-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            นักเรียนที่บันทึกผล
            {selectedSchedule?.class_type === "group" &&
              enrolledStudents.length > 0 && (
                <span id="music-school-lesson-log-form-text" className="music-school-lesson-log-form__text ml-1.5 text-xs lg:text-sm text-[#1b84ff]">
                  (ลงทะเบียน {enrolledStudents.length} คน)
                </span>
              )}
          </label>
          {enrolledStudents.length === 1 &&
          selectedSchedule?.class_type === "private" &&
          !editingLog ? (
            <div
              id="music-school-lesson-log-student-readonly"
              className="music-school-lesson-log-form__readonly mt-1.5 flex items-center justify-between rounded-lg bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5]"
            >
              <span id="music-school-lesson-log-form-text-2" className="music-school-lesson-log-form__text-2">{enrolledStudents[0].full_name}</span>
              <span id="music-school-lesson-log-form-text-3" className="music-school-lesson-log-form__text-3 rounded bg-[#1b84ff]/10 px-2 py-0.5 text-xs lg:text-sm font-normal text-[#1b84ff]">
                เรียนเดี่ยว 1:1
              </span>
            </div>
          ) : (
            <select
              id="music-school-lesson-log-student-select"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              disabled={Boolean(editingLog)}
              required
              className={`music-school-lesson-log-form__select ${INPUT_CLASS}`}
            >
              {selectableStudents.map((st) => (
                <option
                  key={st.id}
                  id={`music-school-lesson-log-student-option-${st.id}`}
                  value={st.id}
                  className="music-school-lesson-log-form__option"
                >
                  {st.full_name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div
          id="music-school-lesson-log-topic-field"
          className="music-school-lesson-log-form__field"
        >
          <Label
            id="music-school-lesson-log-topic-label"
            htmlFor="music-school-lesson-log-topic-input"
            className="music-school-lesson-log-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            หัวข้อที่สอนวันนี้
          </Label>
          <Input
            id="music-school-lesson-log-topic-input"
            type="text"
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="เช่น C Major Scale & Arpeggio"
            className="music-school-lesson-log-form__input mt-1.5 border-[#1e2028] bg-[#16181f]"
          />
        </div>

        <div
          id="music-school-lesson-log-summary-field"
          className="music-school-lesson-log-form__field"
        >
          <Label
            id="music-school-lesson-log-summary-label"
            htmlFor="music-school-lesson-log-summary-textarea"
            className="music-school-lesson-log-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            สรุปพัฒนาการ
          </Label>
          <Textarea
            id="music-school-lesson-log-summary-textarea"
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="จุดที่ทำได้ดีและสิ่งที่ต้องฝึกต่อ"
            className="music-school-lesson-log-form__textarea mt-1.5 border-[#1e2028] bg-[#16181f]"
          />
        </div>

        <div
          id="music-school-lesson-log-practice-row"
          className="music-school-lesson-log-form__row grid gap-3 sm:grid-cols-3"
        >
          <div
            id="music-school-lesson-log-homework-field"
            className="music-school-lesson-log-form__field sm:col-span-2"
          >
            <Label
              id="music-school-lesson-log-homework-label"
              htmlFor="music-school-lesson-log-homework-input"
              className="music-school-lesson-log-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              การบ้าน
            </Label>
            <Input
              id="music-school-lesson-log-homework-input"
              type="text"
              value={homework}
              onChange={(e) => setHomework(e.target.value)}
              placeholder="เช่น ฝึกซ้อมห้องที่ 1-16"
              className="music-school-lesson-log-form__input mt-1.5 border-[#1e2028] bg-[#16181f]"
            />
          </div>
          <div
            id="music-school-lesson-log-practice-field"
            className="music-school-lesson-log-form__field"
          >
            <Label
              id="music-school-lesson-log-practice-label"
              htmlFor="music-school-lesson-log-practice-input"
              className="music-school-lesson-log-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              เวลาซ้อม (นาที/วัน)
            </Label>
            <Input
              id="music-school-lesson-log-practice-input"
              type="number"
              min={0}
              value={practiceMinutes}
              onChange={(e) => setPracticeMinutes(Number(e.target.value))}
              className="music-school-lesson-log-form__input mt-1.5 border-[#1e2028] bg-[#16181f]"
            />
          </div>
        </div>

        <div
          id="music-school-lesson-log-image-field"
          className="music-school-lesson-log-form__field"
        >
          <label
            id="music-school-lesson-log-image-label"
            htmlFor="music-school-image-uploader-input"
            className="music-school-lesson-log-form__label mb-1.5 block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            แนบรูปภาพประกอบ (.webp ~50KB)
          </label>
          <ImageUploader
            value={
              editingLog?.image_path
                ? resolveImageUrl(editingLog.image_path)
                : undefined
            }
            onChange={({ url, relativePath, sizeBytes }) => {
              setImageUrl(relativePath || url);
              setImageSize(sizeBytes);
            }}
          />
        </div>

        <div
          id="music-school-lesson-log-form-actions"
          className="music-school-lesson-log-form__actions flex justify-end gap-2 pt-2"
        >
          <Button
            id="music-school-lesson-log-cancel-btn"
            type="button"
            variant="destructive"
            onClick={onClose}
            className="music-school-lesson-log-form__cancel-btn"
          >
            ยกเลิก
          </Button>
          <Button
            id="music-school-lesson-log-submit-btn"
            type="submit"
            disabled={submitting}
            className="music-school-lesson-log-form__submit-btn"
          >
            <i id="music-school-lesson-log-form-submit-icon" className="music-school-lesson-log-form__submit-icon ri-check-line" />
            {submitting
              ? "กำลังบันทึก..."
              : editingLog
                ? "บันทึกแก้ไข"
                : "บันทึกผล"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
