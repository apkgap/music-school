"use client";

import { useState } from "react";
import EmployeesSection from "@/components/payroll/EmployeesSection";
import PayrollReportsSection from "@/components/payroll/PayrollReportsSection";
import PayrollRunSection from "@/components/payroll/PayrollRunSection";
import PositionsSection from "@/components/payroll/PositionsSection";
import PageSkeleton from "@/components/PageSkeleton";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { cn } from "@/lib/utils";

type PayrollTab = "employees" | "runs" | "positions" | "reports";

interface PayrollTabConfig {
  key: PayrollTab;
  label: string;
  icon: string;
}

const TABS: PayrollTabConfig[] = [
  {
    key: "employees",
    label: "พนักงาน",
    icon: "ri-user-3-line",
  },
  {
    key: "runs",
    label: "รอบจ่ายเงิน",
    icon: "ri-money-dollar-circle-line",
  },
  {
    key: "positions",
    label: "ตำแหน่ง",
    icon: "ri-briefcase-4-line",
  },
  {
    key: "reports",
    label: "แบบนำส่ง/รายงาน",
    icon: "ri-file-chart-line",
  },
];

export default function PayrollPage() {
  const { user, loading } = useCurrentUser();
  const isAdmin = user?.role === "admin";
  const [activeTab, setActiveTab] = useState<PayrollTab>("employees");

  if (loading && !user) {
    return <PageSkeleton variant="cards" />;
  }

  if (!isAdmin) {
    return (
      <div
        id="music-school-payroll"
        className="music-school-payroll mx-auto max-w-7xl space-y-5"
      >
        <div
          id="music-school-payroll-header"
          className="music-school-payroll__header"
        >
          <h1
            id="music-school-payroll-title"
            className="music-school-payroll__title text-xl font-normal text-[#f5f5f5] lg:text-2xl"
          >
            เงินเดือนพนักงาน
          </h1>
          <p
            id="music-school-payroll-subtitle"
            className="music-school-payroll__subtitle mt-1 text-xs text-[#9a9cae] lg:text-sm"
          >
            จัดการข้อมูลพนักงาน ตำแหน่ง และรอบการจ่ายเงินเดือนของโรงเรียน
          </p>
        </div>
        <div
          id="music-school-payroll-denied"
          className="music-school-payroll__denied flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-payroll-denied-icon"
            className="music-school-payroll__denied-icon ri-lock-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p
            id="music-school-payroll-denied-title"
            className="music-school-payroll__denied-title mt-2 text-xs font-normal text-[#f5f5f5] lg:text-sm"
          >
            เฉพาะผู้ดูแลระบบเท่านั้นที่เข้าถึงหน้านี้ได้
          </p>
          <p
            id="music-school-payroll-denied-desc"
            className="music-school-payroll__denied-desc mt-1 max-w-md text-xs text-[#9a9cae]"
          >
            ข้อมูลเงินเดือน สิทธิ์การจ้างงาน และรอบการจ่ายเงินเป็นข้อมูลส่วนตัว
            กรุณาติดต่อผู้ดูแลระบบของโรงเรียนหากต้องการเปลี่ยนแปลงข้อมูล
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      id="music-school-payroll"
      className="music-school-payroll mx-auto max-w-7xl space-y-5"
    >
      <div
        id="music-school-payroll-header"
        className="music-school-payroll__header"
      >
        <h1
          id="music-school-payroll-title"
          className="music-school-payroll__title text-xl font-normal text-[#f5f5f5] lg:text-2xl"
        >
          เงินเดือนพนักงาน
        </h1>
        <p
          id="music-school-payroll-subtitle"
          className="music-school-payroll__subtitle mt-1 text-xs text-[#9a9cae] lg:text-sm"
        >
          จัดการข้อมูลพนักงาน ตำแหน่ง และรอบการจ่ายเงินเดือนของโรงเรียน
        </p>
      </div>

      <div
        id="music-school-payroll-tabs"
        role="tablist"
        className="music-school-payroll__tabs flex flex-wrap gap-1.5 rounded-xl border border-[#1e2028] bg-[#111217] p-1.5"
      >
        {TABS.map((tab) => {
          const isActive = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              id={`music-school-payroll-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "music-school-payroll__tab inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-normal transition lg:text-sm",
                isActive
                  ? "music-school-payroll__tab--active bg-[#1b84ff] text-white"
                  : "text-[#9a9cae] hover:bg-[#16181f] hover:text-[#f5f5f5]"
              )}
            >
              <i
                id={`music-school-payroll-tab-icon-${tab.key}`}
                className={cn(
                  "music-school-payroll__tab-icon",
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
        id="music-school-payroll-content"
        className="music-school-payroll__content"
      >
        {activeTab === "employees" && <EmployeesSection />}
        {activeTab === "runs" && <PayrollRunSection />}
        {activeTab === "positions" && <PositionsSection />}
        {activeTab === "reports" && <PayrollReportsSection />}
      </div>
    </div>
  );
}
