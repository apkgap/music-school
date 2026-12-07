"use client";

import { useEffect, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import type { Course, CourseLevel } from "@/types/models";

interface CourseFormModalProps {
  open: boolean;
  initialData?: Course | null;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    description: string;
    instrument: string;
    level: CourseLevel;
    duration_minutes: number;
    default_sessions: number;
    price: number;
  }) => void | Promise<void>;
}

const INPUT_CLASS =
  "mt-1.5 w-full rounded-lg bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]";

export default function CourseFormModal({
  open,
  initialData,
  onClose,
  onSubmit,
}: CourseFormModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [instrument, setInstrument] = useState("Piano");
  const [level, setLevel] = useState<CourseLevel>("beginner");
  const [duration, setDuration] = useState(60);
  const [sessions, setSessions] = useState(10);
  const [price, setPrice] = useState(6000);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setTitle(initialData?.title ?? "");
    setDescription(initialData?.description ?? "");
    setInstrument(initialData?.instrument ?? "Piano");
    setLevel(initialData?.level ?? "beginner");
    setDuration(initialData?.duration_minutes ?? 60);
    setSessions(initialData?.default_sessions ?? 10);
    setPrice(initialData?.price ?? 6000);
    setSubmitError(null);
    setSubmitting(false);
  }, [initialData, open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !instrument.trim() || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        instrument: instrument.trim(),
        level,
        duration_minutes: duration,
        default_sessions: sessions,
        price,
      });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "บันทึกคอร์สไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? "แก้ไขคอร์สเรียน" : "เพิ่มคอร์สเรียนใหม่"}
    >
      <form
        id="music-school-course-form"
        onSubmit={handleSubmit}
        className="music-school-course-form space-y-4"
      >
        {submitError && (
          <div id="music-school-course-form-box" className="music-school-course-form__box rounded-lg bg-[#f8285a]/10 px-3 py-2 text-xs lg:text-sm text-[#f8285a]">
            {submitError}
          </div>
        )}
        <div
          id="music-school-course-title-field"
          className="music-school-course-form__field"
        >
          <label
            id="music-school-course-title-label"
            htmlFor="music-school-course-title-input"
            className="music-school-course-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            ชื่อคอร์ส
          </label>
          <input
            id="music-school-course-title-input"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="เช่น Classical & Pop Piano"
            className={`music-school-course-form__input ${INPUT_CLASS}`}
          />
        </div>

        <div
          id="music-school-course-meta-row"
          className="music-school-course-form__row grid gap-3 sm:grid-cols-2"
        >
          <div
            id="music-school-course-instrument-field"
            className="music-school-course-form__field"
          >
            <label
              id="music-school-course-instrument-label"
              htmlFor="music-school-course-instrument-input"
              className="music-school-course-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              เครื่องดนตรี
            </label>
            <input
              id="music-school-course-instrument-input"
              type="text"
              required
              value={instrument}
              onChange={(e) => setInstrument(e.target.value)}
              className={`music-school-course-form__input ${INPUT_CLASS}`}
            />
          </div>
          <div
            id="music-school-course-level-field"
            className="music-school-course-form__field"
          >
            <label
              id="music-school-course-level-label"
              htmlFor="music-school-course-level-select"
              className="music-school-course-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              ระดับ
            </label>
            <select
              id="music-school-course-level-select"
              value={level}
              onChange={(e) => setLevel(e.target.value as CourseLevel)}
              className={`music-school-course-form__select ${INPUT_CLASS}`}
            >
              <option
                id="music-school-course-level-beginner"
                value="beginner"
                className="music-school-course-form__option"
              >
                Beginner
              </option>
              <option
                id="music-school-course-level-intermediate"
                value="intermediate"
                className="music-school-course-form__option"
              >
                Intermediate
              </option>
              <option
                id="music-school-course-level-advanced"
                value="advanced"
                className="music-school-course-form__option"
              >
                Advanced
              </option>
              <option
                id="music-school-course-level-all"
                value="all"
                className="music-school-course-form__option"
              >
                All Levels
              </option>
            </select>
          </div>
        </div>

        <div
          id="music-school-course-metrics-row"
          className="music-school-course-form__row grid gap-3 sm:grid-cols-3"
        >
          <div
            id="music-school-course-duration-field"
            className="music-school-course-form__field"
          >
            <label
              id="music-school-course-duration-label"
              htmlFor="music-school-course-duration-input"
              className="music-school-course-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              นาที/คาบ
            </label>
            <input
              id="music-school-course-duration-input"
              type="number"
              min={15}
              required
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className={`music-school-course-form__input ${INPUT_CLASS}`}
            />
          </div>
          <div
            id="music-school-course-sessions-field"
            className="music-school-course-form__field"
          >
            <label
              id="music-school-course-sessions-label"
              htmlFor="music-school-course-sessions-input"
              className="music-school-course-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              จำนวนครั้ง
            </label>
            <input
              id="music-school-course-sessions-input"
              type="number"
              min={1}
              required
              value={sessions}
              onChange={(e) => setSessions(Number(e.target.value))}
              className={`music-school-course-form__input ${INPUT_CLASS}`}
            />
          </div>
          <div
            id="music-school-course-price-field"
            className="music-school-course-form__field"
          >
            <label
              id="music-school-course-price-label"
              htmlFor="music-school-course-price-input"
              className="music-school-course-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              ราคา (บาท)
            </label>
            <input
              id="music-school-course-price-input"
              type="number"
              min={0}
              required
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              className={`music-school-course-form__input ${INPUT_CLASS}`}
            />
          </div>
        </div>

        <div
          id="music-school-course-description-field"
          className="music-school-course-form__field"
        >
          <label
            id="music-school-course-description-label"
            htmlFor="music-school-course-description-textarea"
            className="music-school-course-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            รายละเอียด
          </label>
          <textarea
            id="music-school-course-description-textarea"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`music-school-course-form__textarea ${INPUT_CLASS}`}
          />
        </div>

        <div
          id="music-school-course-form-actions"
          className="music-school-course-form__actions flex justify-end gap-2 pt-2"
        >
          <button
            id="music-school-course-cancel-btn"
            type="button"
            onClick={onClose}
            className="music-school-course-form__cancel-btn rounded-lg bg-[#f8285a] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#e11d48]"
          >
            ยกเลิก
          </button>
          <button
            id="music-school-course-submit-btn"
            type="submit"
            className="music-school-course-form__submit-btn inline-flex items-center gap-1.5 rounded-lg bg-[#1b84ff] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#156fd6]"
          >
            <i id="music-school-course-form-submit-icon" className="music-school-course-form__submit-icon ri-check-line" />
            บันทึก
          </button>
        </div>
      </form>
    </Modal>
  );
}
