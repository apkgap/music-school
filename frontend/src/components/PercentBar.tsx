"use client";

interface PercentBarProps {
  id?: string;
  percent: number;
  label?: string;
}

export default function PercentBar({ id, percent, label }: PercentBarProps) {
  const safePct = Math.max(0, Math.min(100, Math.round(percent)));
  const displayText = label ?? `${safePct}%`;

  return (
    <div
      id={id}
      className="music-school-percent-bar relative h-[18px] w-full overflow-hidden rounded-full bg-[#f2f2f2] ring-1 ring-inset ring-black/[0.06]"
      role="progressbar"
      aria-valuenow={safePct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        id="music-school-percent-bar-fill" className="music-school-percent-bar__fill h-full rounded-full bg-[#1b84ff] transition-all duration-300"
        style={{ width: `${safePct}%` }}
      />
      <span id="music-school-percent-bar-label" className="music-school-percent-bar__label pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-normal tabular-nums leading-none text-[#1b84ff]">
        {displayText}
      </span>
      <span
        aria-hidden="true"
        id="music-school-percent-bar-label-fill" className="music-school-percent-bar__label-fill pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-normal tabular-nums leading-none text-white transition-all duration-300"
        style={{ clipPath: `inset(0 ${100 - safePct}% 0 0)` }}
      >
        {displayText}
      </span>
    </div>
  );
}
