"use client";

import { useEffect, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import type { User } from "@/types/models";

interface StudentFormModalProps {
  open: boolean;
  initialData?: User | null;
  onClose: () => void;
  onSubmit: (data: { full_name: string; email: string; phone: string }) => void | Promise<void>;
}

const INPUT_CLASS =
  "mt-1.5 w-full rounded-lg bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]";

export default function StudentFormModal({
  open,
  initialData,
  onClose,
  onSubmit,
}: StudentFormModalProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setFullName(initialData?.full_name ?? "");
    setEmail(initialData?.email ?? "");
    setPhone(initialData?.phone ?? "");
    setSubmitError(null);
    setSubmitting(false);
  }, [initialData, open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onSubmit({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
      });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "บันทึกข้อมูลนักเรียนไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? "แก้ไขข้อมูลนักเรียน" : "เพิ่มนักเรียนใหม่"}
    >
      <form
        id="music-school-student-form"
        onSubmit={handleSubmit}
        className="music-school-student-form space-y-4"
      >
        {submitError && (
          <div id="music-school-student-form-box" className="music-school-student-form__box rounded-lg bg-[#f8285a]/10 px-3 py-2 text-xs lg:text-sm text-[#f8285a]">
            {submitError}
          </div>
        )}
        <div
          id="music-school-student-fullname-field"
          className="music-school-student-form__field"
        >
          <label
            id="music-school-student-fullname-label"
            htmlFor="music-school-student-fullname-input"
            className="music-school-student-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            ชื่อ-นามสกุล
          </label>
          <input
            id="music-school-student-fullname-input"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="เช่น น้องต้นกล้า รักดนตรี"
            className={`music-school-student-form__input ${INPUT_CLASS}`}
          />
        </div>

        <div
          id="music-school-student-email-field"
          className="music-school-student-form__field"
        >
          <label
            id="music-school-student-email-label"
            htmlFor="music-school-student-email-input"
            className="music-school-student-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            อีเมล
          </label>
          <input
            id="music-school-student-email-input"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="student@example.com"
            className={`music-school-student-form__input ${INPUT_CLASS}`}
          />
        </div>

        <div
          id="music-school-student-phone-field"
          className="music-school-student-form__field"
        >
          <label
            id="music-school-student-phone-label"
            htmlFor="music-school-student-phone-input"
            className="music-school-student-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            เบอร์โทรศัพท์
          </label>
          <input
            id="music-school-student-phone-input"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="089-xxx-xxxx"
            className={`music-school-student-form__input ${INPUT_CLASS}`}
          />
        </div>

        <div
          id="music-school-student-form-actions"
          className="music-school-student-form__actions flex justify-end gap-2 pt-2"
        >
          <button
            id="music-school-student-cancel-btn"
            type="button"
            onClick={onClose}
            className="music-school-student-form__cancel-btn rounded-lg bg-[#f8285a] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#e11d48]"
          >
            ยกเลิก
          </button>
          <button
            id="music-school-student-submit-btn"
            type="submit"
            className="music-school-student-form__submit-btn inline-flex items-center gap-1.5 rounded-lg bg-[#1b84ff] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#156fd6]"
          >
            <i id="music-school-student-form-submit-icon" className="music-school-student-form__submit-icon ri-check-line" />
            บันทึก
          </button>
        </div>
      </form>
    </Modal>
  );
}
