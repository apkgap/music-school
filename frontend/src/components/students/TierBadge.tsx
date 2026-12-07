"use client";

import type { StudentTier } from "@/types/models";

interface TierBadgeProps {
  id?: string;
  tier?: StudentTier | string | null;
}

const TIER_STYLE: Record<string, string> = {
  SSS: "bg-[#f59e0b] text-white",
  SS: "bg-[#9333ea] text-white",
  S: "bg-[#6366f1] text-white",
  A: "bg-[#1b84ff] text-white",
  B: "bg-[#16a34a] text-white",
  C: "bg-[#64748b] text-white",
  D: "bg-[#475569] text-white",
};

export default function TierBadge({ id, tier }: TierBadgeProps) {
  if (!tier) return null;
  const key = String(tier).toUpperCase();
  const cls = TIER_STYLE[key] ?? "bg-[#64748b] text-white";

  return (
    <span
      id={id}
      className={`music-school-tier-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-normal tracking-wide ${cls}`}
      title={`Student Tier ${key} (เฉพาะครูผู้สอนและ Admin)`}
    >
      <i id="music-school-tier-badge-icon" className="music-school-tier-badge__icon ri-vip-crown-line text-xs lg:text-sm" aria-hidden="true" />
      Tier {key}
    </span>
  );
}
