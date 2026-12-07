"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import DeleteUserButton from "@/components/DeleteUserButton";
import PageSkeleton from "@/components/PageSkeleton";
import Pagination from "@/components/Pagination";
import StatusBadge from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { teacherProfileSections } from "@/components/teachers/profile-fields";
import { useTeacherProfile } from "@/components/teachers/useTeacherProfile";
import { useSchoolData } from "@/hooks/useSchoolData";
import { getApiBaseUrl } from "@/lib/api";

const tabs = [
  { id: "overview", label: "ภาพรวม", icon: "ri-layout-grid-line" },
  { id: "profile", label: "ข้อมูลครู", icon: "ri-profile-line" },
  { id: "activity", label: "นักเรียนและประวัติการสอน", icon: "ri-book-open-line" },
] as const;

const panelStyle = "min-w-0 rounded-2xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6";
const actionStyle = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3.5 text-xs lg:text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b84ff]";
const staffOnlyFields = new Set(["notes", "employment_type", "coordinator"]);
const bangkokDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" });
const thaiDate = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeZone: "Asia/Bangkok" });
const thaiDay = new Intl.DateTimeFormat("th-TH", { day: "numeric", timeZone: "Asia/Bangkok" });
const thaiMonth = new Intl.DateTimeFormat("th-TH", { month: "short", timeZone: "Asia/Bangkok" });

function externalLink(value?: string) {
  return value && /^https?:\/\//i.test(value) ? value : undefined;
}

export default function TeacherDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useSchoolData();
  const result = useTeacherProfile(id);
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]["id"]>("overview");
  const [studentSearch, setStudentSearch] = useState("");
  const [studentPage, setStudentPage] = useState(1);
  const [studentPageSize, setStudentPageSize] = useState(6);
  const teacher = result?.record?.user ?? data.users.find((item) => item.id === id && item.role === "teacher");
  const schedules = useMemo(
    () => data.schedules.filter((item) => item.teacher_id === id && item.status !== "cancelled"),
    [data.schedules, id]
  );
  const { students, studentScheduleCounts, studentRemainingSessions } = useMemo(() => {
    const scheduleIDs = new Set(schedules.map((item) => item.id));
    const teacherEnrollments = data.enrollments.filter(
      (item) => scheduleIDs.has(item.schedule_id) && item.status === "enrolled"
    );
    const studentIDs = new Set(teacherEnrollments.map((item) => item.student_id));
    const scheduleCounts = new Map<string, number>();
    for (const enrollment of teacherEnrollments) {
      scheduleCounts.set(
        enrollment.student_id,
        (scheduleCounts.get(enrollment.student_id) ?? 0) + 1
      );
    }
    const remainingSessions = new Map<string, number>();
    for (const pkg of data.packages) {
      if (pkg.status === "active" && studentIDs.has(pkg.student_id)) {
        remainingSessions.set(
          pkg.student_id,
          (remainingSessions.get(pkg.student_id) ?? 0) + pkg.remaining_sessions
        );
      }
    }
    const studentList = data.users.filter(
      (item) => item.role === "student" && studentIDs.has(item.id)
    );
    return {
      students: studentList,
      studentScheduleCounts: scheduleCounts,
      studentRemainingSessions: remainingSessions,
    };
  }, [schedules, data.enrollments, data.packages, data.users]);
  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    const list = q
      ? students.filter((s) =>
          `${s.full_name} ${s.email} ${s.phone ?? ""}`.toLowerCase().includes(q)
        )
      : students;
    return [...list].sort((a, b) => a.full_name.localeCompare(b.full_name, "th"));
  }, [students, studentSearch]);
  const studentTotalPages = Math.max(1, Math.ceil(filteredStudents.length / studentPageSize));
  const safeStudentPage = Math.min(studentPage, studentTotalPages);
  const paginatedStudents = useMemo(() => {
    const start = (safeStudentPage - 1) * studentPageSize;
    return filteredStudents.slice(start, start + studentPageSize);
  }, [filteredStudents, safeStudentPage, studentPageSize]);

  if (loading && !teacher) return <PageSkeleton variant="detail" />;
  if (!teacher) return (
    <div id="music-school-teachers-detail-unavailable" className={"music-school-teachers-detail__unavailable mx-auto max-w-xl " + panelStyle}>
      <h1 id="music-school-teachers-detail-unavailable-title" className="music-school-teachers-detail__unavailable-title text-xl text-[#f5f5f5]">
        {error ? "โหลดข้อมูลครูไม่สำเร็จ" : "ไม่พบครูผู้สอน"}
      </h1>
      <Link id="music-school-teachers-detail-unavailable-back" className="music-school-teachers-detail__unavailable-back mt-4 inline-block text-xs lg:text-sm text-[#1b84ff] hover:underline" href="/teachers">
        กลับหน้ารายชื่อครู
      </Link>
    </div>
  );

  const profile = result?.record?.profile;
  const canEdit = result?.record?.can_edit;
  const editHref = "/teachers/" + id + "/edit";
  const lessons = data.lesson_logs.filter((item) => item.teacher_id === id);
  const today = bangkokDate.format(new Date());
  const upcoming = schedules.filter((item) => item.scheduled_date >= today && item.status === "scheduled")
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date) || a.start_time.localeCompare(b.start_time));
  const latestLessons = [...lessons].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);
  const courseTitles = new Map(data.courses.map((item) => [item.id, item.title]));
  const studentNames = new Map(students.map((item) => [item.id, item.full_name]));
  const certificates = profile?.certificate_images ?? [];
  const stats = [
    { id: "upcoming", label: "คาบสอนถัดไป", value: upcoming.length, icon: "ri-calendar-event-line", color: "bg-[#1b84ff]/10 text-[#1b84ff]" },
    { id: "students", label: "นักเรียนที่มีคาบกับครู", value: students.length, icon: "ri-group-line", color: "bg-violet-500/10 text-violet-700 dark:text-violet-300" },
    { id: "lessons", label: "บันทึกผลการเรียน", value: lessons.length, icon: "ri-file-list-3-line", color: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
  ];
  const contactRows = [
    { id: "phone", label: "เบอร์โทรหลัก", value: teacher.phone, icon: "ri-phone-line", href: teacher.phone ? "tel:" + teacher.phone : undefined },
    { id: "email", label: "อีเมล", value: teacher.email, icon: "ri-mail-line", href: "mailto:" + teacher.email },
    { id: "line", label: "LINE ID", value: profile?.line_id, icon: "ri-chat-3-line", href: externalLink(profile?.line_url) },
    { id: "branch", label: "สาขาประจำ", value: profile?.branch, icon: "ri-map-pin-line" },
    { id: "joined", label: "วันที่เพิ่มในระบบ", value: thaiDate.format(new Date(teacher.created_at)), icon: "ri-calendar-line" },
  ];

  return (
    <div id="music-school-teacher-detail" className="music-school-teachers-detail mx-auto max-w-7xl space-y-4 sm:space-y-5">
      <Link id="music-school-teachers-detail-link" className="music-school-teachers-detail__link inline-flex items-center gap-2 text-xs lg:text-sm text-[#9a9cae] hover:text-[#1b84ff]" href="/teachers">
        <i id="music-school-teachers-detail-back-icon" className="music-school-teachers-detail__back-icon ri-arrow-left-line" aria-hidden="true" />
        รายชื่อครูผู้สอน
      </Link>

      <header id="music-school-teachers-detail-hero" className="music-school-teachers-detail__hero rounded-2xl border border-[#1e2028] border-l-[3px] border-l-sky-500 bg-[#111217]">
        <div id="music-school-teachers-detail-identity" className="music-school-teachers-detail__identity flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-center md:justify-between">
          <div id="music-school-teachers-detail-person" className="music-school-teachers-detail__person flex min-w-0 items-center gap-3.5 sm:gap-4">
            <div id="music-school-teachers-detail-portrait" className="music-school-teachers-detail__portrait grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-[#16181f] text-2xl text-[#1b84ff] ring-2 ring-[#1b84ff]/20 sm:h-[4.5rem] sm:w-[4.5rem]">
              {teacher.avatar_url ? (
                <img id="music-school-teachers-detail-img" className="music-school-teachers-detail__img h-full w-full object-cover" src={teacher.avatar_url} alt="" width={96} height={96} />
              ) : (
                <i id="music-school-teachers-detail-portrait-icon" className="music-school-teachers-detail__portrait-icon ri-user-star-line" aria-hidden="true" />
              )}
            </div>
            <div id="music-school-teachers-detail-identity-text" className="music-school-teachers-detail__identity-text min-w-0">
              <h1 id="music-school-teachers-detail-title" className="music-school-teachers-detail__title break-words text-[1.45rem] leading-tight text-[#f5f5f5] sm:text-[1.75rem]">{teacher.full_name}</h1>
              <div id="music-school-teachers-detail-status-row" className="music-school-teachers-detail__status-row mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <p id="music-school-teachers-detail-specialty" className="music-school-teachers-detail__specialty break-words text-xs lg:text-sm text-[#9a9cae]">
                  {teacher.specialty || "ครูผู้สอน"}{profile?.nickname ? " · " + profile.nickname : ""}
                </p>
                <StatusBadge id="music-school-teacher-detail-status" value={teacher.is_active ? "active" : "inactive"} />
                {profile?.not_accepting_students && (
                  <span id="music-school-teachers-detail-intake-status" className="music-school-teachers-detail__intake-status rounded-full bg-amber-500/10 px-2 py-1 text-xs lg:text-sm text-amber-700 dark:text-amber-300">พักรับนักเรียนใหม่</span>
                )}
              </div>
            </div>
          </div>
          {canEdit && (
            <div id="music-school-teachers-detail-actions" className="music-school-teachers-detail__actions flex shrink-0 flex-wrap items-center gap-2 border-t border-[#1e2028] pt-3 md:border-0 md:pt-0">
              <Link id="music-school-teachers-detail-link-2" className={"music-school-teachers-detail__link-2 bg-blue-600 text-white hover:bg-blue-700 " + actionStyle} href={editHref}>
                <i id="music-school-teachers-detail-edit-icon" className="music-school-teachers-detail__edit-icon ri-edit-line" aria-hidden="true" />
                แก้ไขข้อมูล
              </Link>
              <DeleteUserButton key={teacher.id} user={teacher} />
            </div>
          )}
        </div>

      </header>

      {!result && <p id="music-school-teachers-detail-loading" className="music-school-teachers-detail__loading text-xs lg:text-sm text-[#9a9cae]" role="status">กำลังโหลดโปรไฟล์ครู…</p>}
      {result?.error && (
        <p id="music-school-teachers-detail-error" className="music-school-teachers-detail__error text-xs lg:text-sm text-[#9a9cae]" role="status">
          {result.error} {result.status === 401 && <Link id="music-school-teachers-detail-login" className="music-school-teachers-detail__login text-[#1b84ff] hover:underline" href="/login">เข้าสู่ระบบ</Link>}
        </p>
      )}

      {result?.record && (
        <>
          <nav id="music-school-teachers-detail-sections" className="music-school-teachers-detail__sections grid w-full grid-cols-[auto_auto_minmax(0,1fr)] gap-1 rounded-xl border border-[#1e2028] bg-[#16181f] p-1 sm:inline-flex sm:w-fit" aria-label="มุมมองข้อมูลครู">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                id={`music-school-teachers-detail-tab-${tab.id}`}
                className={`music-school-teachers-detail__tab inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-center text-xs lg:text-sm focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1b84ff] sm:gap-2 sm:px-4 sm:text-sm ${activeTab === tab.id ? "bg-[#111217] text-[#1b84ff] shadow-sm ring-1 ring-inset ring-[#1b84ff]/25" : "text-[#9a9cae] hover:bg-[#111217] hover:text-[#f5f5f5]"}`}
                type="button"
                aria-pressed={activeTab === tab.id}
                aria-controls={`music-school-teachers-detail-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <i id={`music-school-teachers-detail-tab-icon-${tab.id}`} className={`music-school-teachers-detail__tab-icon ${tab.icon} shrink-0`} aria-hidden="true" />
                {tab.label}
              </button>
            ))}
          </nav>

          <div id="music-school-teachers-detail-panel-overview" className="music-school-teachers-detail__panel-overview space-y-4" hidden={activeTab !== "overview"}>
            <dl id="music-school-teachers-detail-stats" className="music-school-teachers-detail__stats grid grid-cols-3 gap-2 sm:gap-4">
              {stats.map((stat) => (
                <div key={stat.id} id={`music-school-teachers-detail-stat-${stat.id}`} className="music-school-teachers-detail__stat relative flex min-w-0 flex-col rounded-xl border border-[#1e2028] bg-[#111217] px-3 pb-3 pt-2.5 sm:p-4">
                  <dt id={`music-school-teachers-detail-stat-label-${stat.id}`} className="music-school-teachers-detail__stat-label order-2 text-xs lg:text-sm leading-snug text-[#9a9cae]">
                    <i id={`music-school-teachers-detail-stat-icon-${stat.id}`} className={`music-school-teachers-detail__stat-icon ${stat.icon} ${stat.color} absolute right-3 top-2.5 grid h-6 w-6 place-items-center rounded-md text-xs lg:text-sm sm:right-4 sm:top-4 sm:h-8 sm:w-8 sm:text-base`} aria-hidden="true" />
                    {stat.label}
                  </dt>
                  <dd id={`music-school-teachers-detail-stat-value-${stat.id}`} className="music-school-teachers-detail__stat-value mb-1 pr-7 text-xl tabular-nums leading-none text-[#f5f5f5] sm:text-[1.7rem]">{loading ? "—" : stat.value}</dd>
                </div>
              ))}
            </dl>
            <div id="music-school-teachers-detail-overview-grid" className="music-school-teachers-detail__overview-grid grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <section id="music-school-teachers-detail-schedule" className={"music-school-teachers-detail__schedule " + panelStyle}>
                <h2 id="music-school-teachers-detail-schedule-title" className="music-school-teachers-detail__schedule-title mb-4 text-lg text-[#f5f5f5]">ตารางสอนถัดไป</h2>
                {upcoming.length ? (
                  <ul id="music-school-teachers-detail-schedule-list" className="music-school-teachers-detail__schedule-list divide-y divide-[#1e2028]">
                    {upcoming.slice(0, 5).map((item, index) => {
                      const date = new Date(item.scheduled_date + "T00:00:00+07:00");
                      const isNext = index === 0;
                      return (
                        <li key={item.id} id={`music-school-teachers-detail-schedule-item-${item.id}`} className="music-school-teachers-detail__schedule-item py-2 first:pt-0 last:pb-0">
                          <Link id={`music-school-teachers-detail-schedule-link-${item.id}`} className={`music-school-teachers-detail__schedule-link group flex items-center gap-3 rounded-xl focus-visible:outline focus-visible:outline-[#1b84ff] ${isNext ? "border border-[#1b84ff]/30 bg-sky-500/10 p-3 sm:p-4" : "px-1 py-1 hover:bg-[#16181f]"}`} href={"/schedules/day/" + item.scheduled_date}>
                            <time id={`music-school-teachers-detail-schedule-date-${item.id}`} className={`music-school-teachers-detail__schedule-date flex w-12 shrink-0 flex-col items-center rounded-lg py-2 text-xs lg:text-sm ${isNext ? "bg-blue-600 text-white sm:w-14 sm:py-3" : "bg-[#16181f] text-[#9a9cae]"}`} dateTime={item.scheduled_date}>
                              <span id={`music-school-teachers-detail-schedule-day-${item.id}`} className="music-school-teachers-detail__schedule-day text-xl tabular-nums leading-none">{thaiDay.format(date)}</span>
                              {thaiMonth.format(date)}
                            </time>
                            <div id={`music-school-teachers-detail-schedule-text-${item.id}`} className="music-school-teachers-detail__schedule-text min-w-0 flex-1">
                              <p id={`music-school-teachers-detail-schedule-name-${item.id}`} className={`music-school-teachers-detail__schedule-name break-words text-[#f5f5f5] group-hover:text-[#1b84ff] ${isNext ? "text-base" : "text-xs lg:text-sm"}`}>{item.title || courseTitles.get(item.course_id) || "คาบสอน"}</p>
                              <p id={`music-school-teachers-detail-schedule-meta-${item.id}`} className="music-school-teachers-detail__schedule-meta mt-1 text-xs lg:text-sm text-[#9a9cae]">{item.start_time}–{item.end_time}{item.room ? " · " + item.room : ""}</p>
                            </div>
                            <i id={`music-school-teachers-detail-schedule-arrow-${item.id}`} className="music-school-teachers-detail__schedule-arrow ri-arrow-right-s-line shrink-0 text-[#9a9cae] group-hover:text-[#1b84ff]" aria-hidden="true" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : <p id="music-school-teachers-detail-no-schedules" className="music-school-teachers-detail__no-schedules rounded-xl bg-[#16181f] p-4 text-xs lg:text-sm text-[#9a9cae]">ยังไม่มีคาบสอนถัดไป</p>}
              </section>

              <section id="music-school-teachers-detail-contacts" className={"music-school-teachers-detail__contacts " + panelStyle}>
                <h2 id="music-school-teachers-detail-contacts-title" className="music-school-teachers-detail__contacts-title mb-4 text-lg text-[#f5f5f5]">ช่องทางติดต่อ</h2>
                <dl id="music-school-teachers-detail-contacts-list" className="music-school-teachers-detail__contacts-list divide-y divide-[#1e2028] rounded-xl bg-[#16181f] px-3">
                  {contactRows.map((row) => (
                    <div key={row.id} id={`music-school-teachers-detail-contact-${row.id}`} className="music-school-teachers-detail__contact relative min-h-12 py-2 pl-10">
                      <dt id={`music-school-teachers-detail-contact-label-${row.id}`} className="music-school-teachers-detail__contact-label text-xs lg:text-sm text-[#9a9cae]">
                        <i id={`music-school-teachers-detail-contact-icon-${row.id}`} className={`music-school-teachers-detail__contact-icon ${row.icon} absolute left-0 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg bg-[#111217] text-[#1b84ff]`} aria-hidden="true" />
                        {row.label}
                      </dt>
                      <dd id={`music-school-teachers-detail-contact-value-${row.id}`} className="music-school-teachers-detail__contact-value break-words text-xs lg:text-sm text-[#f5f5f5]">
                        {row.href ? <a id={`music-school-teachers-detail-contact-link-${row.id}`} className="music-school-teachers-detail__contact-link hover:text-[#1b84ff] hover:underline" href={row.href} target={row.id === "line" ? "_blank" : undefined} rel={row.id === "line" ? "noopener noreferrer" : undefined}>{row.value || "เปิด LINE"}</a> : row.value || "ยังไม่ระบุ"}
                      </dd>
                    </div>
                  ))}
                </dl>
                <button id="music-school-teachers-detail-more-contacts" className="music-school-teachers-detail__more-contacts mt-3 flex min-h-10 w-full items-center justify-between gap-3 rounded-lg border border-[#1e2028] px-3 text-left text-xs lg:text-sm text-[#1b84ff] hover:bg-[#16181f]" type="button" onClick={() => { setActiveTab("profile"); document.getElementById("music-school-teachers-detail-tab-profile")?.focus(); }}>
                  ดูที่อยู่และช่องทางติดต่อทั้งหมด
                  <i id="music-school-teachers-detail-more-contacts-icon" className="music-school-teachers-detail__more-contacts-icon ri-arrow-right-line shrink-0" aria-hidden="true" />
                </button>
              </section>
            </div>
          </div>

          <div id="music-school-teachers-detail-panel-profile" className="music-school-teachers-detail__panel-profile space-y-4" hidden={activeTab !== "profile"}>
            {!profile && (
              <p id="music-school-teachers-detail-empty-profile" className="music-school-teachers-detail__empty-profile rounded-xl border border-dashed border-[#1e2028] bg-[#111217] p-4 text-xs lg:text-sm text-[#9a9cae]">
                ยังไม่มีการบันทึกโปรไฟล์เพิ่มเติม
                {canEdit && <> · <Link id="music-school-teachers-detail-fill-profile" className="music-school-teachers-detail__fill-profile text-[#1b84ff] hover:underline" href={editHref}>กรอกข้อมูลครู</Link></>}
              </p>
            )}
            <div id="music-school-teachers-detail-profile-grid" className="music-school-teachers-detail__profile-grid grid items-start gap-4 lg:grid-cols-2">
              {teacherProfileSections.map(({ title, fields }) => {
                const sectionKey = fields[0][0];
                return (
                  <section key={title} id={`music-school-teachers-detail-section-${sectionKey}`} className={"music-school-teachers-detail__section " + panelStyle}>
                    <h2 id={`music-school-teachers-detail-section-title-${sectionKey}`} className="music-school-teachers-detail__section-title mb-4 border-b border-[#1e2028] pb-3 text-base text-[#f5f5f5]">{title}</h2>
                    <dl id={`music-school-teachers-detail-fields-${sectionKey}`} className="music-school-teachers-detail__fields grid gap-2.5 sm:grid-cols-2">
                      {fields.filter(([name]) => canEdit || !staffOnlyFields.has(name)).map(([name, label, type]) => {
                        const value = profile?.[name];
                        const href = type === "url" ? externalLink(value)
                          : value && type === "tel" ? "tel:" + value
                          : value && type === "email" ? "mailto:" + value : undefined;
                        return (
                          <div key={name} id={`music-school-teachers-detail-field-${name}`} className={`music-school-teachers-detail__field min-w-0 rounded-lg bg-[#16181f] px-3 py-2.5 ${type === "textarea" ? "sm:col-span-2" : ""}`}>
                            <dt id={`music-school-teachers-detail-label-${name}`} className="music-school-teachers-detail__label text-xs lg:text-sm text-[#9a9cae]">{label}</dt>
                            <dd id={`music-school-teachers-detail-value-${name}`} className="music-school-teachers-detail__value mt-1 whitespace-pre-wrap break-words text-xs lg:text-sm text-[#f5f5f5]">
                              {href ? <a id={`music-school-teachers-detail-field-link-${name}`} className="music-school-teachers-detail__field-link text-[#1b84ff] hover:underline" href={href} target={type === "url" ? "_blank" : undefined} rel={type === "url" ? "noopener noreferrer" : undefined}>{value}</a> : value || "ยังไม่ระบุ"}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  </section>
                );
              })}
            </div>
            {certificates.length > 0 && (
              <section id="music-school-teachers-detail-certificates" className={"music-school-teachers-detail__certificates " + panelStyle}>
                <h2 id="music-school-teachers-detail-certificates-title" className="music-school-teachers-detail__certificates-title mb-4 text-lg text-[#f5f5f5]">ใบรับรองและเกียรติบัตร ({certificates.length})</h2>
                <div id="music-school-teachers-detail-certificate-grid" className="music-school-teachers-detail__certificate-grid grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {certificates.map((path, index) => {
                    const url = getApiBaseUrl() + "/uploads/" + path;
                    return (
                      <a key={`${path}-${index}`} id={`music-school-teachers-detail-certificate-link-${index}`} className="music-school-teachers-detail__certificate-link group overflow-hidden rounded-xl border border-[#1e2028] bg-[#16181f]" href={url} target="_blank" rel="noopener noreferrer">
                        <img id={`music-school-teachers-detail-certificate-image-${index}`} className="music-school-teachers-detail__certificate-image aspect-[4/3] w-full object-cover transition group-hover:scale-105" src={url} alt={`ใบรับรอง ${index + 1}`} loading="lazy" />
                      </a>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          <div id="music-school-teachers-detail-panel-activity" className="music-school-teachers-detail__panel-activity" hidden={activeTab !== "activity"}>
            <div id="music-school-teachers-detail-activity-grid" className="music-school-teachers-detail__activity-grid grid items-start gap-4 lg:grid-cols-2">
              <section id="music-school-teachers-detail-students" className={"music-school-teachers-detail__students space-y-4 " + panelStyle}>
                <div id="music-school-teachers-detail-students-header" className="music-school-teachers-detail__students-header flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div id="music-school-teachers-detail-students-title-wrap" className="music-school-teachers-detail__students-title-wrap flex items-center gap-2">
                    <h2 id="music-school-teachers-detail-students-title" className="music-school-teachers-detail__students-title text-lg text-[#f5f5f5]">
                      นักเรียนที่มีคาบกับครู
                    </h2>
                    <span id="music-school-teachers-detail-students-count" className="music-school-teachers-detail__students-count inline-flex items-center rounded-full border border-[#17c653]/25 bg-[#17c653]/15 px-2.5 py-0.5 text-xs lg:text-sm font-normal text-[#17c653]">
                      {filteredStudents.length} คน
                    </span>
                  </div>
                  {students.length > 0 && (
                    <div id="music-school-teachers-detail-students-search-wrap" className="music-school-teachers-detail__students-search-wrap relative w-full sm:w-64">
                      <i id="music-school-teachers-detail-students-search-icon" className="music-school-teachers-detail__students-search-icon ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs lg:text-sm text-[#6b6e7f]" aria-hidden="true" />
                      <Input
                        id="music-school-teachers-detail-students-search"
                        type="text"
                        value={studentSearch}
                        onChange={(e) => {
                          setStudentSearch(e.target.value);
                          setStudentPage(1);
                        }}
                        placeholder="ค้นหาชื่อ, อีเมล, เบอร์โทร..."
                        aria-label="ค้นหานักเรียน"
                        className="music-school-teachers-detail__students-search h-9 border-[#1e2028] bg-[#16181f] py-2 pl-9 pr-8 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f]"
                      />
                      {studentSearch && (
                        <button
                          id="music-school-teachers-detail-students-search-clear"
                          type="button"
                          onClick={() => {
                            setStudentSearch("");
                            setStudentPage(1);
                          }}
                          aria-label="ล้างคำค้นหานักเรียน"
                          className="music-school-teachers-detail__students-search-clear absolute right-2 top-1/2 -translate-y-1/2 text-[#6b6e7f] hover:text-[#f5f5f5]"
                        >
                          <i id="music-school-teachers-detail-students-search-clear-icon" className="music-school-teachers-detail__students-search-clear-icon ri-close-line text-xs lg:text-sm" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {students.length === 0 ? (
                  <p id="music-school-teachers-detail-no-students" className="music-school-teachers-detail__no-students rounded-xl bg-[#16181f] p-4 text-xs lg:text-sm text-[#9a9cae]">
                    ยังไม่มีนักเรียนที่ลงทะเบียนในคาบของครู
                  </p>
                ) : filteredStudents.length === 0 ? (
                  <div id="music-school-teachers-detail-students-empty" className="music-school-teachers-detail__students-empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#16181f] py-8 text-center">
                    <i id="music-school-teachers-detail-students-empty-icon" className="music-school-teachers-detail__students-empty-icon ri-user-search-line text-2xl text-[#6b6e7f]" aria-hidden="true" />
                    <p id="music-school-teachers-detail-students-empty-text" className="music-school-teachers-detail__students-empty-text mt-2 text-xs lg:text-sm text-[#f5f5f5]">
                      ไม่พบนักเรียนที่ตรงกับคำค้นหา
                    </p>
                    <Button
                      id="music-school-teachers-detail-students-empty-reset"
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setStudentSearch("");
                        setStudentPage(1);
                      }}
                      className="music-school-teachers-detail__students-empty-reset mt-3 bg-[#111217] text-[#1b84ff] hover:bg-[#1e2028]"
                    >
                      ล้างคำค้นหา
                    </Button>
                  </div>
                ) : (
                  <>
                    <div id="music-school-teachers-detail-students-grid" className="music-school-teachers-detail__students-grid grid gap-3 sm:grid-cols-2">
                      {paginatedStudents.map((student) => {
                        const lessonCount = studentScheduleCounts.get(student.id) ?? 0;
                        const remaining = studentRemainingSessions.get(student.id) ?? 0;
                        return (
                          <Card
                            key={student.id}
                            id={`music-school-teachers-detail-student-card-${student.id}`}
                            className="music-school-teachers-detail__student-card flex flex-col justify-between bg-[#16181f] p-4"
                          >
                            <div id={`music-school-teachers-detail-student-top-${student.id}`} className="music-school-teachers-detail__student-top">
                              <div id={`music-school-teachers-detail-student-head-${student.id}`} className="music-school-teachers-detail__student-head flex items-start justify-between gap-2">
                                <div id={`music-school-teachers-detail-student-profile-${student.id}`} className="music-school-teachers-detail__student-profile flex min-w-0 items-center gap-2.5">
                                  <span id={`music-school-teachers-detail-student-avatar-${student.id}`} className="music-school-teachers-detail__student-avatar flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1b84ff]/10 text-[#1b84ff]">
                                    {student.avatar_url ? (
                                      <img
                                        id={`music-school-teachers-detail-student-img-${student.id}`}
                                        className="music-school-teachers-detail__student-img h-full w-full object-cover"
                                        src={student.avatar_url}
                                        alt={student.full_name}
                                      />
                                    ) : (
                                      <i id={`music-school-teachers-detail-student-icon-${student.id}`} className="music-school-teachers-detail__student-icon ri-user-3-line text-base" aria-hidden="true" />
                                    )}
                                  </span>
                                  <div id={`music-school-teachers-detail-student-identity-${student.id}`} className="music-school-teachers-detail__student-identity min-w-0">
                                    <h3 id={`music-school-teachers-detail-student-name-${student.id}`} className="music-school-teachers-detail__student-name truncate text-xs lg:text-sm font-normal text-[#f5f5f5]">
                                      {canEdit ? (
                                        <Link
                                          id={`music-school-teachers-detail-student-link-${student.id}`}
                                          className="music-school-teachers-detail__student-link hover:text-[#1b84ff] hover:underline"
                                          href={`/students/${student.id}`}
                                        >
                                          {student.full_name}
                                        </Link>
                                      ) : (
                                        student.full_name
                                      )}
                                    </h3>
                                    <p id={`music-school-teachers-detail-student-email-${student.id}`} className="music-school-teachers-detail__student-email truncate text-xs lg:text-sm text-[#9a9cae]">
                                      {student.email}
                                    </p>
                                  </div>
                                </div>
                                <StatusBadge
                                  id={`music-school-teachers-detail-student-badge-${student.id}`}
                                  value={student.is_active ? "active" : "inactive"}
                                />
                              </div>

                              <div id={`music-school-teachers-detail-student-meta-${student.id}`} className="music-school-teachers-detail__student-meta mt-3 space-y-1 rounded-lg bg-[#111217] p-2.5 text-xs lg:text-sm text-[#9a9cae]">
                                <p id={`music-school-teachers-detail-student-phone-row-${student.id}`} className="music-school-teachers-detail__student-meta-row flex items-center justify-between gap-2">
                                  <span id={`music-school-teachers-detail-student-phone-label-${student.id}`} className="music-school-teachers-detail__student-meta-label inline-flex items-center gap-1.5">
                                    <i id={`music-school-teachers-detail-student-phone-icon-${student.id}`} className="music-school-teachers-detail__student-meta-icon ri-phone-line text-[#6b6e7f]" aria-hidden="true" />
                                    เบอร์โทร
                                  </span>
                                  <span id={`music-school-teachers-detail-student-phone-val-${student.id}`} className="music-school-teachers-detail__student-meta-value font-normal text-[#f5f5f5]">
                                    {student.phone || "-"}
                                  </span>
                                </p>
                                <p id={`music-school-teachers-detail-student-lessons-row-${student.id}`} className="music-school-teachers-detail__student-meta-row flex items-center justify-between gap-2">
                                  <span id={`music-school-teachers-detail-student-lessons-label-${student.id}`} className="music-school-teachers-detail__student-meta-label inline-flex items-center gap-1.5">
                                    <i id={`music-school-teachers-detail-student-lessons-icon-${student.id}`} className="music-school-teachers-detail__student-meta-icon ri-calendar-check-line text-[#6b6e7f]" aria-hidden="true" />
                                    คาบกับครู / สิทธิ์คงเหลือ
                                  </span>
                                  <span id={`music-school-teachers-detail-student-lessons-val-${student.id}`} className="music-school-teachers-detail__student-meta-value font-normal text-[#f5f5f5]">
                                    {lessonCount} คาบ · {remaining} ครั้ง
                                  </span>
                                </p>
                              </div>
                            </div>

                            {canEdit && (
                              <div id={`music-school-teachers-detail-student-actions-${student.id}`} className="music-school-teachers-detail__student-actions mt-3 flex items-center justify-between border-t border-[#1e2028] pt-2.5">
                                <Link
                                  id={`music-school-teachers-detail-student-view-${student.id}`}
                                  href={`/students/${student.id}`}
                                  className="music-school-teachers-detail__student-action inline-flex items-center gap-1 text-xs lg:text-sm font-normal text-[#1b84ff] hover:underline"
                                >
                                  <i id={`music-school-teachers-detail-student-view-icon-${student.id}`} className="music-school-teachers-detail__student-action-icon ri-eye-line" aria-hidden="true" />
                                  ดูข้อมูล
                                </Link>
                                <Link
                                  id={`music-school-teachers-detail-student-edit-${student.id}`}
                                  href={`/students/${student.id}/edit`}
                                  className="music-school-teachers-detail__student-action inline-flex items-center gap-1 text-xs lg:text-sm font-normal text-[#9a9cae] hover:text-[#f5f5f5]"
                                >
                                  <i id={`music-school-teachers-detail-student-edit-icon-${student.id}`} className="music-school-teachers-detail__student-action-icon ri-edit-line" aria-hidden="true" />
                                  แก้ไข
                                </Link>
                              </div>
                            )}
                          </Card>
                        );
                      })}
                    </div>

                    <Pagination
                      idPrefix="music-school-teachers-detail-students"
                      currentPage={safeStudentPage}
                      totalItems={filteredStudents.length}
                      pageSize={studentPageSize}
                      pageSizeOptions={[6, 12, 24]}
                      onPageChange={setStudentPage}
                      onPageSizeChange={(size) => {
                        setStudentPageSize(size);
                        setStudentPage(1);
                      }}
                    />
                  </>
                )}
              </section>
              <section id="music-school-teachers-detail-lessons" className={"music-school-teachers-detail__lessons " + panelStyle}>
                <h2 id="music-school-teachers-detail-lessons-title" className="music-school-teachers-detail__lessons-title mb-3 text-lg text-[#f5f5f5]">บันทึกผลการเรียนล่าสุด</h2>
                {latestLessons.length ? (
                  <ul id="music-school-teachers-detail-lessons-list" className="music-school-teachers-detail__lessons-list divide-y divide-[#1e2028]">
                    {latestLessons.map((item) => (
                      <li key={item.id} id={`music-school-teachers-detail-lesson-${item.id}`} className="music-school-teachers-detail__lesson py-2.5">
                        <p id={`music-school-teachers-detail-lesson-title-${item.id}`} className="music-school-teachers-detail__lesson-title text-xs lg:text-sm text-[#f5f5f5]">{item.topic}</p>
                        <p id={`music-school-teachers-detail-lesson-meta-${item.id}`} className="music-school-teachers-detail__lesson-meta mt-1 text-xs lg:text-sm text-[#9a9cae]">{thaiDate.format(new Date(item.created_at))}{studentNames.has(item.student_id) ? " · " + studentNames.get(item.student_id) : ""}</p>
                      </li>
                    ))}
                  </ul>
                ) : <p id="music-school-teachers-detail-no-lessons" className="music-school-teachers-detail__no-lessons rounded-xl bg-[#16181f] p-4 text-xs lg:text-sm text-[#9a9cae]">ยังไม่มีบันทึกผลการเรียน</p>}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
