"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import DeleteUserButton from "@/components/DeleteUserButton";
import PageSkeleton from "@/components/PageSkeleton";
import Pagination from "@/components/Pagination";
import PercentBar from "@/components/PercentBar";
import StatusBadge from "@/components/StatusBadge";
import PackageAssignModal from "@/components/students/PackageAssignModal";
import StudentFormModal from "@/components/students/StudentFormModal";
import TierBadge from "@/components/students/TierBadge";
import { useSchoolData } from "@/hooks/useSchoolData";
import {
  createPackageWithSchedules,
  fetchStudentDetail,
  updateUser,
} from "@/lib/api";
import type { StudentWithProfile } from "@/types/models";

type DetailTab = "packages" | "schedules" | "attendance";
type PackageFilter = "all" | "active" | "inactive";

export default function StudentDetailPage() {
  const params = useParams<{ id: string }>();
  const studentId = params?.id ?? "";
  const { data: schoolData, loading, reload } = useSchoolData();

  const [studentDetail, setStudentDetail] = useState<StudentWithProfile | null>(
    null
  );
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    setStudentDetail(null);
    setProfileLoadFailed(false);
    fetchStudentDetail(studentId)
      .then((res) => {
        if (active) setStudentDetail(res);
      })
      .catch(() => {
        if (active) setProfileLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, [studentId]);

  const student =
    studentDetail?.user ??
    schoolData.users.find((u) => u.id === studentId && u.role === "student");

  const [activeTab, setActiveTab] = useState<DetailTab>("packages");
  const [pkgFilter, setPkgFilter] = useState<PackageFilter>("all");
  const [assignOpen, setAssignOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [schedulePage, setSchedulePage] = useState(1);
  const [schedulePageSize, setSchedulePageSize] = useState(12);
  const [focusedScheduleId, setFocusedScheduleId] = useState<string | null>(null);
  const appliedScheduleFocus = useRef<string | null>(null);
  const [attendancePage, setAttendancePage] = useState(1);
  const [attendancePageSize, setAttendancePageSize] = useState(12);

  const packages = useMemo(() => {
    const list = schoolData.packages.filter(
      (p) => p.student_id === (student?.id ?? studentId)
    );
    return [...list].sort((a, b) => {
      if (a.status === "active" && b.status !== "active") return -1;
      if (a.status !== "active" && b.status === "active") return 1;
      return b.created_at.localeCompare(a.created_at);
    });
  }, [schoolData.packages, student?.id, studentId]);

  const filteredPackages = useMemo(() => {
    if (pkgFilter === "active") {
      return packages.filter((p) => p.status === "active");
    }
    if (pkgFilter === "inactive") {
      return packages.filter((p) => p.status !== "active");
    }
    return packages;
  }, [packages, pkgFilter]);

  const activePackages = useMemo(
    () => packages.filter((p) => p.status === "active"),
    [packages]
  );

  const totalRemaining = useMemo(
    () => activePackages.reduce((acc, p) => acc + p.remaining_sessions, 0),
    [activePackages]
  );

  const totalSessions = useMemo(
    () => activePackages.reduce((acc, p) => acc + p.total_sessions, 0),
    [activePackages]
  );

  const packageBySchedule = useMemo(() => new Map(
    schoolData.enrollments
      .filter((enrollment) => enrollment.student_id === studentId && enrollment.status === "enrolled")
      .map((enrollment) => [enrollment.schedule_id, enrollment.student_package_id])
  ), [schoolData.enrollments, studentId]);

  const studentSchedules = useMemo(() => {
    return schoolData.schedules
      .filter((s) => packageBySchedule.has(s.id))
      .sort((a, b) => {
        const keyA = `${a.scheduled_date} ${a.start_time}`;
        const keyB = `${b.scheduled_date} ${b.start_time}`;
        return keyB.localeCompare(keyA);
      });
  }, [packageBySchedule, schoolData.schedules]);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.get("tab") === "schedules") {
      setActiveTab("schedules");
      setFocusedScheduleId(query.get("focus"));
    }
  }, [studentId]);

  useEffect(() => {
    if (!focusedScheduleId || appliedScheduleFocus.current === focusedScheduleId) return;
    const index = studentSchedules.findIndex((schedule) => schedule.id === focusedScheduleId);
    if (index === -1) return;
    appliedScheduleFocus.current = focusedScheduleId;
    setSchedulePage(Math.floor(index / schedulePageSize) + 1);
  }, [focusedScheduleId, schedulePageSize, studentSchedules]);

  const upcomingCount = useMemo(
    () => studentSchedules.filter((s) => s.status === "scheduled").length,
    [studentSchedules]
  );

  const studentAttendance = useMemo(
    () =>
      [
        ...schoolData.attendance.filter(
          (a) => a.student_id === (student?.id ?? studentId)
        ),
      ].sort((a, b) => b.checked_in_at.localeCompare(a.checked_in_at)),
    [schoolData.attendance, student?.id, studentId]
  );

  const attendedCount = useMemo(
    () =>
      studentAttendance.filter(
        (a) => a.status === "present" || a.status === "late"
      ).length,
    [studentAttendance]
  );

  const paginatedSchedules = useMemo(() => {
    const start = (schedulePage - 1) * schedulePageSize;
    return studentSchedules.slice(start, start + schedulePageSize);
  }, [studentSchedules, schedulePage, schedulePageSize]);

  const paginatedAttendance = useMemo(() => {
    const start = (attendancePage - 1) * attendancePageSize;
    return studentAttendance.slice(start, start + attendancePageSize);
  }, [studentAttendance, attendancePage, attendancePageSize]);

  const handleAssignPackage = async (data: {
    course_id: string;
    total_sessions: number;
    teacher_id?: string;
    start_time?: string;
    end_time?: string;
    room?: string;
    scheduled_dates: string[];
  }) => {
    if (!student) return;
    await createPackageWithSchedules({
      student_id: student.id,
      ...data,
    });
    await reload();
  };

  const handleEditStudent = async (data: {
    full_name: string;
    email: string;
    phone: string;
  }) => {
    if (!student) return;
    await updateUser(student.id, {
      ...data,
      role: "student",
      is_active: student.is_active,
    });
    await reload();
  };

  if (loading && schoolData.users.length === 0) {
    return <PageSkeleton variant="detail" />;
  }

  if (!student) {
    return (
      <div
        id="music-school-student-not-found"
        className="music-school-student-detail mx-auto max-w-4xl rounded-xl border border-[#1e2028] bg-[#111217] p-8 text-center"
      >
        <p id="music-school-student-detail-desc" className="music-school-student-detail__desc text-xs lg:text-sm text-[#9a9cae]">ไม่พบข้อมูลนักเรียน</p>
        <Link
          id="music-school-student-not-found-back"
          href="/students"
          className="music-school-student-detail__link mt-3 inline-flex items-center gap-1 text-xs lg:text-sm text-[#1b84ff] hover:underline"
        >
          <i id="music-school-student-detail-icon" className="music-school-student-detail__icon ri-arrow-left-line" />
          กลับหน้ารายชื่อนักเรียน
        </Link>
      </div>
    );
  }

  const profile = studentDetail?.profile;
  const genderLabels = { male: "ชาย", female: "หญิง", other: "อื่น ๆ", unspecified: "ไม่ระบุ" };
  const profileSections = [
    {
      title: "ข้อมูลส่วนตัวและการศึกษา",
      fields: [
        ["ชื่อผู้ใช้", student.username],
        ["ชื่อเล่น", profile?.nickname],
        ["วันเกิด", profile?.birth_date],
        ["เพศ", profile && genderLabels[profile.gender]],
        ["โรงเรียน", profile?.school_name],
        ["ระดับชั้น", profile?.grade_level],
        ["LINE ID", profile?.line_id],
      ],
    },
    {
      title: "ที่อยู่",
      fields: [
        ["รายละเอียดที่อยู่", profile?.address],
        ["แขวง / ตำบล", profile?.subdistrict],
        ["เขต / อำเภอ", profile?.district],
        ["จังหวัด", profile?.province],
        ["รหัสไปรษณีย์", profile?.postal_code],
      ],
    },
    {
      title: "ผู้ปกครองและการติดต่อฉุกเฉิน",
      fields: [
        ["ชื่อผู้ปกครอง", profile?.parent_name],
        ["ความสัมพันธ์", profile?.parent_relation],
        ["เบอร์โทรผู้ปกครอง", profile?.parent_phone],
      ],
    },
    {
      title: "ข้อมูลประกอบการเรียน",
      fields: [
        ["พื้นฐานดนตรีเดิม", profile?.musical_background],
        ["ข้อมูลสุขภาพ", profile?.medical_notes],
        ["หมายเหตุ", profile?.notes],
      ],
    },
  ];

  return (
    <div
      id="music-school-student-detail"
      className="music-school-student-detail mx-auto max-w-6xl space-y-5"
    >
      {/* Top Navigation & Quick Actions */}
      <div id="music-school-student-detail-box" className="music-school-student-detail__box flex flex-wrap items-center justify-between gap-3">
        <Link
          id="music-school-student-detail-back"
          href="/students"
          className="music-school-student-detail__link-2 inline-flex items-center gap-1.5 rounded-lg border border-[#1e2028] bg-[#111217] px-3 py-1.5 text-xs lg:text-sm font-normal text-[#9a9cae] transition hover:text-[#f5f5f5]"
        >
          <i id="music-school-student-detail-icon-2" className="music-school-student-detail__icon-2 ri-arrow-left-line text-xs lg:text-sm" aria-hidden="true" />
          กลับหน้ารายชื่อนักเรียน
        </Link>

        <div id="music-school-student-detail-box-2" className="music-school-student-detail__box-2 flex flex-wrap items-center gap-2">
          <Link
            id="music-school-student-edit-profile-btn"
            href={`/students/${student.id}/edit`}
            className="music-school-student-detail__link-3 inline-flex items-center gap-1.5 rounded-lg border border-[#1e2028] bg-[#111217] px-3 py-2 text-xs lg:text-sm font-normal text-[#f5f5f5] transition hover:bg-[#16181f]"
          >
            <i id="music-school-student-detail-icon-3" className="music-school-student-detail__icon-3 ri-edit-line text-xs lg:text-sm" aria-hidden="true" />
            แก้ไขข้อมูล
          </Link>

          <Link
            id="music-school-student-goto-schedules"
            href="/schedules"
            className="music-school-student-detail__link-4 inline-flex items-center gap-1.5 rounded-lg border border-[#1e2028] bg-[#111217] px-3 py-2 text-xs lg:text-sm font-normal text-[#f5f5f5] transition hover:bg-[#16181f]"
          >
            <i id="music-school-student-detail-icon-4" className="music-school-student-detail__icon-4 ri-calendar-event-line text-xs lg:text-sm" aria-hidden="true" />
            ไปหน้าตารางเรียน
          </Link>

          <Link
            id="music-school-student-assign-pkg-btn"
            href={`/students/${student.id}/packages/new`}
            className="music-school-student-detail__btn inline-flex items-center gap-1.5 rounded-lg bg-[#1b84ff] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#156fd8]"
          >
            <i id="music-school-student-detail-icon-5" className="music-school-student-detail__icon-5 ri-add-line text-base" aria-hidden="true" />
            เพิ่มแพ็กเกจเรียน
          </Link>
          <DeleteUserButton key={student.id} user={student} />
        </div>
      </div>

      {/* Student Profile Card */}
      <div
        id="music-school-student-profile-card"
        className="music-school-student-detail__box-3 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6"
      >
        <div id="music-school-student-detail-box-4" className="music-school-student-detail__box-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div id="music-school-student-detail-box-5" className="music-school-student-detail__box-5 flex items-center gap-4">
            <div id="music-school-student-detail-box-6" className="music-school-student-detail__box-6 flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1b84ff]/10 text-[#1b84ff]">
              {student.avatar_url ? (
                <img
                  src={student.avatar_url}
                  alt={student.full_name}
                  id="music-school-student-detail-img" className="music-school-student-detail__img h-full w-full object-cover"
                />
              ) : (
                <i id="music-school-student-detail-icon-6" className="music-school-student-detail__icon-6 ri-user-3-line text-2xl" aria-hidden="true" />
              )}
            </div>
            <div id="music-school-student-detail-box-7" className="music-school-student-detail__box-7 min-w-0">
              <div id="music-school-student-detail-box-8" className="music-school-student-detail__box-8 flex flex-wrap items-center gap-2.5">
                <h2 id="music-school-student-detail-heading" className="music-school-student-detail__heading text-xl font-normal text-[#f5f5f5]">
                  {student.full_name}
                </h2>
                <StatusBadge
                  id="music-school-student-detail-status"
                  value={student.is_active ? "active" : "inactive"}
                />
                {studentDetail?.profile?.tier && (
                  <TierBadge
                    id="music-school-student-detail-tier"
                    tier={studentDetail.profile.tier}
                  />
                )}
              </div>
              <div id="music-school-student-detail-box-9" className="music-school-student-detail__box-9 mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs lg:text-sm text-[#9a9cae]">
                {student.username && (
                  <span id="music-school-student-detail-text" className="music-school-student-detail__text inline-flex items-center gap-1.5 font-mono text-[#f5f5f5]">
                    <i id="music-school-student-detail-icon-7" className="music-school-student-detail__icon-7 ri-shield-user-line text-[#6b6e7f]" />
                    @{student.username}
                  </span>
                )}
                <span id="music-school-student-detail-text-2" className="music-school-student-detail__text-2 inline-flex items-center gap-1.5">
                  <i id="music-school-student-detail-icon-8" className="music-school-student-detail__icon-8 ri-mail-line text-[#6b6e7f]" />
                  {student.email}
                </span>
                <span id="music-school-student-detail-text-3" className="music-school-student-detail__text-3 inline-flex items-center gap-1.5">
                  <i id="music-school-student-detail-icon-9" className="music-school-student-detail__icon-9 ri-phone-line text-[#6b6e7f]" />
                  {student.phone || "-"}
                </span>
                <span id="music-school-student-detail-text-4" className="music-school-student-detail__text-4 inline-flex items-center gap-1.5">
                  <i id="music-school-student-detail-icon-10" className="music-school-student-detail__icon-10 ri-calendar-check-line text-[#6b6e7f]" />
                  สมัครเมื่อ {student.created_at.slice(0, 10)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Summary Stats */}
        <div id="music-school-student-detail-box-10" className="music-school-student-detail__box-10 mt-5 grid grid-cols-2 gap-3 border-t border-[#1e2028] pt-5 lg:grid-cols-4">
          <div
            id="music-school-student-stat-remaining"
            className="music-school-student-detail__box-11 rounded-lg bg-[#16181f] p-3.5"
          >
            <p id="music-school-student-detail-desc-2" className="music-school-student-detail__desc-2 text-xs lg:text-sm text-[#9a9cae]">สิทธิ์เรียนคงเหลือรวม</p>
            <p id="music-school-student-detail-desc-3" className="music-school-student-detail__desc-3 mt-1 text-lg font-normal text-[#f5f5f5]">
              {totalRemaining}
              {totalSessions > 0 ? ` / ${totalSessions} ครั้ง` : " ครั้ง"}
              {activePackages.length > 0 && totalRemaining === 0 ? (
                <span id="music-school-student-detail-text-5" className="music-school-student-detail__text-5 ml-1.5 text-xs lg:text-sm text-[#f8285a]">(หมดแล้ว)</span>
              ) : activePackages.length > 0 && totalRemaining <= 2 ? (
                <span id="music-school-student-detail-text-6" className="music-school-student-detail__text-6 ml-1.5 text-xs lg:text-sm text-[#d97706] dark:text-[#f6c000]">
                  (ใกล้หมด)
                </span>
              ) : null}
            </p>
          </div>

          <div
            id="music-school-student-stat-packages"
            className="music-school-student-detail__box-12 rounded-lg bg-[#16181f] p-3.5"
          >
            <p id="music-school-student-detail-desc-4" className="music-school-student-detail__desc-4 text-xs lg:text-sm text-[#9a9cae]">แพ็กเกจที่ใช้งานอยู่</p>
            <p id="music-school-student-detail-desc-5" className="music-school-student-detail__desc-5 mt-1 text-lg font-normal text-[#1b84ff]">
              {activePackages.length} แพ็กเกจ
            </p>
          </div>

          <div
            id="music-school-student-stat-upcoming"
            className="music-school-student-detail__box-13 rounded-lg bg-[#16181f] p-3.5"
          >
            <p id="music-school-student-detail-desc-6" className="music-school-student-detail__desc-6 text-xs lg:text-sm text-[#9a9cae]">คาบเรียนที่จองไว้</p>
            <p id="music-school-student-detail-desc-7" className="music-school-student-detail__desc-7 mt-1 text-lg font-normal text-[#f5f5f5]">
              {upcomingCount} คาบ
            </p>
          </div>

          <div
            id="music-school-student-stat-attended"
            className="music-school-student-detail__box-14 rounded-lg bg-[#16181f] p-3.5"
          >
            <p id="music-school-student-detail-desc-8" className="music-school-student-detail__desc-8 text-xs lg:text-sm text-[#9a9cae]">ประวัติเข้าเรียนแล้ว</p>
            <p id="music-school-student-detail-desc-9" className="music-school-student-detail__desc-9 mt-1 text-lg font-normal text-[#17c653]">
              {attendedCount} ครั้ง
            </p>
          </div>
        </div>

        <section
          id="music-school-student-profile-details"
          aria-labelledby="music-school-student-profile-heading"
          className="music-school-student-detail__section mt-5 space-y-4 border-t border-[#1e2028] pt-5"
        >
          <h3 id="music-school-student-profile-heading" className="music-school-student-detail__subheading text-base text-[#f5f5f5]">
            ข้อมูลนักเรียน
          </h3>
          {profileLoadFailed ? (
            <p role="status" id="music-school-student-detail-desc-10" className="music-school-student-detail__desc-10 text-xs lg:text-sm text-[#9a9cae]">โหลดข้อมูลโปรไฟล์ไม่สำเร็จ</p>
          ) : !studentDetail ? (
            <p role="status" id="music-school-student-detail-desc-11" className="music-school-student-detail__desc-11 text-xs lg:text-sm text-[#9a9cae]">กำลังโหลดข้อมูลโปรไฟล์…</p>
          ) : !profile ? (
            <p id="music-school-student-detail-desc-12" className="music-school-student-detail__desc-12 text-xs lg:text-sm text-[#9a9cae]">
              ยังไม่มีการบันทึกข้อมูลโปรไฟล์เพิ่มเติม{" "}
              <Link href={`/students/${student.id}/edit`} id="music-school-student-detail-link-5" className="music-school-student-detail__link-5 text-[#1b84ff] hover:underline">
                กรอกข้อมูลนักเรียน
              </Link>
            </p>
          ) : null}
          <div id="music-school-student-detail-box-15" className="music-school-student-detail__box-15 grid gap-4 md:grid-cols-2">
            {profileSections.map(({ title, fields }, _idx) => (
              <section key={title} id={`music-school-student-detail-section-2-${_idx}`} className="music-school-student-detail__section-2 rounded-lg bg-[#16181f] p-3.5">
                <h4 id={`music-school-student-detail-label-title-${_idx}`} className="music-school-student-detail__label-title mb-3 text-xs lg:text-sm text-[#f5f5f5]">{title}</h4>
                <dl id={`music-school-student-detail-dl-${_idx}`} className="music-school-student-detail__dl grid gap-3 sm:grid-cols-2">
                  {fields.map(([label, value], _idx1) => (
                    <div key={label} id={`music-school-student-detail-box-16-${_idx}-${_idx1}`} className="music-school-student-detail__box-16 min-w-0">
                      <dt id={`music-school-student-detail-dt-${_idx}-${_idx1}`} className="music-school-student-detail__dt text-xs lg:text-sm text-[#9a9cae]">{label}</dt>
                      <dd id={`music-school-student-detail-dd-${_idx}-${_idx1}`} className="music-school-student-detail__dd mt-1 whitespace-pre-wrap break-words text-xs lg:text-sm text-[#f5f5f5]">
                        {value?.trim() || (profileLoadFailed || !studentDetail ? "—" : "ยังไม่ระบุ")}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
        </section>
      </div>

      {/* Tab Switcher */}
      <div
        id="music-school-student-detail-tabs"
        className="music-school-student-detail__box-17 flex flex-wrap items-center gap-2 border-b border-[#1e2028] pb-3"
      >
        <button
          id="music-school-student-tab-packages"
          type="button"
          onClick={() => setActiveTab("packages")}
          className={`music-school-student-detail__btn-2 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs lg:text-sm font-normal transition ${
            activeTab === "packages"
              ? "bg-[#1b84ff] text-white"
              : "bg-[#111217] text-[#9a9cae] hover:bg-[#16181f] hover:text-[#f5f5f5]"
          }`}
        >
          <i id="music-school-student-detail-icon-11" className="music-school-student-detail__icon-11 ri-wallet-3-line text-xs lg:text-sm" />
          แพ็กเกจเรียน ({packages.length})
        </button>

        <button
          id="music-school-student-tab-schedules"
          type="button"
          onClick={() => setActiveTab("schedules")}
          className={`music-school-student-detail__btn-3 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs lg:text-sm font-normal transition ${
            activeTab === "schedules"
              ? "bg-[#1b84ff] text-white"
              : "bg-[#111217] text-[#9a9cae] hover:bg-[#16181f] hover:text-[#f5f5f5]"
          }`}
        >
          <i id="music-school-student-detail-icon-12" className="music-school-student-detail__icon-12 ri-calendar-2-line text-xs lg:text-sm" />
          ตารางเรียน ({studentSchedules.length})
        </button>

        <button
          id="music-school-student-tab-attendance"
          type="button"
          onClick={() => setActiveTab("attendance")}
          className={`music-school-student-detail__btn-4 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs lg:text-sm font-normal transition ${
            activeTab === "attendance"
              ? "bg-[#1b84ff] text-white"
              : "bg-[#111217] text-[#9a9cae] hover:bg-[#16181f] hover:text-[#f5f5f5]"
          }`}
        >
          <i id="music-school-student-detail-icon-13" className="music-school-student-detail__icon-13 ri-checkbox-circle-line text-xs lg:text-sm" />
          ประวัติเช็กชื่อ ({studentAttendance.length})
        </button>
      </div>

      {/* Tab 1: Packages */}
      {activeTab === "packages" && (
        <div
          id="music-school-student-packages-card"
          className="music-school-student-detail__box-18 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6"
        >
          <div id="music-school-student-detail-box-19" className="music-school-student-detail__box-19 flex flex-wrap items-center justify-between gap-3">
            <h3 id="music-school-student-detail-subheading-2" className="music-school-student-detail__subheading-2 text-base font-normal text-[#f5f5f5]">
              แพ็กเกจการเรียน ({filteredPackages.length})
            </h3>
            <div id="music-school-student-detail-box-20" className="music-school-student-detail__box-20 flex items-center gap-1.5">
              {(
                [
                  { key: "all", label: "ทั้งหมด" },
                  { key: "active", label: "ใช้งานอยู่" },
                  { key: "inactive", label: "หมด/ปิดแล้ว" },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  id={`music-school-student-pkg-filter-${item.key}`}
                  type="button"
                  onClick={() => setPkgFilter(item.key)}
                  className={`music-school-student-detail__btn-5 rounded-md px-2.5 py-1 text-xs lg:text-sm font-normal transition ${
                    pkgFilter === item.key
                      ? "bg-[#1b84ff] text-white"
                      : "bg-[#16181f] text-[#9a9cae] hover:text-[#f5f5f5]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {filteredPackages.length === 0 ? (
            <div id="music-school-student-detail-box-21" className="music-school-student-detail__box-21 mt-4 rounded-xl bg-[#16181f] p-8 text-center">
              <p id="music-school-student-detail-desc-13" className="music-school-student-detail__desc-13 text-xs lg:text-sm text-[#9a9cae]">
                ยังไม่มีแพ็กเกจเรียนในหมวดนี้
              </p>
              <Link
                id="music-school-student-detail-btn-6"
                href={`/students/${student.id}/packages/new`}
                className="music-school-student-detail__btn-6 mt-3 inline-flex items-center gap-1 rounded-lg bg-[#1b84ff] px-3 py-1.5 text-xs lg:text-sm font-normal text-white hover:bg-[#156fd8]"
              >
                <i id="music-school-student-detail-icon-14" className="music-school-student-detail__icon-14 ri-add-line" />
                เพิ่มแพ็กเกจเรียน
              </Link>
            </div>
          ) : (
            <div id="music-school-student-detail-box-22" className="music-school-student-detail__box-22 mt-4 grid gap-3 sm:grid-cols-2">
              {filteredPackages.map((pkg, _idx) => {
                const course = schoolData.courses.find(
                  (c) => c.id === pkg.course_id
                );
                const pct =
                  pkg.total_sessions > 0
                    ? Math.min(
                        100,
                        Math.round(
                          (pkg.remaining_sessions / pkg.total_sessions) * 100
                        )
                      )
                    : 0;

                return (
                  <div
                    key={pkg.id}
                    id={`music-school-student-pkg-${pkg.id}`}
                    className="music-school-student-detail__box-23 rounded-xl border border-[#1e2028] bg-[#16181f] p-4"
                  >
                    <div id={`music-school-student-detail-box-24-${_idx}`} className="music-school-student-detail__box-24 flex items-start justify-between gap-2">
                      <div id={`music-school-student-detail-box-25-${_idx}`} className="music-school-student-detail__box-25">
                        <p id={`music-school-student-detail-desc-14-${_idx}`} className="music-school-student-detail__desc-14 text-xs lg:text-sm font-normal text-[#f5f5f5]">
                          {course?.title ?? "คอร์สเรียน"}
                        </p>
                        <p id={`music-school-student-detail-desc-15-${_idx}`} className="music-school-student-detail__desc-15 mt-0.5 text-xs lg:text-sm text-[#9a9cae]">
                          {course?.instrument ?? "-"} •{" "}
                          {course?.duration_minutes ?? 60} นาที/ครั้ง
                        </p>
                      </div>
                      <StatusBadge
                        id={`music-school-student-pkg-badge-${pkg.id}`}
                        value={pkg.status}
                      />
                    </div>

                    <div id={`music-school-student-detail-box-26-${_idx}`} className="music-school-student-detail__box-26 mt-3 space-y-2 border-t border-[#1e2028] pt-3">
                      <div id={`music-school-student-detail-box-27-${_idx}`} className="music-school-student-detail__box-27 flex items-center justify-between text-xs lg:text-sm">
                        <span id={`music-school-student-detail-text-7-${_idx}`} className="music-school-student-detail__text-7 text-[#9a9cae]">จำนวนครั้งคงเหลือ</span>
                        <span id={`music-school-student-detail-text-8-${_idx}`} className="music-school-student-detail__text-8 font-normal text-[#f5f5f5]">
                          {pkg.remaining_sessions} / {pkg.total_sessions} ครั้ง
                          {pkg.remaining_sessions === 0 ? (
                            <span id={`music-school-student-detail-text-9-${_idx}`} className="music-school-student-detail__text-9 ml-1 text-[11px] text-[#f8285a]">
                              (หมดแล้ว)
                            </span>
                          ) : pkg.remaining_sessions <= 2 ? (
                            <span id={`music-school-student-detail-text-10-${_idx}`} className="music-school-student-detail__text-10 ml-1 text-[11px] text-[#d97706] dark:text-[#f6c000]">
                              (ใกล้หมด)
                            </span>
                          ) : null}
                        </span>
                      </div>

                      <PercentBar
                        id={`music-school-student-pkg-percent-${pkg.id}`}
                        percent={pct}
                      />

                      <Link
                        id={`music-school-student-pkg-edit-${pkg.id}`}
                        className="music-school-student-detail__pkg-edit inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#1e2028] px-2.5 text-xs lg:text-sm text-[#1b84ff] hover:bg-[#1b84ff]/10"
                        href={`/students/${student.id}/packages/${pkg.id}/edit`}
                      >
                        <i id={`music-school-student-pkg-edit-icon-${pkg.id}`} className="music-school-student-detail__pkg-edit-icon ri-calendar-check-line" aria-hidden="true" />
                        {pkg.status === "active" ? "แก้ไขตารางเรียนของแพ็กเกจ" : "ดูตารางเรียนของแพ็กเกจ"}
                      </Link>

                      <div id={`music-school-student-detail-box-28-${_idx}`} className="music-school-student-detail__box-28 flex items-center justify-between pt-1 text-[11px] text-[#6b6e7f]">
                        <span id={`music-school-student-detail-text-11-${_idx}`} className="music-school-student-detail__text-11">ซื้อเมื่อ {pkg.purchased_at.slice(0, 10)}</span>
                        {pkg.expires_at ? (
                          <span id={`music-school-student-detail-text-12-${_idx}`} className="music-school-student-detail__text-12">หมดอายุ {pkg.expires_at.slice(0, 10)}</span>
                        ) : (
                          <span id={`music-school-student-detail-text-13-${_idx}`} className="music-school-student-detail__text-13">ไม่จำกัดวันหมดอายุ</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Schedules */}
      {activeTab === "schedules" && (
        <div
          id="music-school-student-schedules-card"
          className="music-school-student-detail__box-29 space-y-4 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6"
        >
          <div id="music-school-student-detail-box-30" className="music-school-student-detail__box-30 flex flex-wrap items-center justify-between gap-2">
            <h3 id="music-school-student-detail-subheading-3" className="music-school-student-detail__subheading-3 text-base font-normal text-[#f5f5f5]">
              ตารางเรียนของนักเรียน ({studentSchedules.length})
            </h3>
            <Link
              href="/schedules"
              id="music-school-student-detail-link-6" className="music-school-student-detail__link-6 text-xs lg:text-sm text-[#1b84ff] hover:underline"
            >
              จัดการตารางเรียนทั้งหมด →
            </Link>
          </div>

          {studentSchedules.length === 0 ? (
            <p id="music-school-student-detail-desc-16" className="music-school-student-detail__desc-16 rounded-xl bg-[#16181f] p-8 text-center text-xs lg:text-sm text-[#9a9cae]">
              ยังไม่มีตารางเรียนที่จองไว้
            </p>
          ) : (
            <>
              <div id="music-school-student-detail-box-31" className="music-school-student-detail__box-31 overflow-x-auto">
                <table id="music-school-student-detail-table" className="music-school-student-detail__table w-full text-left text-xs lg:text-sm">
                  <thead id="music-school-student-detail-thead" className="music-school-student-detail__thead border-b border-[#1e2028] text-[#9a9cae]">
                    <tr id="music-school-student-detail-row" className="music-school-student-detail__row">
                      <th id="music-school-student-detail-th" className="music-school-student-detail__th py-2.5 pr-4">วันที่ / เวลา</th>
                      <th id="music-school-student-detail-th-2" className="music-school-student-detail__th-2 py-2.5 pr-4">คอร์สเรียน</th>
                      <th id="music-school-student-detail-th-3" className="music-school-student-detail__th-3 py-2.5 pr-4">ครูผู้สอน</th>
                      <th id="music-school-student-detail-th-4" className="music-school-student-detail__th-4 py-2.5 pr-4">ห้อง / รูปแบบ</th>
                      <th id="music-school-student-detail-th-5" className="music-school-student-detail__th-5 py-2.5 pr-4">สถานะ</th>
                      <th id="music-school-student-detail-th-6" className="music-school-student-detail__th-6 py-2.5 text-right">จัดการวันเรียน</th>
                    </tr>
                  </thead>
                  <tbody id="music-school-student-detail-tbody" className="music-school-student-detail__tbody divide-y divide-[#1e2028]">
                    {paginatedSchedules.map((sch, _idx) => {
                      const course = schoolData.courses.find(
                        (c) => c.id === sch.course_id
                      );
                      const teacher = schoolData.users.find(
                        (u) => u.id === sch.teacher_id
                      );
                      const packageId = packageBySchedule.get(sch.id);
                      const linkedPackage = packages.find((item) => item.id === packageId);
                      const packageCourse = linkedPackage && linkedPackage.course_id !== sch.course_id
                        ? schoolData.courses.find((item) => item.id === linkedPackage.course_id)
                        : undefined;
                      const canEditDate = sch.status === "scheduled" && linkedPackage?.status === "active"
                        && !schoolData.attendance.some((entry) => entry.schedule_id === sch.id)
                        && !schoolData.lesson_logs.some((entry) => entry.schedule_id === sch.id);
                      return (
                        <tr
                          key={sch.id}
                          id={`music-school-student-detail-row-2-${_idx}`} className={`music-school-student-detail__row-2 transition hover:bg-[#16181f]/50 ${sch.id === focusedScheduleId ? "bg-[#1b84ff]/10" : ""}`}
                        >
                          <td id={`music-school-student-detail-cell-${_idx}`} className="music-school-student-detail__cell py-3 pr-4 whitespace-nowrap text-[#f5f5f5]">
                            <span id={`music-school-student-detail-text-14-${_idx}`} className="music-school-student-detail__text-14 font-mono">
                              {sch.scheduled_date}
                            </span>{" "}
                            <span id={`music-school-student-detail-text-15-${_idx}`} className="music-school-student-detail__text-15 text-[#9a9cae]">
                              • {sch.start_time}–{sch.end_time}
                            </span>
                          </td>
                          <td id={`music-school-student-detail-cell-2-${_idx}`} className="music-school-student-detail__cell-2 py-3 pr-4 text-[#f5f5f5]">
                            {sch.class_type === "group"
                              ? sch.title || course?.title || "-"
                              : course?.title || "-"}
                            {packageCourse && (
                              <p id={`music-school-student-detail-linked-package-${sch.id}`} className="music-school-student-detail__linked-package mt-1 text-[11px] text-[#9a9cae]">
                                แพ็กเกจที่ผูกไว้: {packageCourse.title}
                              </p>
                            )}
                          </td>
                          <td id={`music-school-student-detail-cell-3-${_idx}`} className="music-school-student-detail__cell-3 py-3 pr-4 text-[#9a9cae]">
                            {teacher?.full_name || "-"}
                          </td>
                          <td id={`music-school-student-detail-cell-4-${_idx}`} className="music-school-student-detail__cell-4 py-3 pr-4 text-[#9a9cae]">
                            {sch.room || "-"} •{" "}
                            {sch.class_type === "group" ? "กลุ่ม" : "เดี่ยว"}
                          </td>
                          <td id={`music-school-student-detail-cell-5-${_idx}`} className="music-school-student-detail__cell-5 py-3 pr-4">
                            <StatusBadge
                              id={`music-school-student-sch-${sch.id}`}
                              value={sch.status}
                            />
                          </td>
                          <td id={`music-school-student-detail-cell-6-${_idx}`} className="music-school-student-detail__cell-6 space-x-2 whitespace-nowrap py-3 text-right">
                            {canEditDate && linkedPackage && (
                              <Link
                                id={`music-school-student-detail-edit-date-${sch.id}`}
                                className="music-school-student-detail__edit-date inline-flex rounded-md border border-[#1e2028] px-2.5 py-1 text-[11px] text-[#1b84ff] hover:bg-[#1b84ff]/10"
                                href={`/students/${student.id}/packages/${linkedPackage.id}/edit?lesson=${sch.id}`}
                              >
                                {sch.class_type === "group" ? "เลื่อนวันคาบกลุ่ม" : "แก้ไขวันเรียน"}
                              </Link>
                            )}
                            <Link
                              href={`/schedules/day/${sch.scheduled_date}`}
                              id={`music-school-student-detail-link-7-${_idx}`} className="music-school-student-detail__link-7 inline-flex items-center gap-1 rounded-md bg-[#1b84ff] px-2.5 py-1 text-[11px] font-normal text-white transition hover:bg-[#156fd8]"
                            >
                              ดูตารางวันนั้น
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <Pagination
                idPrefix="music-school-student-schedules"
                currentPage={schedulePage}
                totalItems={studentSchedules.length}
                pageSize={schedulePageSize}
                onPageChange={setSchedulePage}
                onPageSizeChange={(size) => {
                  setSchedulePageSize(size);
                  setSchedulePage(1);
                }}
              />
            </>
          )}
        </div>
      )}

      {/* Tab 3: Attendance History */}
      {activeTab === "attendance" && (
        <div
          id="music-school-student-attendance-card"
          className="music-school-student-detail__box-32 space-y-4 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6"
        >
          <h3 id="music-school-student-detail-subheading-4" className="music-school-student-detail__subheading-4 text-base font-normal text-[#f5f5f5]">
            ประวัติการเช็กชื่อ ({studentAttendance.length})
          </h3>

          {studentAttendance.length === 0 ? (
            <p id="music-school-student-detail-desc-17" className="music-school-student-detail__desc-17 rounded-xl bg-[#16181f] p-8 text-center text-xs lg:text-sm text-[#9a9cae]">
              ยังไม่มีประวัติการเช็กชื่อ
            </p>
          ) : (
            <>
              <div id="music-school-student-detail-box-33" className="music-school-student-detail__box-33 overflow-x-auto">
                <table id="music-school-student-detail-table-2" className="music-school-student-detail__table-2 w-full text-left text-xs lg:text-sm">
                  <thead id="music-school-student-detail-thead-2" className="music-school-student-detail__thead-2 border-b border-[#1e2028] text-[#9a9cae]">
                    <tr id="music-school-student-detail-row-3" className="music-school-student-detail__row-3">
                      <th id="music-school-student-detail-th-7" className="music-school-student-detail__th-7 py-2.5 pr-4">วันที่เช็กชื่อ</th>
                      <th id="music-school-student-detail-th-8" className="music-school-student-detail__th-8 py-2.5 pr-4">คอร์ส / ครู</th>
                      <th id="music-school-student-detail-th-9" className="music-school-student-detail__th-9 py-2.5 pr-4">สถานะ</th>
                      <th id="music-school-student-detail-th-10" className="music-school-student-detail__th-10 py-2.5 pr-4">หักครั้งเรียน</th>
                      <th id="music-school-student-detail-th-11" className="music-school-student-detail__th-11 py-2.5">หมายเหตุ</th>
                    </tr>
                  </thead>
                  <tbody id="music-school-student-detail-tbody-2" className="music-school-student-detail__tbody-2 divide-y divide-[#1e2028]">
                    {paginatedAttendance.map((att, _idx) => {
                      const sch = schoolData.schedules.find(
                        (s) => s.id === att.schedule_id
                      );
                      const course = sch
                        ? schoolData.courses.find((c) => c.id === sch.course_id)
                        : undefined;
                      const teacher = schoolData.users.find(
                        (u) => u.id === att.teacher_id
                      );

                      return (
                        <tr
                          key={att.id}
                          id={`music-school-student-detail-row-4-${_idx}`} className="music-school-student-detail__row-4 transition hover:bg-[#16181f]/50"
                        >
                          <td id={`music-school-student-detail-cell-7-${_idx}`} className="music-school-student-detail__cell-7 py-3 pr-4 whitespace-nowrap font-mono text-[#9a9cae]">
                            {att.checked_in_at.slice(0, 10)}
                          </td>
                          <td id={`music-school-student-detail-cell-8-${_idx}`} className="music-school-student-detail__cell-8 py-3 pr-4">
                            <p id={`music-school-student-detail-desc-18-${_idx}`} className="music-school-student-detail__desc-18 text-[#f5f5f5]">
                              {course?.title || sch?.title || "คลาสเรียน"}
                            </p>
                            <p id={`music-school-student-detail-desc-19-${_idx}`} className="music-school-student-detail__desc-19 text-[11px] text-[#9a9cae]">
                              {teacher?.full_name || "-"}
                            </p>
                          </td>
                          <td id={`music-school-student-detail-cell-9-${_idx}`} className="music-school-student-detail__cell-9 py-3 pr-4">
                            <StatusBadge
                              id={`music-school-student-att-${att.id}`}
                              value={att.status}
                            />
                          </td>
                          <td id={`music-school-student-detail-cell-10-${_idx}`} className="music-school-student-detail__cell-10 py-3 pr-4 text-[#f5f5f5]">
                            {att.session_deducted ? "หัก 1 ครั้ง" : "ไม่หัก"}
                          </td>
                          <td id={`music-school-student-detail-cell-11-${_idx}`} className="music-school-student-detail__cell-11 py-3 text-[#9a9cae]">
                            {att.remarks || "-"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <Pagination
                idPrefix="music-school-student-attendance"
                currentPage={attendancePage}
                totalItems={studentAttendance.length}
                pageSize={attendancePageSize}
                onPageChange={setAttendancePage}
                onPageSizeChange={(size) => {
                  setAttendancePageSize(size);
                  setAttendancePage(1);
                }}
              />
            </>
          )}
        </div>
      )}

      <PackageAssignModal
        open={assignOpen}
        studentId={student.id}
        courses={schoolData.courses}
        teachers={schoolData.users.filter(
          (u) => u.role === "teacher" && u.is_active
        )}
        rooms={schoolData.rooms}
        schedules={schoolData.schedules}
        enrollments={schoolData.enrollments}
        onClose={() => setAssignOpen(false)}
        onSubmit={handleAssignPackage}
      />

      <StudentFormModal
        open={editOpen}
        initialData={student}
        onClose={() => setEditOpen(false)}
        onSubmit={handleEditStudent}
      />
    </div>
  );
}
