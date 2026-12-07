"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface SearchableSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  id: string;
  value: string;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  allValue?: string;
  allowClear?: boolean;
  onChange: (value: string) => void;
  className?: string;
  triggerClassName?: string;
}

export default function SearchableSelect({
  id,
  value,
  options,
  placeholder = "ทั้งหมด",
  searchPlaceholder = "ค้นหา...",
  emptyText = "ไม่พบข้อมูล",
  allValue = "",
  allowClear = true,
  onChange,
  className = "",
  triggerClassName = "",
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const hay = `${opt.label} ${opt.sublabel ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(focusTimer);
  }, [open]);

  return (
    <div
      id={`${id}-wrap`}
      className={`music-school-searchable-select relative ${className}`}
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            aria-haspopup="listbox"
            aria-expanded={open}
            className={`music-school-searchable-select__btn flex min-w-[170px] items-center justify-between gap-2 rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2 text-left text-xs lg:text-sm text-[#f5f5f5] transition hover:bg-[#1b1d26] focus:outline-none focus:ring-1 focus:ring-[#1b84ff] ${triggerClassName}`}
          >
            <span
              id={`${id}-label`}
              className="music-school-searchable-select__text truncate"
            >
              {selectedOption ? selectedOption.label : placeholder}
            </span>
            <span
              id={`${id}-controls`}
              className="music-school-searchable-select__text-2 flex shrink-0 items-center gap-1"
            >
              {allowClear && selectedOption && (
                <span
                  id={`${id}-clear`}
                  role="button"
                  tabIndex={0}
                  aria-label="ล้างตัวเลือก"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange(allValue);
                    setOpen(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      e.stopPropagation();
                      onChange(allValue);
                      setOpen(false);
                    }
                  }}
                  className="music-school-searchable-select__text-3 inline-flex h-4 w-4 items-center justify-center rounded text-[#9a9cae] hover:text-[#f5f5f5]"
                >
                  <i
                    id={`${id}-clear-icon`}
                    className="music-school-searchable-select__icon ri-close-line text-xs lg:text-sm"
                    aria-hidden="true"
                  />
                </span>
              )}
              <i
                id={`${id}-arrow`}
                className={`music-school-searchable-select__icon-2 ri-arrow-down-s-line text-xs lg:text-sm text-[#9a9cae] transition-transform ${
                  open ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </span>
          </button>
        </PopoverTrigger>

        <PopoverContent
          id={`${id}-dropdown`}
          className="music-school-searchable-select__box w-64 overflow-hidden border-[#1e2028] bg-[#111217] p-2 shadow-xl"
        >
          <div
            id={`${id}-search-wrap`}
            className="music-school-searchable-select__box-2 relative"
          >
            <i
              id={`${id}-search-icon`}
              className="music-school-searchable-select__icon-3 ri-search-line pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs lg:text-sm text-[#6b6e7f]"
              aria-hidden="true"
            />
            <Input
              ref={inputRef}
              id={`${id}-search`}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="music-school-searchable-select__input h-8 border-[#1e2028] bg-[#16181f] py-1.5 pl-8 pr-2.5 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f]"
            />
          </div>

          <ul
            id={`${id}-list`}
            role="listbox"
            aria-labelledby={id}
            className="music-school-searchable-select__list mt-2 max-h-56 space-y-0.5 overflow-y-auto pr-0.5 text-xs lg:text-sm"
          >
            {allowClear && (
              <li
                id={`${id}-item-all`}
                className="music-school-searchable-select__item"
              >
                <button
                  id={`${id}-option-all`}
                  type="button"
                  role="option"
                  aria-selected={value === allValue}
                  onClick={() => {
                    onChange(allValue);
                    setOpen(false);
                  }}
                  className={`music-school-searchable-select__btn-2 flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition ${
                    value === allValue
                      ? "bg-[#1b84ff] text-white"
                      : "text-[#f5f5f5] hover:bg-[#16181f]"
                  }`}
                >
                  <span
                    id={`${id}-option-all-label`}
                    className="music-school-searchable-select__text-4"
                  >
                    {placeholder}
                  </span>
                  {value === allValue && (
                    <i
                      id={`${id}-option-all-check`}
                      className="music-school-searchable-select__icon-4 ri-check-line text-xs lg:text-sm"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </li>
            )}

            {filteredOptions.length === 0 ? (
              <li
                id={`${id}-empty`}
                className="music-school-searchable-select__item-2 px-2.5 py-3 text-center text-[#6b6e7f]"
              >
                {emptyText}
              </li>
            ) : (
              filteredOptions.map((opt, _idx) => {
                const isSelected = opt.value === value;
                return (
                  <li
                    key={opt.value}
                    id={`${id}-item-${_idx}`}
                    className="music-school-searchable-select__item-3"
                  >
                    <button
                      id={`${id}-option-${_idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`music-school-searchable-select__btn-3 flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                        isSelected
                          ? "bg-[#1b84ff] text-white"
                          : "text-[#f5f5f5] hover:bg-[#16181f]"
                      }`}
                    >
                      <span
                        id={`${id}-option-label-${_idx}`}
                        className="music-school-searchable-select__text-5 min-w-0 truncate"
                      >
                        {opt.label}
                        {opt.sublabel && (
                          <span
                            id={`${id}-option-sublabel-${_idx}`}
                            className={`music-school-searchable-select__text-6 ml-1.5 text-[11px] ${
                              isSelected ? "text-white/80" : "text-[#9a9cae]"
                            }`}
                          >
                            ({opt.sublabel})
                          </span>
                        )}
                      </span>
                      {isSelected && (
                        <i
                          id={`${id}-option-check-${_idx}`}
                          className="music-school-searchable-select__icon-5 ri-check-line shrink-0 text-xs lg:text-sm"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  );
}
