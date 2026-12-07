"use client";

import { useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import type { AttendanceStatus } from "@/types/models";

interface AttendanceModalProps {
  open: boolean;
  studentName: string;
  courseTitle: string;
  onClose: () => void;
  onSubmit: (data: { status: AttendanceStatus; remarks: string }) => void;
}

const INPUT_CLASS =
  "mt-1.5 w-full rounded-lg bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]";

export default function AttendanceModal({
  open,
  studentName,
  courseTitle,
  onClose,
  onSubmit,
}: AttendanceModalProps) {
  const [status, setStatus] = useState<AttendanceStatus>("present");
  const [remarks, setRemarks] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({ status, remarks: remarks.trim() });
    setRemarks("");
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="เช็กชื่อเข้าเรียน">
      <form
        id="music-school-attendance-form"
        onSubmit={handleSubmit}
        className="music-school-attendance-form space-y-4"
      >
        <div
          id="music-school-attendance-summary"
          className="music-school-attendance-form__summary rounded-lg bg-[#16181f] p-3.5 text-xs lg:text-sm"
        >
          <p
            id="music-school-attendance-student-name"
            className="music-school-attendance-form__student font-normal text-[#f5f5f5]"
          >
            {studentName}
          </p>
          <p
            id="music-school-attendance-course-title"
            className="music-school-attendance-form__course mt-0.5 text-xs lg:text-sm text-[#9a9cae]"
          >
            {courseTitle}
          </p>
        </div>

        <div
          id="music-school-attendance-status-field"
          className="music-school-attendance-form__field"
        >
          <label
            id="music-school-attendance-status-label"
            htmlFor="music-school-attendance-status-select"
            className="music-school-attendance-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            สถานะการเข้าเรียน
          </label>
          <select
            id="music-school-attendance-status-select"
            value={status}
            onChange={(e) => setStatus(e.target.value as AttendanceStatus)}
            className={`music-school-attendance-form__select ${INPUT_CLASS}`}
          >
            <option
              id="music-school-attendance-status-present"
              value="present"
              className="music-school-attendance-form__option"
            >
              มาเรียน (ตัดจำนวนครั้งในแพ็กเกจ -1)
            </option>
            <option
              id="music-school-attendance-status-late"
              value="late"
              className="music-school-attendance-form__option"
            >
              มาสาย (ตัดจำนวนครั้งในแพ็กเกจ -1)
            </option>
            <option
              id="music-school-attendance-status-absent"
              value="absent"
              className="music-school-attendance-form__option"
            >
              ขาดเรียน
            </option>
            <option
              id="music-school-attendance-status-excused"
              value="excused"
              className="music-school-attendance-form__option"
            >
              ลาล่วงหน้า (ไม่ตัดครั้ง)
            </option>
          </select>
        </div>

        <div
          id="music-school-attendance-remarks-field"
          className="music-school-attendance-form__field"
        >
          <label
            id="music-school-attendance-remarks-label"
            htmlFor="music-school-attendance-remarks-textarea"
            className="music-school-attendance-form__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            หมายเหตุจากครู
          </label>
          <textarea
            id="music-school-attendance-remarks-textarea"
            rows={2}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="เช่น มาตรงเวลา ตั้งใจฝึก"
            className={`music-school-attendance-form__textarea ${INPUT_CLASS}`}
          />
        </div>

        <div
          id="music-school-attendance-form-actions"
          className="music-school-attendance-form__actions flex justify-end gap-2 pt-2"
        >
          <button
            id="music-school-attendance-cancel-btn"
            type="button"
            onClick={onClose}
            className="music-school-attendance-form__cancel-btn rounded-lg bg-[#f8285a] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#e11d48]"
          >
            ยกเลิก
          </button>
          <button
            id="music-school-attendance-submit-btn"
            type="submit"
            className="music-school-attendance-form__submit-btn inline-flex items-center gap-1.5 rounded-lg bg-[#17c653] px-4 py-2 text-xs lg:text-sm font-normal text-[#0d0e12] transition hover:bg-[#15b24b]"
          >
            <i id="music-school-attendance-form-submit-icon" className="music-school-attendance-form__submit-icon ri-checkbox-circle-line" />
            ยืนยันเช็กชื่อ
          </button>
        </div>
      </form>
    </Modal>
  );
}
