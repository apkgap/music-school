"use client";

interface PageSkeletonProps {
  variant?: "cards" | "calendar" | "dashboard" | "detail";
}

export default function PageSkeleton({ variant = "cards" }: PageSkeletonProps) {
  if (variant === "dashboard") {
    return (
      <div
        id="music-school-skeleton-dashboard"
        className="music-school-page-skeleton mx-auto max-w-7xl space-y-6 animate-pulse"
      >
        <div id="music-school-page-skeleton-box" className="music-school-page-skeleton__box space-y-2">
          <div id="music-school-page-skeleton-box-2" className="music-school-page-skeleton__box-2 h-7 w-52 rounded-lg bg-[#16181f]" />
          <div id="music-school-page-skeleton-box-3" className="music-school-page-skeleton__box-3 h-4 w-80 rounded-lg bg-[#16181f]" />
        </div>
        <div id="music-school-page-skeleton-box-4" className="music-school-page-skeleton__box-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              id={`music-school-page-skeleton-box-5-${i}`} className="music-school-page-skeleton__box-5 h-28 rounded-xl border border-[#1e2028] bg-[#111217] p-5"
            >
              <div id={`music-school-page-skeleton-box-6-${i}`} className="music-school-page-skeleton__box-6 h-3.5 w-24 rounded bg-[#16181f]" />
              <div id={`music-school-page-skeleton-box-7-${i}`} className="music-school-page-skeleton__box-7 mt-4 h-7 w-20 rounded bg-[#16181f]" />
            </div>
          ))}
        </div>
        <div id="music-school-page-skeleton-box-8" className="music-school-page-skeleton__box-8 grid gap-6 lg:grid-cols-3">
          <div id="music-school-page-skeleton-box-9" className="music-school-page-skeleton__box-9 h-72 rounded-xl border border-[#1e2028] bg-[#111217] lg:col-span-2" />
          <div id="music-school-page-skeleton-box-10" className="music-school-page-skeleton__box-10 h-72 rounded-xl border border-[#1e2028] bg-[#111217]" />
        </div>
      </div>
    );
  }

  if (variant === "calendar") {
    return (
      <div
        id="music-school-skeleton-calendar"
        className="music-school-page-skeleton__box-11 mx-auto max-w-7xl space-y-5 animate-pulse"
      >
        <div id="music-school-page-skeleton-box-12" className="music-school-page-skeleton__box-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div id="music-school-page-skeleton-box-13" className="music-school-page-skeleton__box-13 space-y-2">
            <div id="music-school-page-skeleton-box-14" className="music-school-page-skeleton__box-14 h-7 w-44 rounded-lg bg-[#16181f]" />
            <div id="music-school-page-skeleton-box-15" className="music-school-page-skeleton__box-15 h-4 w-72 rounded-lg bg-[#16181f]" />
          </div>
          <div id="music-school-page-skeleton-box-16" className="music-school-page-skeleton__box-16 h-9 w-32 rounded-lg bg-[#16181f]" />
        </div>
        <div id="music-school-page-skeleton-box-17" className="music-school-page-skeleton__box-17 grid gap-5 xl:grid-cols-12">
          <div id="music-school-page-skeleton-box-18" className="music-school-page-skeleton__box-18 space-y-4 xl:col-span-3">
            <div id="music-school-page-skeleton-box-19" className="music-school-page-skeleton__box-19 h-44 rounded-xl border border-[#1e2028] bg-[#111217]" />
            <div id="music-school-page-skeleton-box-20" className="music-school-page-skeleton__box-20 h-80 rounded-xl border border-[#1e2028] bg-[#111217]" />
          </div>
          <div id="music-school-page-skeleton-box-21" className="music-school-page-skeleton__box-21 h-[560px] rounded-xl border border-[#1e2028] bg-[#111217] xl:col-span-9" />
        </div>
      </div>
    );
  }

  if (variant === "detail") {
    return (
      <div
        id="music-school-skeleton-detail"
        className="music-school-page-skeleton__box-22 mx-auto max-w-5xl space-y-6 animate-pulse"
      >
        <div id="music-school-page-skeleton-box-23" className="music-school-page-skeleton__box-23 flex justify-between">
          <div id="music-school-page-skeleton-box-24" className="music-school-page-skeleton__box-24 h-8 w-40 rounded-lg bg-[#16181f]" />
          <div id="music-school-page-skeleton-box-25" className="music-school-page-skeleton__box-25 h-9 w-36 rounded-lg bg-[#16181f]" />
        </div>
        <div id="music-school-page-skeleton-box-26" className="music-school-page-skeleton__box-26 flex items-center gap-4 rounded-xl border border-[#1e2028] bg-[#111217] p-6">
          <div id="music-school-page-skeleton-box-27" className="music-school-page-skeleton__box-27 h-14 w-14 rounded-full bg-[#16181f]" />
          <div id="music-school-page-skeleton-box-28" className="music-school-page-skeleton__box-28 space-y-2">
            <div id="music-school-page-skeleton-box-29" className="music-school-page-skeleton__box-29 h-6 w-48 rounded bg-[#16181f]" />
            <div id="music-school-page-skeleton-box-30" className="music-school-page-skeleton__box-30 h-4 w-64 rounded bg-[#16181f]" />
          </div>
        </div>
        <div id="music-school-page-skeleton-box-31" className="music-school-page-skeleton__box-31 grid gap-3 sm:grid-cols-2">
          <div id="music-school-page-skeleton-box-32" className="music-school-page-skeleton__box-32 h-32 rounded-xl border border-[#1e2028] bg-[#111217]" />
          <div id="music-school-page-skeleton-box-33" className="music-school-page-skeleton__box-33 h-32 rounded-xl border border-[#1e2028] bg-[#111217]" />
        </div>
      </div>
    );
  }

  return (
    <div
      id="music-school-skeleton-cards"
      className="music-school-page-skeleton__box-34 mx-auto max-w-7xl space-y-5 animate-pulse"
    >
      <div id="music-school-page-skeleton-box-35" className="music-school-page-skeleton__box-35 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div id="music-school-page-skeleton-box-36" className="music-school-page-skeleton__box-36 space-y-2">
          <div id="music-school-page-skeleton-box-37" className="music-school-page-skeleton__box-37 h-7 w-44 rounded-lg bg-[#16181f]" />
          <div id="music-school-page-skeleton-box-38" className="music-school-page-skeleton__box-38 h-4 w-72 rounded-lg bg-[#16181f]" />
        </div>
        <div id="music-school-page-skeleton-box-39" className="music-school-page-skeleton__box-39 h-9 w-32 rounded-lg bg-[#16181f]" />
      </div>
      <div id="music-school-page-skeleton-box-40" className="music-school-page-skeleton__box-40 h-14 rounded-xl border border-[#1e2028] bg-[#111217]" />
      <div id="music-school-page-skeleton-box-41" className="music-school-page-skeleton__box-41 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            id={`music-school-page-skeleton-box-42-${i}`} className="music-school-page-skeleton__box-42 flex h-44 flex-col justify-between rounded-xl border border-[#1e2028] bg-[#111217] p-5"
          >
            <div id={`music-school-page-skeleton-box-43-${i}`} className="music-school-page-skeleton__box-43 space-y-2.5">
              <div id={`music-school-page-skeleton-box-44-${i}`} className="music-school-page-skeleton__box-44 flex justify-between">
                <div id={`music-school-page-skeleton-box-45-${i}`} className="music-school-page-skeleton__box-45 h-5 w-24 rounded-md bg-[#16181f]" />
                <div id={`music-school-page-skeleton-box-46-${i}`} className="music-school-page-skeleton__box-46 h-5 w-16 rounded-full bg-[#16181f]" />
              </div>
              <div id={`music-school-page-skeleton-box-47-${i}`} className="music-school-page-skeleton__box-47 h-5 w-3/4 rounded bg-[#16181f]" />
              <div id={`music-school-page-skeleton-box-48-${i}`} className="music-school-page-skeleton__box-48 h-4 w-full rounded bg-[#16181f]" />
            </div>
            <div id={`music-school-page-skeleton-box-49-${i}`} className="music-school-page-skeleton__box-49 h-9 rounded-lg bg-[#16181f]" />
          </div>
        ))}
      </div>
    </div>
  );
}
