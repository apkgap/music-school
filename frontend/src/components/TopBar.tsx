"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSchoolData } from "@/hooks/useSchoolData";
import { NAV_GROUPS } from "@/lib/navigation";
import type { User } from "@/types/models";
import StatusBadge from "./StatusBadge";

const QUICK_LINKS = [
  { label: "Overview", href: "/", icon: "ri-dashboard-line" },
  { label: "ตารางเรียน", href: "/schedules", icon: "ri-calendar-schedule-line" },
  { label: "นักเรียน", href: "/students", icon: "ri-group-line" },
  { label: "คอร์สเรียน", href: "/courses", icon: "ri-book-open-line" },
  { label: "ห้องเรียน", href: "/rooms", icon: "ri-door-open-line" },
  { label: "สาขาประจำ", href: "/branches", icon: "ri-building-2-line" },
  { label: "ความถนัดดนตรี", href: "/specialties", icon: "ri-music-2-line" },
  { label: "ครูผู้สอน", href: "/teachers", icon: "ri-user-star-line" },
  { label: "บันทึกผลการเรียน", href: "/lesson-logs", icon: "ri-file-list-3-line" },
];

function getBreadcrumb(pathname: string): { section: string; page: string } {
  if (pathname === "/") return { section: "Dashboard", page: "Overview" };
  if (pathname === "/students") return { section: "Management", page: "นักเรียน" };
  if (pathname === "/students/analytics") {
    return { section: "Management", page: "วิเคราะห์นักเรียน" };
  }
  if (pathname.startsWith("/students/")) {
    return { section: "Management", page: "รายละเอียดนักเรียน" };
  }
  if (pathname === "/teachers") return { section: "Management", page: "ครูผู้สอน" };
  if (pathname.startsWith("/teachers/")) {
    const page = pathname === "/teachers/new"
      ? "เพิ่มครูผู้สอน"
      : pathname.endsWith("/edit") ? "แก้ไขข้อมูลครูผู้สอน" : "รายละเอียดครูผู้สอน";
    return { section: "Management", page };
  }
  if (pathname.startsWith("/courses")) {
    return { section: "Management", page: "คอร์สเรียน" };
  }
  if (pathname.startsWith("/rooms")) {
    return { section: "Management", page: "ห้องเรียน" };
  }
  if (pathname.startsWith("/branches")) {
    return { section: "Management", page: "สาขาประจำ" };
  }
  if (pathname.startsWith("/specialties")) {
    return { section: "Management", page: "ความถนัดดนตรี" };
  }
  if (pathname.startsWith("/schedules")) {
    return { section: "Operations", page: "ตารางเรียน" };
  }
  if (pathname.startsWith("/lesson-logs")) {
    return { section: "Operations", page: "บันทึกผลการเรียน" };
  }
  if (pathname.startsWith("/billing")) {
    return { section: "Finance", page: "การเงิน" };
  }
  if (pathname.startsWith("/reports")) {
    return { section: "Finance", page: "รายงาน" };
  }
  if (pathname.startsWith("/settings")) {
    return { section: "Music School", page: "ตั้งค่า" };
  }
  if (pathname === "/payroll/staff-analytics") {
    return { section: "Music School", page: "วิเคราะห์พนักงาน" };
  }
  if (pathname.startsWith("/payroll")) {
    return { section: "Music School", page: "เงินเดือนพนักงาน" };
  }
  if (pathname.startsWith("/performance")) {
    return { section: "Music School", page: "ผลประกอบการ" };
  }
  if (pathname.startsWith("/analytics")) {
    return { section: "Music School", page: "แดชบอร์ดวิเคราะห์" };
  }
  if (pathname.startsWith("/payslips")) {
    return { section: "Music School", page: "สลิปของฉัน" };
  }
  if (pathname.startsWith("/login")) {
    return { section: "Dev", page: "เข้าสู่ระบบ" };
  }
  return { section: "Music School", page: "Admin" };
}

interface TopBarProps {
  currentUser: User;
  onOpenSidebar?: () => void;
}

const toSubNavSlug = (href: string) =>
  href.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "") || "home";

export default function TopBar({ onOpenSidebar, currentUser }: TopBarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: schoolData } = useSchoolData();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("music-school:theme");
      if (saved === "light" || saved === "dark") {
        setTheme(saved);
        document.documentElement.classList.remove("dark", "light");
        document.documentElement.classList.add(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.remove("dark", "light");
    document.documentElement.classList.add(next);
    try {
      window.localStorage.setItem("music-school:theme", next);
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    QUICK_LINKS.forEach((item) => {
      router.prefetch(item.href);
    });
  }, [router]);

  useEffect(() => {
    setNotifOpen(false);
    setAppsOpen(false);
    setPendingHref(null);
  }, [pathname]);

  const crumb = getBreadcrumb(pathname);
  const sectionSubNav = NAV_GROUPS.flatMap((group) => group.items).find(
    (item) => item.children?.length &&
      (pathname === item.href || pathname.startsWith(item.href + "/"))
  )?.children;
  const lowPackages = schoolData.packages.filter(
    (p) => p.status === "active" && p.remaining_sessions <= 2
  );

  return (
    <header
      id="music-school-topbar"
      className="music-school-topbar sticky top-0 z-30 bg-[#0d0e12]"
    >
      {/* Top Breadcrumb Header */}
      <div
        id="music-school-topbar-bar"
        className="music-school-topbar__bar flex h-14 items-center justify-between border-b border-[#1e2028] px-4 sm:px-6 lg:px-8"
      >
        <div
          id="music-school-topbar-left"
          className="music-school-topbar__left flex items-center gap-3"
        >
          <button
            id="music-school-topbar-menu-btn"
            type="button"
            onClick={onOpenSidebar}
            className="music-school-topbar__menu-btn flex h-8 w-8 items-center justify-center rounded-lg bg-[#16181f] text-[#9a9cae] transition hover:bg-[#1b1d26] hover:text-[#f5f5f5] lg:hidden"
            aria-label="เปิดเมนู"
          >
            <i id="music-school-topbar-menu-icon" className="music-school-topbar__menu-icon ri-menu-line text-base" />
          </button>

          <nav
            id="music-school-topbar-breadcrumb"
            aria-label="Breadcrumb"
            className="music-school-topbar__breadcrumb flex items-center gap-1.5 text-xs lg:text-sm sm:text-[13px]"
          >
            <Link
              id="music-school-topbar-breadcrumb-home"
              href="/"
              className="music-school-topbar__breadcrumb-link flex items-center gap-1 text-[#6b6e7f] transition-colors hover:text-[#f5f5f5]"
            >
              <i id="music-school-topbar-breadcrumb-home-icon" className="music-school-topbar__breadcrumb-home-icon ri-home-4-line text-xs lg:text-sm" />
              <span id="music-school-topbar-breadcrumb-home-label" className="music-school-topbar__breadcrumb-home-label hidden sm:inline">
                Music School
              </span>
            </Link>
            <i id="music-school-topbar-breadcrumb-sep" className="music-school-topbar__breadcrumb-sep ri-arrow-right-s-line text-[#6b6e7f]" />
            <span
              id="music-school-topbar-breadcrumb-section"
              className="music-school-topbar__breadcrumb-section hidden text-[#9a9cae] sm:inline"
            >
              {crumb.section}
            </span>
            <i id="music-school-topbar-breadcrumb-sep-2" className="music-school-topbar__breadcrumb-sep hidden text-[#6b6e7f] sm:inline ri-arrow-right-s-line" />
            <span
              id="music-school-topbar-breadcrumb-page"
              className="music-school-topbar__breadcrumb-page font-normal text-[#f5f5f5]"
            >
              {crumb.page}
            </span>
          </nav>
        </div>

        {/* Right Icon Buttons & User Badge */}
        <div
          id="music-school-topbar-actions"
          className="music-school-topbar__actions relative flex items-center gap-2"
        >
          <button
            id="music-school-topbar-theme-btn"
            type="button"
            onClick={toggleTheme}
            title={theme === "dark" ? "สลับเป็น Light Mode" : "สลับเป็น Dark Mode"}
            aria-label={theme === "dark" ? "สลับเป็น Light Mode" : "สลับเป็น Dark Mode"}
            className="music-school-topbar__theme-btn flex h-8 w-8 items-center justify-center rounded-lg bg-[#16181f] text-[#9a9cae] transition hover:bg-[#1b1d26] hover:text-[#f5f5f5]"
          >
            <i
              id="music-school-topbar-icon" className={`music-school-topbar__icon text-xs lg:text-sm ${
                theme === "dark"
                  ? "ri-sun-line text-[#f6c000]"
                  : "ri-moon-line text-[#1b84ff]"
              }`}
              aria-hidden="true"
            />
          </button>

          <Link
            id="music-school-topbar-search-link"
            href="/students"
            title="ค้นหานักเรียน"
            className="music-school-topbar__search-btn flex h-8 w-8 items-center justify-center rounded-lg bg-[#16181f] text-[#9a9cae] transition hover:bg-[#1b1d26] hover:text-[#f5f5f5]"
          >
            <i id="music-school-topbar-search-icon" className="music-school-topbar__search-icon ri-search-line text-xs lg:text-sm" />
          </Link>

          <button
            id="music-school-topbar-notif-btn"
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setAppsOpen(false);
            }}
            aria-expanded={notifOpen}
            title="แจ้งเตือนแพ็กเกจใกล้หมด"
            className="music-school-topbar__notif-btn relative flex h-8 w-8 items-center justify-center rounded-lg bg-[#16181f] text-[#9a9cae] transition hover:bg-[#1b1d26] hover:text-[#f5f5f5]"
          >
            <i id="music-school-topbar-notif-icon" className="music-school-topbar__notif-icon ri-notification-3-line text-xs lg:text-sm" />
            {lowPackages.length > 0 && (
              <span
                id="music-school-topbar-notif-dot"
                className="music-school-topbar__notif-dot absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#f6c000]"
              />
            )}
          </button>

          <button
            id="music-school-topbar-apps-btn"
            type="button"
            onClick={() => {
              setAppsOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-expanded={appsOpen}
            title="เมนูลัด"
            className="music-school-topbar__apps-btn flex h-8 w-8 items-center justify-center rounded-lg bg-[#16181f] text-[#9a9cae] transition hover:bg-[#1b1d26] hover:text-[#f5f5f5]"
          >
            <i id="music-school-topbar-apps-icon" className="music-school-topbar__apps-icon ri-apps-2-line text-xs lg:text-sm" />
          </button>

            <div
              id="music-school-topbar-user-link"
              className="music-school-topbar__user-link hidden items-center gap-2 rounded-lg bg-[#16181f] py-1 pl-2.5 pr-1.5 sm:flex"
            >
              <span
                id="music-school-topbar-user-name"
                className="music-school-topbar__user-name max-w-[120px] truncate text-xs lg:text-sm font-normal text-[#f5f5f5]"
              >
                {currentUser.full_name}
              </span>
              <StatusBadge
                id="music-school-topbar-user-role"
                value={currentUser.role}
              />
            </div>

          {/* Notifications Dropdown */}
          {notifOpen && (
            <div
              id="music-school-topbar-notif-popover"
              className="music-school-topbar__notif-popover absolute right-0 top-11 z-40 w-72 rounded-xl border border-[#1e2028] bg-[#111217] p-3 shadow-2xl"
            >
              <div
                id="music-school-topbar-notif-header"
                className="music-school-topbar__notif-header mb-2.5 flex items-center justify-between"
              >
                <span id="music-school-topbar-notif-title" className="music-school-topbar__notif-title text-xs lg:text-sm font-normal text-[#f5f5f5]">
                  แพ็กเกจใกล้หมด
                </span>
                <span
                  id="music-school-topbar-notif-count"
                  className="music-school-topbar__notif-count rounded-full bg-[#a855f7]/15 px-2 py-0.5 text-xs lg:text-sm font-normal text-[#c084fc]"
                >
                  {lowPackages.length} รายการ
                </span>
              </div>
              {lowPackages.length === 0 ? (
                <p
                  id="music-school-topbar-notif-empty"
                  className="music-school-topbar__notif-empty py-3 text-center text-xs lg:text-sm text-[#6b6e7f]"
                >
                  ไม่มีแพ็กเกจใกล้หมด
                </p>
              ) : (
                <div
                  id="music-school-topbar-notif-list"
                  className="music-school-topbar__notif-list space-y-2"
                >
                  {lowPackages.map((pkg, _idx) => {
                    const student = schoolData.users.find(
                      (u) => u.id === pkg.student_id
                    );
                    const course = schoolData.courses.find(
                      (c) => c.id === pkg.course_id
                    );
                    return (
                      <Link
                        key={pkg.id}
                        id={`music-school-topbar-notif-item-${pkg.id}`}
                        href={`/students/${pkg.student_id}`}
                        onClick={() => setNotifOpen(false)}
                        className="music-school-topbar__notif-item block rounded-lg bg-[#16181f] p-2.5 text-xs lg:text-sm transition hover:bg-[#1b1d26]"
                      >
                        <p id={`music-school-topbar-notif-student-${_idx}`} className="music-school-topbar__notif-student font-normal text-[#f5f5f5]">
                          {student?.full_name}
                        </p>
                        <p id={`music-school-topbar-notif-meta-${_idx}`} className="music-school-topbar__notif-meta mt-0.5 text-[#9a9cae]">
                          {course?.title} • เหลือ{" "}
                          <span id={`music-school-topbar-notif-remaining-${_idx}`} className="music-school-topbar__notif-remaining font-normal text-[#f6c000]">
                            {pkg.remaining_sessions} ครั้ง
                          </span>
                        </p>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Quick Apps Dropdown */}
          {appsOpen && (
            <div
              id="music-school-topbar-apps-popover"
              className="music-school-topbar__apps-popover absolute right-0 top-11 z-40 w-64 rounded-xl border border-[#1e2028] bg-[#111217] p-3 shadow-2xl"
            >
              <p
                id="music-school-topbar-apps-title"
                className="music-school-topbar__apps-title mb-2.5 text-xs lg:text-sm font-normal text-[#f5f5f5]"
              >
                เมนูลัด
              </p>
              <div
                id="music-school-topbar-apps-grid"
                className="music-school-topbar__apps-grid grid grid-cols-2 gap-2"
              >
                {QUICK_LINKS.slice(1).map((item, _idx) => {
                  const itemSlug = toSubNavSlug(item.href);
                  return (
                    <Link
                      key={item.href}
                      id={`music-school-topbar-app-${itemSlug}`}
                      href={item.href}
                      onClick={() => setAppsOpen(false)}
                      className="music-school-topbar__app-item flex items-center gap-2 rounded-lg bg-[#16181f] px-2.5 py-2 text-xs lg:text-sm font-normal text-[#9a9cae] transition hover:bg-[#1b1d26] hover:text-[#f5f5f5]"
                    >
                      <i
                        id={`music-school-topbar-app-icon-${_idx}`} className={`music-school-topbar__app-icon ${item.icon} text-xs lg:text-sm text-[#1b84ff]`}
                      />
                      <span id={`music-school-topbar-app-label-${_idx}`} className="music-school-topbar__app-label truncate">
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {sectionSubNav?.length ? (
        <div
          id="music-school-topbar-subnav-wrap"
          className="music-school-topbar__subnav-wrap overflow-x-auto border-b border-[#1e2028] bg-[#0d0e12] px-4 sm:px-6 lg:px-8"
        >
          <nav
            id="music-school-topbar-subnav"
            className="music-school-topbar__subnav flex items-center gap-5"
            aria-label="เมนูย่อย"
          >
            {sectionSubNav.map((item, _idx) => {
              const isCurrent = pathname === item.href || pathname.startsWith(item.href + "/");
              const isActive = pendingHref ? pendingHref === item.href : isCurrent;
              const itemSlug = toSubNavSlug(item.href);

              return (
                <Link
                  key={item.href}
                  id={`music-school-topbar-subnav-item-${itemSlug}`}
                  href={item.href}
                  aria-current={pathname === item.href ? "page" : undefined}
                  prefetch
                  onClick={() => setPendingHref(item.href)}
                  className={`music-school-topbar__subnav-item my-1.5 inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-normal transition-colors ${
                    isActive
                      ? "music-school-topbar__subnav-item--active bg-[#1b1d26] text-white"
                      : "text-[#9a9cae] hover:bg-[#16181f] hover:text-[#f5f5f5]"
                  }`}
                >
                  <i
                    id={`music-school-topbar-subnav-icon-${_idx}`} className={`music-school-topbar__subnav-icon ${item.icon} text-xs lg:text-sm ${
                      isActive ? "text-[#1b84ff]" : "text-[#6b6e7f]"
                    }`}
                  />
                  <span id={`music-school-topbar-subnav-label-${_idx}`} className="music-school-topbar__subnav-label">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
