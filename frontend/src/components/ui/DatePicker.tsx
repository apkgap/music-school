"use client";

import { format, isValid, parseISO } from "date-fns";
import { th } from "date-fns/locale";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import Calendar from "./Calendar";

interface DatePickerProps {
  id?: string;
  value: string; // YYYY-MM-DD or ""
  onChange: (value: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  bookedDates?: Date[];
  className?: string;
}

export default function DatePicker({
  id = "music-school-datepicker",
  value,
  onChange,
  placeholder = "เลือกวันที่",
  allowClear = false,
  bookedDates = [],
  className = "",
}: DatePickerProps) {
  const [open, setOpen] = useState(false);

  const parsed = value ? parseISO(value) : undefined;
  const selectedDate = parsed && isValid(parsed) ? parsed : undefined;

  const handleSelect = (day: Date | undefined) => {
    if (!day) {
      if (allowClear) onChange("");
      setOpen(false);
      return;
    }
    onChange(format(day, "yyyy-MM-dd"));
    setOpen(false);
  };

  return (
    <div
      id={id}
      className={`music-school-datepicker relative inline-block ${className}`}
    >
      <Popover open={open} onOpenChange={setOpen}>
        <div
          id={`${id}-control`}
          className="music-school-datepicker__control flex items-center gap-1"
        >
          <PopoverTrigger asChild>
            <button
              id={`${id}-trigger`}
              type="button"
              aria-expanded={open}
              className="music-school-datepicker__trigger inline-flex w-full items-center justify-between gap-2 rounded-lg bg-[#16181f] px-3 py-2 text-left text-xs lg:text-sm text-[#f5f5f5] transition hover:bg-[#1b1d26] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]"
            >
              <span
                id={`${id}-label`}
                className="music-school-datepicker__label inline-flex items-center gap-2 truncate"
              >
                <i
                  id={`${id}-icon`}
                  className="music-school-datepicker__icon ri-calendar-2-line text-xs lg:text-sm text-[#1b84ff]"
                  aria-hidden="true"
                />
                {selectedDate ? (
                  <span
                    id={`${id}-value`}
                    className="music-school-datepicker__value font-normal text-[#f5f5f5]"
                  >
                    {format(selectedDate, "d MMM yyyy", { locale: th })}
                  </span>
                ) : (
                  <span
                    id={`${id}-placeholder`}
                    className="music-school-datepicker__placeholder text-[#6b6e7f]"
                  >
                    {placeholder}
                  </span>
                )}
              </span>
              <i
                id={`${id}-arrow`}
                className={`music-school-datepicker__arrow ${
                  open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"
                } text-xs lg:text-sm text-[#6b6e7f]`}
                aria-hidden="true"
              />
            </button>
          </PopoverTrigger>

          {allowClear && selectedDate && (
            <button
              id={`${id}-clear-btn`}
              type="button"
              onClick={() => onChange("")}
              title="ล้างวันที่"
              className="music-school-datepicker__clear-btn inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#16181f] text-[#9a9cae] transition hover:bg-[#1b1d26] hover:text-[#f8285a] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]"
            >
              <i
                id={`${id}-clear-icon`}
                className="music-school-datepicker__clear-icon ri-close-line text-xs lg:text-sm"
              />
            </button>
          )}
        </div>

        <PopoverContent
          id={`${id}-popover`}
          className="music-school-datepicker__popover w-auto border-0 bg-transparent p-0 shadow-2xl shadow-black/60"
        >
          <Calendar
            id={`${id}-calendar`}
            mode="single"
            selected={selectedDate}
            defaultMonth={selectedDate ?? new Date(2026, 11, 6)}
            onSelect={handleSelect}
            bookedDates={bookedDates}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
