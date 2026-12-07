"use client";

import { useState } from "react";
import Modal from "@/components/Modal";

export interface CheckInConfirmTarget {
  scheduleId: string;
  studentId: string;
  studentName: string;
  courseTitle: string;
  timeLabel?: string;
}

interface CheckInConfirmModalProps {
  target: CheckInConfirmTarget | null;
  onClose: () => void;
  onConfirm: (target: CheckInConfirmTarget) => Promise<void> | void;
}

export default function CheckInConfirmModal({
  target,
  onClose,
  onConfirm,
}: CheckInConfirmModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (!target || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(target);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถบันทึก Check in ได้"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(target)}
      title="ยืนยันการ Check in"
      onClose={submitting ? () => {} : onClose}
      maxWidthClass="max-w-md"
    >
      {target && (
        <div
          id="music-school-checkin-confirm"
          className="music-school-checkin-confirm space-y-4"
        >
          <div id="music-school-checkin-confirm-box" className="music-school-checkin-confirm__box rounded-lg bg-[#16181f] p-3.5 text-xs lg:text-sm">
            <p id="music-school-checkin-confirm-desc" className="music-school-checkin-confirm__desc text-xs lg:text-sm font-normal text-[#f5f5f5]">
              {target.studentName}
            </p>
            <p id="music-school-checkin-confirm-desc-2" className="music-school-checkin-confirm__desc-2 mt-1 text-[#9a9cae]">{target.courseTitle}</p>
            {target.timeLabel && (
              <p id="music-school-checkin-confirm-desc-3" className="music-school-checkin-confirm__desc-3 mt-1 font-mono text-[#9a9cae]">
                {target.timeLabel}
              </p>
            )}
          </div>

          <p id="music-school-checkin-confirm-desc-4" className="music-school-checkin-confirm__desc-4 text-xs lg:text-sm text-[#9a9cae]">
            ต้องการบันทึก <span id="music-school-checkin-confirm-text" className="music-school-checkin-confirm__text text-[#f5f5f5]">Check in</span>{" "}
            และหักสิทธิ์แพ็กเกจ{" "}
            <span id="music-school-checkin-confirm-text-2" className="music-school-checkin-confirm__text-2 text-[#f5f5f5]">1 ครั้ง</span> ใช่หรือไม่?
          </p>

          {error && (
            <p id="music-school-checkin-confirm-desc-5" className="music-school-checkin-confirm__desc-5 rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]">
              {error}
            </p>
          )}

          <div id="music-school-checkin-confirm-box-2" className="music-school-checkin-confirm__box-2 flex items-center justify-end gap-2 pt-1">
            <button
              id="music-school-checkin-confirm-cancel"
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="music-school-checkin-confirm__btn rounded-lg bg-[#f8285a] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#e11d48] disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              id="music-school-checkin-confirm-submit"
              type="button"
              disabled={submitting}
              onClick={handleConfirm}
              className="music-school-checkin-confirm__btn-2 rounded-lg bg-[#16a34a] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#15803d] disabled:opacity-50"
            >
              {submitting ? "กำลังบันทึก..." : "ยืนยัน Check in"}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
