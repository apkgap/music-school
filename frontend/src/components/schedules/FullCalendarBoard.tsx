"use client";

import FullCalendar, {
  type CalendarRef,
  type DateClickInfo,
  type DatesSetInfo,
  type EventClickInfo,
  type EventDisplayInfo,
  type EventDropInfo,
  type EventInput,
  type EventResizeDoneInfo,
} from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import listPlugin from "@fullcalendar/react/list";
import thLocale from "@fullcalendar/react/locales/th";
import "@fullcalendar/react/skeleton.css";
import classicTheme from "@fullcalendar/react/themes/classic";
import "@fullcalendar/react/themes/classic/palette.css";
import "@fullcalendar/react/themes/classic/theme.css";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import { useMemo, useRef, useState } from "react";
import type {
  Course,
  Schedule,
  ScheduleEnrollment,
  User,
} from "@/types/models";

type CalendarViewType =
  | "dayGridMonth"
  | "timeGridWeek"
  | "timeGridDay"
  | "listWeek";

interface FullCalendarBoardProps {
  schedules: Schedule[];
  enrollments: ScheduleEnrollment[];
  students: User[];
  teachers: User[];
  courses: Course[];
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  onEventClick: (schedule: Schedule) => void;
  onReschedule: (
    scheduleId: string,
    newDate: string,
    newStart?: string,
    newEnd?: string
  ) => boolean;
}

const INSTRUMENT_RING: Record<string, string> = {
  Piano: "ring-[#1b84ff]",
  Guitar: "ring-[#06b6d4]",
  Vocal: "ring-[#f6c000]",
  Drum: "ring-[#a855f7]",
};

const VIEW_TABS: { id: CalendarViewType; label: string; icon: string }[] = [
  { id: "dayGridMonth", label: "เดือน", icon: "ri-calendar-2-line" },
  { id: "timeGridWeek", label: "สัปดาห์", icon: "ri-calendar-event-line" },
  { id: "timeGridDay", label: "วัน", icon: "ri-time-line" },
  { id: "listWeek", label: "รายการ", icon: "ri-list-check-2" },
];

function formatHHMM(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

function formatYYYYMMDD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function FullCalendarBoard({
  schedules,
  enrollments,
  students,
  teachers,
  courses,
  selectedDate,
  onSelectDate,
  onEventClick,
  onReschedule,
}: FullCalendarBoardProps) {
  const calendarRef = useRef<CalendarRef | null>(null);
  const [currentView, setCurrentView] =
    useState<CalendarViewType>("dayGridMonth");
  const [title, setTitle] = useState("ธันวาคม 2569");

  const { enrollmentsBySchedule, studentsById, coursesById, teachersById } =
    useMemo(() => {
      const enrMap = new Map<string, ScheduleEnrollment[]>();
      for (const e of enrollments) {
        if (e.status !== "enrolled") continue;
        const arr = enrMap.get(e.schedule_id);
        if (arr) arr.push(e);
        else enrMap.set(e.schedule_id, [e]);
      }

      return {
        enrollmentsBySchedule: enrMap,
        studentsById: new Map(students.map((s) => [s.id, s])),
        coursesById: new Map(courses.map((c) => [c.id, c])),
        teachersById: new Map(teachers.map((t) => [t.id, t])),
      };
    }, [enrollments, students, courses, teachers]);

  const dayStudentsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        avatarUrl?: string;
        ringClass: string;
        tooltip: string;
      }[]
    >();

    const sorted = [...schedules].sort((a, b) =>
      a.start_time.localeCompare(b.start_time)
    );

    for (const sch of sorted) {
      const course = coursesById.get(sch.course_id);
      const instRing =
        INSTRUMENT_RING[course?.instrument ?? ""] ?? "ring-[#1b84ff]";
      const ringClass =
        sch.status === "completed"
          ? "ring-[#17c653]"
          : sch.status === "no_show" || sch.status === "cancelled"
          ? "ring-[#f8285a] opacity-65"
          : instRing;

      const schEnrollments = enrollmentsBySchedule.get(sch.id) ?? [];
      if (schEnrollments.length === 0) continue;

      const list = map.get(sch.scheduled_date) ?? [];
      for (const enr of schEnrollments) {
        const student = studentsById.get(enr.student_id);
        const name = student?.full_name || "นักเรียน";
        list.push({
          key: enr.id,
          name,
          avatarUrl: student?.avatar_url,
          ringClass,
          tooltip: `${sch.start_time} ${name} (${course?.instrument ?? "-"})`,
        });
      }
      map.set(sch.scheduled_date, list);
    }

    return map;
  }, [schedules, enrollmentsBySchedule, studentsById, coursesById]);

  const events: EventInput[] = useMemo(
    () =>
      schedules.map((sch) => {
        const course = coursesById.get(sch.course_id);
        const teacher = teachersById.get(sch.teacher_id);
        const activeEnrolled = enrollmentsBySchedule.get(sch.id) ?? [];
        const firstStudent = activeEnrolled[0]
          ? studentsById.get(activeEnrolled[0].student_id)
          : undefined;

        const displayTitle =
          sch.class_type === "group"
            ? `${sch.title || course?.title || "คลาสกลุ่ม"} (${
                activeEnrolled.length
              }/${sch.max_students})`
            : firstStudent?.full_name || "นักเรียน";

        const canEdit = sch.status === "scheduled";

        return {
          id: sch.id,
          title: displayTitle,
          start: `${sch.scheduled_date}T${sch.start_time}:00`,
          end: `${sch.scheduled_date}T${sch.end_time}:00`,
          editable: canEdit,
          durationEditable: canEdit,
          extendedProps: {
            schedule: sch,
            instrument: course?.instrument || "Other",
            courseTitle: course?.title || "",
            teacherName: teacher?.full_name || "",
            enrolledCount: activeEnrolled.length,
          },
        };
      }),
    [schedules, enrollmentsBySchedule, studentsById, teachersById, coursesById]
  );

  const handlePrev = () => calendarRef.current?.getApi().prev();
  const handleNext = () => calendarRef.current?.getApi().next();
  const handleToday = () => calendarRef.current?.getApi().today();

  const handleViewChange = (view: CalendarViewType) => {
    setCurrentView(view);
    calendarRef.current?.getApi().changeView(view);
  };

  const handleDatesSet = (info: DatesSetInfo) => {
    setTitle(info.view.title);
  };

  const handleDateClick = (info: DateClickInfo) => {
    onSelectDate(info.dateStr.slice(0, 10));
  };

  const handleEventClick = (info: EventClickInfo) => {
    const sch = info.event.extendedProps.schedule as Schedule | undefined;
    if (sch) onEventClick(sch);
  };

  const handleEventDrop = (info: EventDropInfo) => {
    if (!info.event.start) return;
    const newDate = formatYYYYMMDD(info.event.start);
    const startTime =
      currentView !== "dayGridMonth"
        ? formatHHMM(info.event.start)
        : undefined;
    const endTime =
      currentView !== "dayGridMonth" && info.event.end
        ? formatHHMM(info.event.end)
        : undefined;

    const ok = onReschedule(info.event.id, newDate, startTime, endTime);
    if (!ok) {
      info.revert();
    }
  };

  const handleEventResize = (info: EventResizeDoneInfo) => {
    if (!info.event.start || !info.event.end) return;
    const newDate = formatYYYYMMDD(info.event.start);
    const ok = onReschedule(
      info.event.id,
      newDate,
      formatHHMM(info.event.start),
      formatHHMM(info.event.end)
    );
    if (!ok) {
      info.revert();
    }
  };

  const renderDayCellContent = (info: {
    date: Date;
    dayNumberText: string;
    view: { type: string };
  }) => {
    if (info.view.type !== "dayGridMonth") {
      return info.dayNumberText;
    }

    const dateStr = formatYYYYMMDD(info.date);
    const items = dayStudentsMap.get(dateStr) ?? [];
    const visible = items.slice(0, 3);
    const overflow = items.length - 3;

    return (
      <div id="music-school-fullcalendar" className="music-school-fullcalendar__day-cell flex w-full flex-col gap-2 py-0.5">
        <div id="music-school-fullcalendar-box" className="music-school-fullcalendar__box flex items-center justify-end">
          <span id="music-school-fullcalendar-day-num" className="music-school-fullcalendar__day-num text-xs lg:text-sm font-normal text-[#111827]">
            {info.dayNumberText}
          </span>
        </div>
        {items.length > 0 && (
          <div
            id={`music-school-fc-avatars-${dateStr}`}
            className="music-school-fullcalendar__avatars flex flex-wrap items-center -space-x-1.5 pt-0.5"
          >
            {visible.map((item, _idx) => (
              <span
                key={item.key}
                title={item.tooltip}
                id={`music-school-fullcalendar-avatar-${_idx}`} className={`music-school-fullcalendar__avatar relative inline-flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-[#e5e7eb] text-xs lg:text-sm text-[#111827] ring-2 ${item.ringClass} shadow-xs`}
              >
                {item.avatarUrl ? (
                  <img
                    src={item.avatarUrl}
                    alt={item.name}
                    id={`music-school-fullcalendar-img-${_idx}`} className="music-school-fullcalendar__img h-full w-full object-cover"
                  />
                ) : (
                  <i id={`music-school-fullcalendar-icon-${_idx}`} className="music-school-fullcalendar__icon ri-user-3-fill" aria-hidden="true" />
                )}
              </span>
            ))}
            {overflow > 0 && (
              <span
                title={`และอีก ${overflow} คน (ทั้งหมด ${items.length} คน)`}
                id="music-school-fullcalendar-avatar-more" className="music-school-fullcalendar__avatar-more relative inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#111827] px-1 text-xs lg:text-sm font-normal text-white shadow-xs"
              >
                +{overflow}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderEventContent = (info: EventDisplayInfo) => {
    const sch = info.event.extendedProps.schedule as Schedule;
    const instrument = info.event.extendedProps.instrument as string;
    const instRing = INSTRUMENT_RING[instrument] || "ring-[#1b84ff]";
    const dotTone =
      sch.status === "completed"
        ? "bg-[#17c653]"
        : sch.status === "no_show" || sch.status === "cancelled"
        ? "bg-[#f8285a]"
        : instRing.replace("ring-", "bg-");

    const pillTone =
      sch.status === "no_show" || sch.status === "cancelled"
        ? "bg-[#f3f4f6] text-[#6b7280] line-through opacity-75"
        : "bg-[#f8fafc] text-[#111827] hover:bg-[#eff6ff]";

    return (
      <div
        id={`music-school-fc-event-${sch.id}`}
        className={`music-school-fullcalendar__event flex w-full items-center gap-1.5 overflow-hidden rounded-md border border-[#e5e7eb] px-2 py-0.5 text-xs lg:text-sm font-normal transition ${pillTone}`}
        title={`${sch.start_time}–${sch.end_time} | ${info.event.title} (${
          sch.room || "-"
        })`}
      >
        <span
          id="music-school-fullcalendar-event-dot" className={`music-school-fullcalendar__event-dot h-2 w-2 shrink-0 rounded-full ${dotTone}`}
        />
        <span id="music-school-fullcalendar-event-time" className="music-school-fullcalendar__event-time shrink-0 font-mono text-xs lg:text-sm text-[#4b5563]">
          {sch.start_time}
        </span>
        {sch.class_type === "group" && (
          <i
            id="music-school-fullcalendar-event-group" className="music-school-fullcalendar__event-group ri-group-line shrink-0 text-xs lg:text-sm text-[#4b5563]"
            aria-hidden="true"
          />
        )}
        <span id="music-school-fullcalendar-event-title" className="music-school-fullcalendar__event-title truncate font-normal">
          {info.event.title}
        </span>
        {sch.status === "completed" && (
          <i id="music-school-fullcalendar-event-done" className="music-school-fullcalendar__event-done ri-check-line ml-auto shrink-0 text-xs lg:text-sm font-normal text-[#17c653]" />
        )}
      </div>
    );
  };

  return (
    <div
      id="music-school-fullcalendar-card"
      data-color-scheme="light"
      className="music-school-fullcalendar rounded-xl border border-[#e5e7eb] bg-white p-4 text-[#111827] shadow-sm sm:p-5"
    >
      {/* shadcn-style Custom Toolbar */}
      <div
        id="music-school-fullcalendar-toolbar"
        className="music-school-fullcalendar__toolbar mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
      >
        <div
          id="music-school-fullcalendar-nav"
          className="music-school-fullcalendar__nav flex flex-wrap items-center gap-2"
        >
          <div id="music-school-fullcalendar-nav-group" className="music-school-fullcalendar__nav-group inline-flex items-center rounded-lg bg-[#f3f4f6] p-0.5">
            <button
              id="music-school-fc-prev-btn"
              type="button"
              onClick={handlePrev}
              title="เดือน/ช่วงก่อนหน้า"
              className="music-school-fullcalendar__nav-btn inline-flex h-7 w-7 items-center justify-center rounded-md text-[#4b5563] transition hover:bg-white hover:text-[#111827]"
            >
              <i id="music-school-fullcalendar-icon-2" className="music-school-fullcalendar__icon-2 ri-arrow-left-s-line text-base" />
            </button>
            <button
              id="music-school-fc-today-btn"
              type="button"
              onClick={handleToday}
              className="music-school-fullcalendar__today-btn rounded-md px-2.5 py-1 text-xs lg:text-sm font-normal text-[#111827] transition hover:bg-white"
            >
              วันนี้
            </button>
            <button
              id="music-school-fc-next-btn"
              type="button"
              onClick={handleNext}
              title="เดือน/ช่วงถัดไป"
              className="music-school-fullcalendar__nav-btn inline-flex h-7 w-7 items-center justify-center rounded-md text-[#4b5563] transition hover:bg-white hover:text-[#111827]"
            >
              <i id="music-school-fullcalendar-icon-3" className="music-school-fullcalendar__icon-3 ri-arrow-right-s-line text-base" />
            </button>
          </div>

          <h3
            id="music-school-fc-title"
            className="music-school-fullcalendar__title text-base font-normal text-[#111827]"
          >
            {title}
          </h3>

          {selectedDate && (
            <span
              id="music-school-fc-selected-pill"
              className="music-school-fullcalendar__selected-pill rounded-md bg-[#1b84ff]/15 px-2.5 py-0.5 text-xs lg:text-sm font-normal text-[#1b84ff]"
            >
              เลือกวันที่: {selectedDate}
            </span>
          )}
        </div>

        {/* View Switcher Pills */}
        <div
          id="music-school-fullcalendar-views"
          className="music-school-fullcalendar__views inline-flex rounded-lg bg-[#f3f4f6] p-1"
        >
          {VIEW_TABS.map((tab, _idx) => {
            const active = currentView === tab.id;
            return (
              <button
                key={tab.id}
                id={`music-school-fc-view-${tab.id}`}
                type="button"
                onClick={() => handleViewChange(tab.id)}
                className={`music-school-fullcalendar__view-btn ${
                  active
                    ? "music-school-fullcalendar__view-btn--active bg-[#1b84ff] text-white"
                    : "text-[#4b5563] hover:text-[#111827]"
                } inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs lg:text-sm font-normal transition`}
              >
                <i id={`music-school-fullcalendar-icon-4-${_idx}`} className={`music-school-fullcalendar__icon-4 ${tab.icon} text-xs lg:text-sm`} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hint bar */}
      <div
        id="music-school-fullcalendar-hint"
        className="music-school-fullcalendar__hint mb-3 flex flex-wrap items-center justify-between gap-2 text-xs lg:text-sm text-[#6b7280]"
      >
        <span id="music-school-fullcalendar-text" className="music-school-fullcalendar__text">
          <i id="music-school-fullcalendar-icon-5" className="music-school-fullcalendar__icon-5 ri-cursor-line mr-1 text-[#1b84ff]" />
          คลิกที่ช่องวันที่เพื่อดูรายชื่อนักเรียนเข้าเรียนทั้งหมด • คลิกคาบเรียนเพื่อเช็กชื่อรวม • ลากเพื่อย้ายวัน/เวลา
        </span>
      </div>

      <FullCalendar
        ref={calendarRef}
        plugins={[
          classicTheme,
          dayGridPlugin,
          timeGridPlugin,
          listPlugin,
          interactionPlugin,
        ]}
        initialView="dayGridMonth"
        initialDate="2026-12-06"
        locale={thLocale}
        headerToolbar={false}
        height="auto"
        dayMaxEvents={3}
        editable
        eventDurationEditable
        slotMinTime="08:00:00"
        slotMaxTime="21:00:00"
        allDaySlot={false}
        events={currentView === "dayGridMonth" ? [] : events}
        dayCellTopContent={renderDayCellContent}
        datesSet={handleDatesSet}
        dateClick={handleDateClick}
        eventClick={handleEventClick}
        eventDrop={handleEventDrop}
        eventResize={handleEventResize}
        eventContent={renderEventContent}
      />
    </div>
  );
}
