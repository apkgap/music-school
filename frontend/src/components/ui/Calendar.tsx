"use client";

import { th } from "date-fns/locale";
import { DayPicker, type DayPickerProps } from "react-day-picker";

export type CalendarProps = DayPickerProps & {
  id?: string;
  bookedDates?: Date[];
  conflictDates?: Date[];
};

export default function Calendar({
  id = "music-school-calendar",
  className = "",
  bookedDates = [],
  conflictDates = [],
  modifiers,
  modifiersClassNames,
  ...props
}: CalendarProps) {
  return (
    <div
      id={id}
      className={`music-school-calendar inline-block rounded-xl border border-[#1e2028] bg-[#111217] p-3 text-[#f5f5f5] ${className}`}
    >
      <DayPicker
        locale={th}
        showOutsideDays
        modifiers={{
          booked: bookedDates,
          conflict: conflictDates,
          ...modifiers,
        }}
        modifiersClassNames={{
          booked:
            "music-school-calendar__day--booked after:absolute after:bottom-1 after:left-1/2 after:h-1 after:w-1 after:-translate-x-1/2 after:rounded-full after:bg-[#17c653]",
          conflict:
            "music-school-calendar__day--conflict bg-[#f8285a]/15 text-[#f8285a] ring-1 ring-[#f8285a]/40",
          ...modifiersClassNames,
        }}
        classNames={{
          months: "music-school-calendar__months flex flex-col gap-4",
          month: "music-school-calendar__month space-y-3",
          month_caption:
            "music-school-calendar__caption relative flex h-8 items-center justify-center",
          caption_label:
            "music-school-calendar__caption-label text-xs lg:text-sm font-normal text-[#f5f5f5]",
          nav: "music-school-calendar__nav flex items-center justify-between",
          button_previous:
            "music-school-calendar__nav-btn music-school-calendar__nav-btn--prev absolute left-0 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#16181f] text-[#9a9cae] transition hover:bg-[#1b1d26] hover:text-[#f5f5f5] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]",
          button_next:
            "music-school-calendar__nav-btn music-school-calendar__nav-btn--next absolute right-0 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#16181f] text-[#9a9cae] transition hover:bg-[#1b1d26] hover:text-[#f5f5f5] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]",
          month_grid: "music-school-calendar__grid w-full border-collapse",
          weekdays: "music-school-calendar__weekdays flex",
          weekday:
            "music-school-calendar__weekday w-9 pb-2 text-center text-xs lg:text-sm font-normal text-[#6b6e7f]",
          week: "music-school-calendar__week mt-1 flex w-full",
          day: "music-school-calendar__day relative h-9 w-9 p-0 text-center text-xs lg:text-sm",
          day_button:
            "music-school-calendar__day-btn relative inline-flex h-9 w-9 items-center justify-center rounded-lg font-normal text-[#f5f5f5] transition hover:bg-[#1b1d26]",
          selected:
            "music-school-calendar__day--selected !bg-[#1b84ff] !text-white rounded-lg font-normal",
          today:
            "music-school-calendar__day--today rounded-lg bg-[#1b84ff]/10 font-normal text-[#1b84ff]",
          outside:
            "music-school-calendar__day--outside text-[#6b6e7f]/50 opacity-60",
          disabled:
            "music-school-calendar__day--disabled text-[#6b6e7f]/40 opacity-40",
        }}
        components={{
          Chevron: ({ orientation }) => (
            <i
              id="music-school-calendar-chevron" className={`music-school-calendar__chevron ${
                orientation === "left"
                  ? "ri-arrow-left-s-line"
                  : "ri-arrow-right-s-line"
              } text-base leading-none`}
              aria-hidden="true"
            />
          ),
        }}
        {...props}
      />
    </div>
  );
}
