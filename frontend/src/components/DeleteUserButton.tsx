"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Modal from "@/components/Modal";
import { useSchoolData } from "@/hooks/useSchoolData";
import { deleteUser } from "@/lib/api";
import type { User } from "@/types/models";

export default function DeleteUserButton({ user }: { user: User }) {
  const router = useRouter();
  const { setData } = useSchoolData();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const teacher = user.role === "teacher";
  const label = teacher ? "ลบครูผู้สอน" : "ลบนักเรียน";

  async function confirmDelete() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await deleteUser(user.id);
      router.replace(teacher ? "/teachers" : "/students");
      setData((prev) => ({
        ...prev,
        users: prev.users.filter((item) => item.id !== user.id),
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(/23503|foreign key/i.test(message)
        ? "ลบไม่ได้เพราะมีประวัติที่เชื่อมโยงอยู่ คุณสามารถปิดใช้งานบัญชีจากหน้าแก้ไขข้อมูลได้"
        : "ลบไม่สำเร็จ กรุณาลองอีกครั้ง");
      setBusy(false);
    }
  }

  return (
    <>
      <button
        id={teacher ? "music-school-teacher-delete-btn" : "music-school-student-delete-btn"}
        type="button"
        onClick={() => { setError(""); setOpen(true); }}
        className="music-school-delete-user-button inline-flex items-center gap-1.5 rounded-lg border border-[#f8285a]/40 px-3 py-1.5 text-xs lg:text-sm text-[#f8285a] hover:bg-[#f8285a]/10"
      >
        <i id="music-school-delete-user-button-icon" className="music-school-delete-user-button__icon ri-delete-bin-line" aria-hidden="true" />
        {label}
      </button>
      <Modal open={open} title={label} onClose={() => { if (!busy) setOpen(false); }}>
        <p id="music-school-delete-user-button-desc" className="music-school-delete-user-button__desc text-xs lg:text-sm text-[#f5f5f5]">ยืนยันการลบบัญชี {user.full_name}?</p>
        {error && <p role="alert" id="music-school-delete-user-button-desc-2" className="music-school-delete-user-button__desc-2 mt-3 text-xs lg:text-sm text-[#f8285a]">{error}</p>}
        <div id="music-school-delete-user-button-box" className="music-school-delete-user-button__box mt-5 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={() => setOpen(false)} id="music-school-delete-user-button-btn" className="music-school-delete-user-button__btn rounded-lg px-3 py-2 text-xs lg:text-sm text-[#9a9cae]">ยกเลิก</button>
          <button type="button" disabled={busy} onClick={confirmDelete} id="music-school-delete-user-button-btn-2" className="music-school-delete-user-button__btn-2 rounded-lg bg-[#c91e48] px-3 py-2 text-xs lg:text-sm text-white disabled:opacity-60">
            {busy ? "กำลังลบ…" : "ยืนยันการลบ"}
          </button>
        </div>
      </Modal>
    </>
  );
}
