import type { UserRole } from "@/types/models";

interface NavItem {
  label: string;
  href: string;
  icon: string;
  badge?: string;
  roles?: UserRole[];
  children?: NavItem[];
}

interface NavGroup {
  id: "DASHBOARD" | "MANAGEMENT" | "SCHOOL_INFO" | "OPERATIONS" | "FINANCE" | "DEV";
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "DASHBOARD",
    title: "DASHBOARD",
    items: [
      { label: "Overview", href: "/", icon: "ri-dashboard-line" },
    ],
  },
  {
    id: "MANAGEMENT",
    title: "MANAGEMENT",
    items: [
      {
        label: "นักเรียน",
        href: "/students",
        icon: "ri-group-line",
        children: [
          {
            label: "เพิ่มนักเรียน",
            href: "/students/new",
            icon: "ri-user-add-line",
          },
          {
            label: "วิเคราะห์นักเรียน",
            href: "/students/analytics",
            icon: "ri-pie-chart-2-line",
          },
        ],
      },
      {
        label: "ครูผู้สอน",
        href: "/teachers",
        icon: "ri-user-star-line",
        children: [
          { label: "เพิ่มครูผู้สอน", href: "/teachers/new", icon: "ri-user-add-line" },
        ],
      },
      { label: "คอร์สเรียน", href: "/courses", icon: "ri-book-open-line" },
    ],
  },
  {
    id: "SCHOOL_INFO",
    title: "ข้อมูลโรงเรียน",
    items: [
      { label: "ห้องเรียน", href: "/rooms", icon: "ri-door-open-line" },
      { label: "สาขาประจำ", href: "/branches", icon: "ri-building-2-line" },
      { label: "ความถนัดดนตรี", href: "/specialties", icon: "ri-music-2-line" },
    ],
  },
  {
    id: "OPERATIONS",
    title: "OPERATIONS",
    items: [
      { label: "ตารางเรียน", href: "/schedules", icon: "ri-calendar-schedule-line" },
      { label: "บันทึกผลการเรียน", href: "/lesson-logs", icon: "ri-file-list-3-line" },
    ],
  },
  {
    id: "FINANCE",
    title: "การเงินและการรายงาน",
    items: [
      {
        label: "การเงิน",
        href: "/billing",
        icon: "ri-bank-card-line",
        roles: ["admin", "teacher"],
      },
      {
        label: "เงินเดือนพนักงาน",
        href: "/payroll",
        icon: "ri-hand-coin-line",
        roles: ["admin"],
        children: [
          {
            label: "วิเคราะห์พนักงาน",
            href: "/payroll/staff-analytics",
            icon: "ri-user-chart-line",
          },
        ],
      },
      { label: "สลิปของฉัน", href: "/payslips", icon: "ri-file-text-line" },
      {
        label: "รายงาน",
        href: "/reports",
        icon: "ri-bar-chart-2-line",
        roles: ["admin", "teacher"],
      },
      {
        label: "แดชบอร์ดวิเคราะห์",
        href: "/analytics",
        icon: "ri-line-chart-line",
        roles: ["admin", "teacher"],
      },
      {
        label: "ผลประกอบการ",
        href: "/performance",
        icon: "ri-fund-line",
        roles: ["admin", "teacher"],
      },
      { label: "ตั้งค่า", href: "/settings", icon: "ri-settings-3-line" },
    ],
  },
];
