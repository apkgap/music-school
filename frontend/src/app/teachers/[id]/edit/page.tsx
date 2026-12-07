"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import PageSkeleton from "@/components/PageSkeleton";
import TeacherForm from "@/components/teachers/TeacherForm";
import { useTeacherProfile } from "@/components/teachers/useTeacherProfile";

export default function EditTeacherPage() {
  const { id } = useParams<{ id: string }>();
  const result = useTeacherProfile(id);
  if (!result) return <PageSkeleton variant="detail" />;
  if (!result.record?.can_edit) {
    return (
      <div id="music-school-teachers-detail-edit" className="music-school-teachers-detail-edit space-y-3 text-xs lg:text-sm text-[#9a9cae]">
        <p id="music-school-teachers-detail-edit-desc" className="music-school-teachers-detail-edit__desc" role="status">{result.error || "เฉพาะผู้ดูแลที่แก้ไขข้อมูลครูได้"}</p>
        <Link href={result.status === 401 ? "/login" : "/teachers/" + id} id="music-school-teachers-detail-edit-link" className="music-school-teachers-detail-edit__link text-[#1b84ff] hover:underline">
          {result.status === 401 ? "เข้าสู่ระบบ" : "กลับหน้ารายละเอียดครู"}
        </Link>
      </div>
    );
  }
  return <TeacherForm key={result.record.user.id} teacher={result.record.user} profile={result.record.profile} />;
}
