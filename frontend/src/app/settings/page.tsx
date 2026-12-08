"use client";

import { useState, type ComponentType } from "react";
import AuditLogSection from "@/components/settings/AuditLogSection";
import HolidaysSection from "@/components/settings/HolidaysSection";
import PasswordSection from "@/components/settings/PasswordSection";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { cn } from "@/lib/utils";

type SettingsTab = "holidays" | "password" | "audit";

interface TabConfig {
  key: SettingsTab;
  label: string;
  icon: string;
  adminOnly?: boolean;
  component: ComponentType<{ isAdmin: boolean }>;
}

const TABS: TabConfig[] = [
  {
    key: "holidays",
    label: "วันหยุด",
    icon: "ri-calendar-event-line",
    component: HolidaysSection,
  },
  {
    key: "password",
    label: "เปลี่ยนรหัสผ่าน",
    icon: "ri-lock-password-line",
    component: PasswordSection,
  },
  {
    key: "audit",
    label: "ประวัติการใช้งาน",
    icon: "ri-history-line",
    adminOnly: true,
    component: AuditLogSection,
  },
];

export default function SettingsPage() {
  const { user } = useCurrentUser();
  const isAdmin = user?.role === "admin";
  const [activeTab, setActiveTab] = useState<SettingsTab>("holidays");

  const visibleTabs = TABS.filter((tab) => !tab.adminOnly || isAdmin);
  const ActiveSection =
    visibleTabs.find((tab) => tab.key === activeTab)?.component ??
    HolidaysSection;

  return (
    <div
      id="music-school-settings"
      className="music-school-settings mx-auto max-w-7xl space-y-5"
    >
      <div
        id="music-school-settings-header"
        className="music-school-settings__header"
      >
        <h1
          id="music-school-settings-title"
          className="music-school-settings__title text-xl font-normal text-[#f5f5f5] lg:text-2xl"
        >
          ตั้งค่า
        </h1>
        <p
          id="music-school-settings-subtitle"
          className="music-school-settings__subtitle mt-1 text-xs text-[#9a9cae] lg:text-sm"
        >
          จัดการวันหยุดของโรงเรียน เปลี่ยนรหัสผ่านของคุณ
          {isAdmin ? " และตรวจสอบประวัติการใช้งานระบบ" : ""}
        </p>
      </div>

      <div
        id="music-school-settings-tabs"
        role="tablist"
        className="music-school-settings__tabs flex flex-wrap gap-1.5 rounded-xl border border-[#1e2028] bg-[#111217] p-1.5"
      >
        {visibleTabs.map((tab) => {
          const isActive = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              id={`music-school-settings-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "music-school-settings__tab inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-normal transition lg:text-sm",
                isActive
                  ? "music-school-settings__tab--active bg-[#1b84ff] text-white"
                  : "text-[#9a9cae] hover:bg-[#16181f] hover:text-[#f5f5f5]"
              )}
            >
              <i
                id={`music-school-settings-tab-icon-${tab.key}`}
                className={cn(
                  "music-school-settings__tab-icon",
                  tab.icon
                )}
                aria-hidden="true"
              />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        id="music-school-settings-content"
        className="music-school-settings__content"
      >
        <ActiveSection isAdmin={isAdmin} />
      </div>
    </div>
  );
}
