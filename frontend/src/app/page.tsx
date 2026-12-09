"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PageSkeleton from "@/components/PageSkeleton";
import StatusBadge from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useSchoolData } from "@/hooks/useSchoolData";
import { checkHealth } from "@/lib/api";
import type { HealthData } from "@/types/api";

export default function DashboardPage() {
  const { data: schoolData, loading } = useSchoolData();
  const [health, setHealth] = useState<HealthData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scheduleLimit, setScheduleLimit] = useState(5);

  useEffect(() => {
    checkHealth()
      .then((res) => {
        if (res.success && res.data) {
          setHealth(res.data);
        } else {
          setError(res.error || "ไม่สามารถเชื่อมต่อ Backend ได้");
        }
      })
      .catch(() => {
        setError("ไม่สามารถเชื่อมต่อ Go Backend (พอร์ต 8080)");
      });
  }, []);

  const activeStudentsCount = schoolData.users.filter(
    (u) => u.role === "student" && u.is_active
  ).length;
  const teachersCount = schoolData.users.filter((u) => u.role === "teacher").length;
  const activeCoursesCount = schoolData.courses.filter((c) => c.is_active).length;

  const todayDate = "2026-12-06";
  const todaySchedules = schoolData.schedules.filter(
    (s) => s.scheduled_date === todayDate
  );

  const monthlyRevenue = schoolData.packages.reduce((sum, pkg) => {
    const course = schoolData.courses.find((c) => c.id === pkg.course_id);
    return sum + (course?.price ?? 0);
  }, 0);

  const totalPackageSessions = schoolData.packages.reduce(
    (sum, p) => sum + p.total_sessions,
    0
  );
  const usedPackageSessions = schoolData.packages.reduce(
    (sum, p) => sum + (p.total_sessions - p.remaining_sessions),
    0
  );
  const usagePercent =
    totalPackageSessions > 0
      ? Math.round((usedPackageSessions / totalPackageSessions) * 100)
      : 0;

  const lowSessionPackages = schoolData.packages.filter(
    (p) => p.status === "active" && p.remaining_sessions <= 2
  );

  if (loading && schoolData.users.length === 0) {
    return <PageSkeleton variant="dashboard" />;
  }

  return (
    <div
      id="music-school-dashboard"
      className="music-school-dashboard mx-auto max-w-7xl space-y-6"
    >
      <div
        id="music-school-dashboard-grid"
        className="music-school-dashboard__grid grid grid-cols-1 gap-6 xl:grid-cols-12"
      >
        {/* Left 8 Columns: Hero Summary + Today's Schedule */}
        <div
          id="music-school-dashboard-primary"
          className="music-school-dashboard__primary space-y-6 xl:col-span-8"
        >
          {/* Hero Summary Card */}
          <Card
            id="music-school-dashboard-hero"
            className="music-school-dashboard__hero p-6"
          >
            <div
              id="music-school-dashboard-hero-header"
              className="music-school-dashboard__hero-header flex flex-col justify-between gap-4 sm:flex-row sm:items-start"
            >
              <div id="music-school-dashboard-hero-intro" className="music-school-dashboard__hero-intro">
                <div id="music-school-dashboard-hero-title-row" className="music-school-dashboard__hero-title-row flex flex-wrap items-center gap-2.5">
                  <h2
                    id="music-school-dashboard-title"
                    className="music-school-dashboard__title text-xl font-normal text-[#f5f5f5]"
                  >
                    Music School Overview
                  </h2>
                  <StatusBadge
                    id="music-school-dashboard-status-badge"
                    value="active"
                  />
                </div>
                <p
                  id="music-school-dashboard-subtitle"
                  className="music-school-dashboard__subtitle mt-1 text-xs lg:text-sm text-[#9a9cae]"
                >
                  ภาพรวมระบบบริหารจัดการโรงเรียนสอนดนตรี ({teachersCount}{" "}
                  ครูผู้สอน • {activeCoursesCount} คอร์สที่เปิดสอน)
                </p>
              </div>

              <div
                id="music-school-dashboard-hero-actions"
                className="music-school-dashboard__hero-actions flex flex-wrap items-center gap-2"
              >
                <Button
                  id="music-school-dashboard-book-btn-wrap"
                  asChild
                  className="music-school-dashboard__action-btn-wrap h-auto px-3.5 py-2"
                >
                  <Link
                    id="music-school-dashboard-book-btn"
                    href="/schedules"
                    className="music-school-dashboard__action-btn music-school-dashboard__action-btn--primary gap-1.5"
                  >
                    <i id="music-school-dashboard-action-icon" className="music-school-dashboard__action-icon ri-add-line text-xs lg:text-sm" />
                    จองคาบเรียน
                  </Link>
                </Button>
                <Button
                  id="music-school-dashboard-students-btn-wrap"
                  variant="secondary"
                  asChild
                  className="music-school-dashboard__action-btn-wrap h-auto bg-[#16181f] px-3.5 py-2 text-[#9a9cae] hover:bg-[#1c1e26] hover:text-[#f5f5f5]"
                >
                  <Link
                    id="music-school-dashboard-students-btn"
                    href="/students"
                    className="music-school-dashboard__action-btn music-school-dashboard__action-btn--secondary gap-1.5"
                  >
                    <i id="music-school-dashboard-action-icon-2" className="music-school-dashboard__action-icon ri-group-line text-xs lg:text-sm" />
                    นักเรียน
                  </Link>
                </Button>
              </div>
            </div>

            {/* 3 Clean Elevated Mini-Stat Boxes */}
            <div
              id="music-school-dashboard-stats"
              className="music-school-dashboard__stats mt-6 grid gap-4 sm:grid-cols-3"
            >
              <div
                id="music-school-dashboard-stat-students"
                className="music-school-dashboard__stat-card rounded-lg bg-[#16181f] p-4"
              >
                <div id="music-school-dashboard-stat-header" className="music-school-dashboard__stat-header flex items-center justify-between">
                  <span id="music-school-dashboard-stat-label" className="music-school-dashboard__stat-label text-xs lg:text-sm font-normal text-[#9a9cae]">
                    นักเรียน Active
                  </span>
                  <i id="music-school-dashboard-stat-icon" className="music-school-dashboard__stat-icon ri-group-line text-base text-[#6b6e7f]" />
                </div>
                <p
                  id="music-school-dashboard-stat-students-value"
                  className="music-school-dashboard__stat-value mt-2 text-2xl font-normal text-[#f5f5f5]"
                >
                  {activeStudentsCount}
                </p>
                <p id="music-school-dashboard-stat-note" className="music-school-dashboard__stat-note mt-1 text-xs lg:text-sm text-[#6b6e7f]">
                  {schoolData.packages.filter((p) => p.status === "active").length}{" "}
                  แพ็กเกจที่ใช้งานอยู่
                </p>
              </div>

              <div
                id="music-school-dashboard-stat-schedules"
                className="music-school-dashboard__stat-card rounded-lg bg-[#16181f] p-4"
              >
                <div id="music-school-dashboard-stat-header-2" className="music-school-dashboard__stat-header flex items-center justify-between">
                  <span id="music-school-dashboard-stat-label-2" className="music-school-dashboard__stat-label text-xs lg:text-sm font-normal text-[#9a9cae]">
                    คาบวันนี้
                  </span>
                  <i id="music-school-dashboard-stat-icon-2" className="music-school-dashboard__stat-icon ri-calendar-schedule-line text-base text-[#6b6e7f]" />
                </div>
                <p
                  id="music-school-dashboard-stat-schedules-value"
                  className="music-school-dashboard__stat-value mt-2 text-2xl font-normal text-[#f5f5f5]"
                >
                  {todaySchedules.length}
                </p>
                <p id="music-school-dashboard-stat-note-2" className="music-school-dashboard__stat-note mt-1 text-xs lg:text-sm text-[#6b6e7f]">
                  จากทั้งหมด {schoolData.schedules.length} คาบในสัปดาห์
                </p>
              </div>

              <div
                id="music-school-dashboard-stat-revenue"
                className="music-school-dashboard__stat-card rounded-lg bg-[#16181f] p-4"
              >
                <div id="music-school-dashboard-stat-header-3" className="music-school-dashboard__stat-header flex items-center justify-between">
                  <span id="music-school-dashboard-stat-label-3" className="music-school-dashboard__stat-label text-xs lg:text-sm font-normal text-[#9a9cae]">
                    รายรับเดือนนี้
                  </span>
                  <i id="music-school-dashboard-stat-icon-3" className="music-school-dashboard__stat-icon ri-wallet-3-line text-base text-[#6b6e7f]" />
                </div>
                <p
                  id="music-school-dashboard-stat-revenue-value"
                  className="music-school-dashboard__stat-value mt-2 text-2xl font-normal text-[#f5f5f5]"
                >
                  ฿{monthlyRevenue.toLocaleString()}
                </p>
                <p id="music-school-dashboard-stat-note-3" className="music-school-dashboard__stat-note mt-1 text-xs lg:text-sm text-[#6b6e7f]">
                  คำนวณจากแพ็กเกจคอร์สเรียน
                </p>
              </div>
            </div>

            {/* Session Usage Progress Bar */}
            <div
              id="music-school-dashboard-usage"
              className="music-school-dashboard__usage mt-6 border-t border-[#1e2028] pt-5"
            >
              <div id="music-school-dashboard-usage-header" className="music-school-dashboard__usage-header flex items-center justify-between text-xs lg:text-sm">
                <span id="music-school-dashboard-usage-label" className="music-school-dashboard__usage-label font-normal text-[#9a9cae]">
                  การใช้ชั่วโมงเรียนสะสม (Session Usage)
                </span>
                <span
                  id="music-school-dashboard-usage-value"
                  className="music-school-dashboard__usage-value font-normal text-[#f5f5f5]"
                >
                  {usedPackageSessions} / {totalPackageSessions} คาบ ({usagePercent}%)
                </span>
              </div>
              <div
                id="music-school-dashboard-usage-track"
                className="music-school-dashboard__usage-track mt-2 h-2 w-full overflow-hidden rounded-full bg-[#1b1c22]"
              >
                <div
                  id="music-school-dashboard-usage-fill"
                  className="music-school-dashboard__usage-fill h-full rounded-full bg-[#1b84ff] transition-all"
                  style={{ width: `${usagePercent}%` }}
                />
              </div>
            </div>
          </Card>

          {/* Today's Schedule Card */}
          <Card
            id="music-school-dashboard-schedule"
            className="music-school-dashboard__schedule p-6"
          >
            <div id="music-school-dashboard-section-header" className="music-school-dashboard__section-header mb-4 flex items-center justify-between">
              <div id="music-school-dashboard-section-title-group" className="music-school-dashboard__section-title-group flex items-center gap-2">
                <i id="music-school-dashboard-section-icon" className="music-school-dashboard__section-icon ri-time-line text-lg text-[#6b6e7f]" />
                <h3
                  id="music-school-dashboard-schedule-title"
                  className="music-school-dashboard__section-title text-base font-normal text-[#f5f5f5]"
                >
                  ตารางเรียนวันนี้ & ล่าสุด
                </h3>
              </div>
              <Link
                id="music-school-dashboard-schedule-all-link"
                href="/schedules"
                className="music-school-dashboard__section-link inline-flex items-center gap-1 text-xs lg:text-sm font-normal text-[#1b84ff] hover:underline"
              >
                ดูทั้งหมด
                <i id="music-school-dashboard-section-link-icon" className="music-school-dashboard__section-link-icon ri-arrow-right-line" />
              </Link>
            </div>

            <div
              id="music-school-dashboard-schedule-list"
              className="music-school-dashboard__schedule-list divide-y divide-[#1e2028]"
            >
              {schoolData.schedules.slice(0, scheduleLimit).map((sch, _idx) => {
                const enrolled = schoolData.enrollments.filter(
                  (e) => e.schedule_id === sch.id && e.status === "enrolled"
                );
                const enrolledStudents = enrolled
                  .map((e) =>
                    schoolData.users.find((u) => u.id === e.student_id)
                  )
                  .filter((u): u is NonNullable<typeof u> => Boolean(u));
                const firstStudent = enrolledStudents[0];
                const teacher = schoolData.users.find(
                  (u) => u.id === sch.teacher_id
                );
                const course = schoolData.courses.find(
                  (c) => c.id === sch.course_id
                );
                const headline =
                  sch.class_type === "group"
                    ? `${sch.title || course?.title || "คลาสกลุ่ม"} (${
                        enrolled.length
                      }/${sch.max_students} คน)`
                    : `${firstStudent?.full_name || "ไม่ระบุนักเรียน"} — ${
                        course?.title || "-"
                      }`;

                return (
                  <Link
                    key={sch.id}
                    id={`music-school-dashboard-schedule-item-${sch.id}`}
                    href={`/schedules/day/${sch.scheduled_date}`}
                    className="music-school-dashboard__schedule-item -mx-2.5 flex flex-col justify-between gap-3 rounded-xl px-3 py-3.5 transition hover:bg-[#16181f] sm:flex-row sm:items-center"
                  >
                    <div id={`music-school-dashboard-box-${_idx}`} className="music-school-dashboard__box flex min-w-0 items-center gap-3.5">
                      {/* Student Avatar(s) */}
                      {sch.class_type === "group" ? (
                        <div id={`music-school-dashboard-box-2-${_idx}`} className="music-school-dashboard__box-2 flex shrink-0 items-center -space-x-2">
                          {enrolledStudents.slice(0, 3).map((st, _idx1) => (
                            <span
                              key={st.id}
                              id={`music-school-dashboard-text-${_idx}-${_idx1}`} className="music-school-dashboard__text inline-flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border-2 border-[#111217] bg-[#16181f]"
                            >
                              {st.avatar_url ? (
                                <img
                                  src={st.avatar_url}
                                  alt={st.full_name}
                                  id={`music-school-dashboard-img-${_idx}-${_idx1}`} className="music-school-dashboard__img h-full w-full object-cover"
                                />
                              ) : (
                                <i
                                  id={`music-school-dashboard-icon-${_idx}-${_idx1}`} className="music-school-dashboard__icon ri-user-3-line text-xs lg:text-sm text-[#6b6e7f]"
                                  aria-hidden="true"
                                />
                              )}
                            </span>
                          ))}
                          {enrolledStudents.length > 3 && (
                            <span id={`music-school-dashboard-text-2-${_idx}`} className="music-school-dashboard__text-2 inline-flex h-8 min-w-8 items-center justify-center rounded-full border-2 border-[#111217] bg-[#16181f] px-1.5 text-xs lg:text-sm text-[#f5f5f5]">
                              +{enrolledStudents.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span id={`music-school-dashboard-text-3-${_idx}`} className="music-school-dashboard__text-3 inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#16181f]">
                          {firstStudent?.avatar_url ? (
                            <img
                              src={firstStudent.avatar_url}
                              alt={firstStudent.full_name}
                              id={`music-school-dashboard-img-2-${_idx}`} className="music-school-dashboard__img-2 h-full w-full object-cover"
                            />
                          ) : (
                            <i
                              id={`music-school-dashboard-icon-2-${_idx}`} className="music-school-dashboard__icon-2 ri-user-3-line text-base text-[#6b6e7f]"
                              aria-hidden="true"
                            />
                          )}
                        </span>
                      )}

                      <div id={`music-school-dashboard-schedule-main-${_idx}`} className="music-school-dashboard__schedule-main min-w-0 space-y-1">
                        <div id={`music-school-dashboard-schedule-headline-${_idx}`} className="music-school-dashboard__schedule-headline flex flex-wrap items-center gap-2">
                          <span id={`music-school-dashboard-schedule-title-2-${_idx}`} className="music-school-dashboard__schedule-title truncate text-xs lg:text-sm font-normal text-[#f5f5f5]">
                            {headline}
                          </span>
                          {course?.instrument && (
                            <span id={`music-school-dashboard-text-4-${_idx}`} className="music-school-dashboard__text-4 rounded-md bg-[#16181f] px-2 py-0.5 text-xs lg:text-sm text-[#9a9cae]">
                              {course.instrument}
                            </span>
                          )}
                          {sch.class_type === "group" && (
                            <span id={`music-school-dashboard-schedule-type-${_idx}`} className="music-school-dashboard__schedule-type inline-flex items-center gap-1 rounded-md bg-[#16181f] px-2 py-0.5 text-xs lg:text-sm font-normal text-[#f5f5f5]">
                              <i
                                id={`music-school-dashboard-icon-3-${_idx}`} className="music-school-dashboard__icon-3 ri-group-line text-xs lg:text-sm text-[#6b6e7f]"
                                aria-hidden="true"
                              />
                              กลุ่ม
                            </span>
                          )}
                        </div>
                        <p id={`music-school-dashboard-schedule-meta-${_idx}`} className="music-school-dashboard__schedule-meta flex flex-wrap items-center gap-x-3 gap-y-1 text-xs lg:text-sm text-[#9a9cae]">
                          <span id={`music-school-dashboard-text-5-${_idx}`} className="music-school-dashboard__text-5 inline-flex items-center gap-1 font-mono">
                            <i
                              id={`music-school-dashboard-icon-4-${_idx}`} className="music-school-dashboard__icon-4 ri-calendar-event-line text-[#6b6e7f]"
                              aria-hidden="true"
                            />
                            {sch.scheduled_date} • {sch.start_time}–{sch.end_time}
                          </span>
                          <span id={`music-school-dashboard-schedule-teacher-${_idx}`} className="music-school-dashboard__schedule-teacher inline-flex items-center gap-1">
                            <i id={`music-school-dashboard-schedule-meta-icon-${_idx}`} className="music-school-dashboard__schedule-meta-icon ri-user-star-line text-[#6b6e7f]" />
                            {teacher?.full_name}
                          </span>
                          <span id={`music-school-dashboard-schedule-room-${_idx}`} className="music-school-dashboard__schedule-room inline-flex items-center gap-1">
                            <i id={`music-school-dashboard-schedule-meta-icon-2-${_idx}`} className="music-school-dashboard__schedule-meta-icon ri-door-open-line text-[#6b6e7f]" />
                            {sch.room || "-"}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div id={`music-school-dashboard-schedule-status-${_idx}`} className="music-school-dashboard__schedule-status flex shrink-0 items-center gap-2">
                      <StatusBadge
                        id={`music-school-dashboard-schedule-badge-${sch.id}`}
                        value={sch.status}
                      />
                      <i
                        id={`music-school-dashboard-icon-5-${_idx}`} className="music-school-dashboard__icon-5 ri-arrow-right-s-line text-base text-[#6b6e7f]"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                );
              })}
            </div>

            {schoolData.schedules.length > 5 && (
              <div
                id="music-school-dashboard-schedule-more-wrap"
                className="music-school-dashboard__box-3 mt-4 flex items-center justify-center gap-2 border-t border-[#1e2028] pt-4"
              >
                {scheduleLimit < schoolData.schedules.length && (
                  <Button
                    id="music-school-dashboard-schedule-more-btn"
                    type="button"
                    variant="secondary"
                    onClick={() => setScheduleLimit((prev) => prev + 10)}
                    className="music-school-dashboard__btn gap-1.5 bg-[#16181f] text-[#1b84ff] hover:bg-[#1b1d26]"
                  >
                    <i id="music-school-dashboard-icon-6" className="music-school-dashboard__icon-6 ri-arrow-down-s-line text-xs lg:text-sm" aria-hidden="true" />
                    ดูเพิ่มเติม (เหลืออีก {schoolData.schedules.length - scheduleLimit} คาบ)
                  </Button>
                )}
                {scheduleLimit > 5 && (
                  <Button
                    id="music-school-dashboard-schedule-collapse-btn"
                    type="button"
                    variant="secondary"
                    onClick={() => setScheduleLimit(5)}
                    className="music-school-dashboard__btn-2 gap-1.5 bg-[#16181f] text-[#9a9cae] hover:bg-[#1b1d26] hover:text-[#f5f5f5]"
                  >
                    <i id="music-school-dashboard-icon-7" className="music-school-dashboard__icon-7 ri-arrow-up-s-line text-xs lg:text-sm" aria-hidden="true" />
                    ย่อรายการ
                  </Button>
                )}
              </div>
            )}
          </Card>
        </div>

        {/* Right 4 Columns: Highlight / Alert Cards */}
        <div
          id="music-school-dashboard-secondary"
          className="music-school-dashboard__secondary space-y-6 xl:col-span-4"
        >
          {/* Low-Session Packages Alert */}
          <Card
            id="music-school-dashboard-low-packages"
            className="music-school-dashboard__card music-school-dashboard__card--low-packages p-5"
          >
            <div id="music-school-dashboard-card-header" className="music-school-dashboard__card-header flex items-start gap-3.5">
              <div id="music-school-dashboard-card-icon" className="music-school-dashboard__card-icon music-school-dashboard__card-icon--warning flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#16181f] text-[#6b6e7f]">
                <i id="music-school-dashboard-icon-2-2" className="music-school-dashboard__icon ri-error-warning-line text-xl" />
              </div>
              <div id="music-school-dashboard-card-heading" className="music-school-dashboard__card-heading min-w-0 flex-1">
                <div id="music-school-dashboard-card-title-row" className="music-school-dashboard__card-title-row flex items-center justify-between gap-2">
                  <h3
                    id="music-school-dashboard-low-packages-title"
                    className="music-school-dashboard__card-title text-xs lg:text-sm font-normal text-[#f5f5f5]"
                  >
                    แพ็กเกจใกล้หมด (≤ 2 ครั้ง)
                  </h3>
                  <span
                    id="music-school-dashboard-low-packages-count"
                    className="music-school-dashboard__count-pill rounded-full bg-[#16181f] px-2 py-0.5 text-xs lg:text-sm font-normal text-[#f5f5f5]"
                  >
                    {lowSessionPackages.length}
                  </span>
                </div>
                <p id="music-school-dashboard-card-desc" className="music-school-dashboard__card-desc mt-1 text-xs lg:text-sm text-[#9a9cae]">
                  ติดตามนักเรียนที่ต้องต่ออายุแพ็กเกจคอร์สเรียน
                </p>
              </div>
            </div>

            <div
              id="music-school-dashboard-low-packages-list"
              className="music-school-dashboard__low-packages-list mt-4 space-y-2"
            >
              {lowSessionPackages.length === 0 ? (
                <p
                  id="music-school-dashboard-low-packages-empty"
                  className="music-school-dashboard__empty-note rounded-lg border border-dashed border-[#2b2d38] bg-[#14161c] p-3 text-center text-xs lg:text-sm text-[#6b6e7f]"
                >
                  ไม่มีแพ็กเกจที่ใกล้หมด
                </p>
              ) : (
                lowSessionPackages.map((pkg, _idx) => {
                  const student = schoolData.users.find(
                    (u) => u.id === pkg.student_id
                  );
                  const course = schoolData.courses.find(
                    (c) => c.id === pkg.course_id
                  );
                  return (
                    <Link
                      key={pkg.id}
                      id={`music-school-dashboard-low-package-${pkg.id}`}
                      href={`/students/${pkg.student_id}`}
                      className="music-school-dashboard__low-package-item flex items-center justify-between gap-2 rounded-lg bg-[#16181f] p-3 text-xs lg:text-sm transition hover:bg-[#1b1d26]"
                    >
                      <div id={`music-school-dashboard-low-package-info-${_idx}`} className="music-school-dashboard__low-package-info min-w-0">
                        <p id={`music-school-dashboard-low-package-student-${_idx}`} className="music-school-dashboard__low-package-student truncate font-normal text-[#f5f5f5]">
                          {student?.full_name}
                        </p>
                        <p id={`music-school-dashboard-low-package-course-${_idx}`} className="music-school-dashboard__low-package-course truncate text-[#9a9cae]">
                          {course?.title}
                        </p>
                      </div>
                      <span
                        id={`music-school-dashboard-low-package-remaining-${_idx}`} className={`music-school-dashboard__low-package-remaining shrink-0 rounded-md px-2 py-1 font-normal text-white ${
                          pkg.remaining_sessions <= 1
                            ? "bg-[#f8285a]"
                            : "bg-[#d97706]"
                        }`}
                      >
                        เหลือ {pkg.remaining_sessions} ครั้ง
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          </Card>

          {/* Go API + PostgreSQL /health Status Card */}
          <Card
            id="music-school-dashboard-health"
            className="music-school-dashboard__card music-school-dashboard__card--health p-5"
          >
            <div id="music-school-dashboard-card-header-2" className="music-school-dashboard__card-header flex items-start gap-3.5">
              <div
                id="music-school-dashboard-health-icon"
                className={`music-school-dashboard__card-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                  health
                    ? "music-school-dashboard__card-icon--ok bg-[#16181f] text-[#6b6e7f]"
                    : error
                    ? "music-school-dashboard__card-icon--error bg-[#f8285a]/10 text-[#f8285a]"
                    : "music-school-dashboard__card-icon--pending bg-[#16181f] text-[#9a9cae]"
                }`}
              >
                <i id="music-school-dashboard-icon-3-2" className="music-school-dashboard__icon ri-server-line text-xl" />
              </div>
              <div id="music-school-dashboard-card-heading-2" className="music-school-dashboard__card-heading min-w-0 flex-1">
                <h3
                  id="music-school-dashboard-health-title"
                  className="music-school-dashboard__card-title text-xs lg:text-sm font-normal text-[#f5f5f5]"
                >
                  สถานะ Backend (Go + PostgreSQL)
                </h3>
                <p id="music-school-dashboard-card-desc-2" className="music-school-dashboard__card-desc mt-1 text-xs lg:text-sm text-[#9a9cae]">
                  ตรวจสอบ endpoint{" "}
                  <code id="music-school-dashboard-inline-code" className="music-school-dashboard__inline-code text-[#f5f5f5]">
                    /health
                  </code>
                </p>
              </div>
            </div>

            <div
              id="music-school-dashboard-health-body"
              className="music-school-dashboard__health-body mt-4"
            >
              {health ? (
                <div
                  id="music-school-dashboard-health-badges"
                  className="music-school-dashboard__health-badges flex flex-wrap gap-2 text-xs lg:text-sm"
                >
                  <span
                    id="music-school-dashboard-health-api-badge"
                    className="music-school-dashboard__text-6 inline-flex items-center gap-1.5 rounded-full bg-[#16181f] px-2.5 py-1 text-xs lg:text-sm font-normal text-[#f5f5f5]"
                  >
                    <span id="music-school-dashboard-text-7" className="music-school-dashboard__text-7 h-1.5 w-1.5 rounded-full bg-[#17c653]" />
                    API: {health.status}
                  </span>
                  <span
                    id="music-school-dashboard-health-db-badge"
                    className="music-school-dashboard__text-8 inline-flex items-center gap-1.5 rounded-full bg-[#16181f] px-2.5 py-1 text-xs lg:text-sm font-normal text-[#f5f5f5]"
                  >
                    <span id="music-school-dashboard-text-9" className="music-school-dashboard__text-9 h-1.5 w-1.5 rounded-full bg-[#17c653]" />
                    DB: {health.database}
                  </span>
                </div>
              ) : error ? (
                <div
                  id="music-school-dashboard-health-error"
                  className="music-school-dashboard__health-error rounded-lg border border-[#f8285a]/25 bg-[#f8285a]/10 p-3 text-xs lg:text-sm text-[#f8285a]"
                >
                  <p id="music-school-dashboard-health-error-title" className="music-school-dashboard__health-error-title font-normal">
                    {error}
                  </p>
                  <p id="music-school-dashboard-health-error-note" className="music-school-dashboard__health-error-note mt-1 text-[#9a9cae]">
                    กำลังแสดงข้อมูล Mock UI สำหรับการทดสอบหน้าเว็บ
                  </p>
                </div>
              ) : (
                <p
                  id="music-school-dashboard-health-loading"
                  className="music-school-dashboard__empty-note rounded-lg border border-dashed border-[#2b2d38] bg-[#14161c] p-3 text-xs lg:text-sm text-[#9a9cae]"
                >
                  กำลังตรวจสอบการเชื่อมต่อ...
                </p>
              )}
            </div>
          </Card>

          {/* Payroll Shortcut Card */}
          <Card
            id="music-school-dashboard-payroll-shortcut"
            className="music-school-dashboard__card music-school-dashboard__card--payroll p-5"
          >
            <div id="music-school-dashboard-card-header-3" className="music-school-dashboard__card-header flex items-start gap-3.5">
              <div id="music-school-dashboard-card-icon-2" className="music-school-dashboard__card-icon music-school-dashboard__card-icon--primary flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#16181f] text-[#6b6e7f]">
                <i id="music-school-dashboard-icon-4-2" className="music-school-dashboard__icon ri-hand-coin-line text-xl" />
              </div>
              <div id="music-school-dashboard-card-heading-3" className="music-school-dashboard__card-heading min-w-0 flex-1">
                <h3
                  id="music-school-dashboard-payroll-title"
                  className="music-school-dashboard__card-title text-xs lg:text-sm font-normal text-[#f5f5f5]"
                >
                  เงินเดือน & ค่าตอบแทน
                </h3>
                <p id="music-school-dashboard-card-desc-3" className="music-school-dashboard__card-desc mt-1 text-xs lg:text-sm text-[#9a9cae]">
                  จ่ายเงินเดือนพนักงาน หัก 3% ค่าตอบแทนครู และแบบนำส่ง สปส./ภ.ง.ด.
                </p>
              </div>
            </div>

            <div id="music-school-dashboard-card-actions" className="music-school-dashboard__card-actions mt-4">
              <Button
                id="music-school-dashboard-payroll-btn-wrap"
                variant="secondary"
                asChild
                className="music-school-dashboard__payroll-btn-wrap w-full bg-[#16181f] text-[#f5f5f5] hover:bg-[#1b1d26]"
              >
                <Link
                  id="music-school-dashboard-payroll-btn"
                  href="/payroll"
                  className="music-school-dashboard__payroll-btn gap-1.5"
                >
                  <i id="music-school-dashboard-action-icon-3" className="music-school-dashboard__action-icon ri-file-text-line text-xs lg:text-sm" />
                  ไปหน้าเงินเดือนพนักงาน
                </Link>
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
