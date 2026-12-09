"use client";

import StaffAnalyticsSection from "@/components/reports/StaffAnalyticsSection";
import PageSkeleton from "@/components/PageSkeleton";
import { useCurrentUser } from "@/hooks/useCurrentUser";

export default function StaffAnalyticsPage() {
  const { user, loading } = useCurrentUser();

  if (loading) {
    return <PageSkeleton variant="cards" />;
  }

  if (user?.role !== "admin") {
    return (
      <div
        id="music-school-staff-analytics"
        className="music-school-staff-analytics mx-auto max-w-7xl space-y-5"
      >
        <div
          id="music-school-staff-analytics-denied"
          className="music-school-staff-analytics__denied rounded-xl border border-[#1e2028] bg-[#111217] p-10 text-center"
        >
          <i
            id="music-school-staff-analytics-denied-icon"
            className="music-school-staff-analytics__denied-icon ri-lock-line text-2xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p
            id="music-school-staff-analytics-denied-text"
            className="music-school-staff-analytics__denied-text mt-2 text-sm font-normal text-[#f5f5f5]"
          >
            เฉพาะผู้ดูแลระบบเท่านั้นที่ดูข้อมูลพนักงานได้
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      id="music-school-staff-analytics"
      className="music-school-staff-analytics mx-auto max-w-7xl space-y-5"
    >
      <StaffAnalyticsSection />
    </div>
  );
}
