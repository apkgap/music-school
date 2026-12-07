"use client";

import FullCalendar, {
  type CalendarOptions,
  type CalendarRef,
  type DateClickInfo,
  type EventClickInfo,
  type EventDisplayInfo,
  type EventDropInfo,
  type EventInput,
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
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const views = [
  { id: "dayGridMonth", label: "เดือน", icon: "ri-calendar-2-line" },
  { id: "timeGridWeek", label: "สัปดาห์", icon: "ri-calendar-event-line" },
  { id: "listWeek", label: "รายการ", icon: "ri-list-check-2" },
] as const;
const plugins = [dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin, classicTheme];

interface PackageCalendarProps {
  idBase: "music-school-package-new" | "music-school-package-plan";
  events: EventInput[];
  legend: ReactNode;
  focus?: { date: string };
  onDateClick?: (info: DateClickInfo) => void;
  onEventClick: (info: EventClickInfo) => void;
  onEventDrop?: (info: EventDropInfo) => void;
  renderEvent: (arg: EventDisplayInfo) => ReactNode;
  dayCellClass?: CalendarOptions["dayCellClass"];
}

export default function PackageCalendar({
  idBase, events, legend, focus, onDateClick, onEventClick, onEventDrop, renderEvent, dayCellClass,
}: PackageCalendarProps) {
  const calendar = useRef<CalendarRef | null>(null);
  const [view, setView] = useState<(typeof views)[number]["id"]>("dayGridMonth");
  const [title, setTitle] = useState("ปฏิทินจัดตารางเรียน");

  useEffect(() => {
    if (focus) calendar.current?.getApi().gotoDate(focus.date);
  }, [focus]);

  return (
    <Card id={idBase + "-calendar-card"} className={`music-school-package-calendar ${idBase}__calendar-card space-y-4 p-5`}>
      <div id={idBase + "-calendar-toolbar"} className={`music-school-package-calendar__toolbar ${idBase}__calendar-toolbar flex flex-col justify-between gap-3 border-b border-[#1e2028] pb-4 sm:flex-row sm:items-center`}>
        <div id={idBase + "-calendar-nav"} className={`music-school-package-calendar__nav ${idBase}__calendar-nav flex flex-wrap items-center gap-2`}>
          <Button id={idBase + "-cal-prev"} type="button" variant="outline" size="icon" onClick={() => calendar.current?.getApi().prev()} aria-label="ช่วงก่อนหน้า" className={`music-school-package-calendar__nav-button ${idBase}__cal-nav-btn`}>
            <i id={idBase + "-cal-prev-icon"} className={`music-school-package-calendar__nav-icon ${idBase}__cal-nav-icon ri-arrow-left-s-line text-base`} aria-hidden="true" />
          </Button>
          <Button id={idBase + "-cal-today"} type="button" variant="secondary" size="sm" onClick={() => calendar.current?.getApi().today()} className={`music-school-package-calendar__today ${idBase}__cal-today-btn`}>วันนี้</Button>
          <Button id={idBase + "-cal-next"} type="button" variant="outline" size="icon" onClick={() => calendar.current?.getApi().next()} aria-label="ช่วงถัดไป" className={`music-school-package-calendar__nav-button ${idBase}__cal-nav-btn`}>
            <i id={idBase + "-cal-next-icon"} className={`music-school-package-calendar__nav-icon ${idBase}__cal-nav-icon ri-arrow-right-s-line text-base`} aria-hidden="true" />
          </Button>
          <h2 id={idBase + "-cal-title"} className={`music-school-package-calendar__title ${idBase}__cal-title ml-2 text-lg font-normal text-[#f5f5f5]`}>{title}</h2>
        </div>
        <div id={idBase + "-cal-views"} className={`music-school-package-calendar__views ${idBase}__cal-views inline-flex self-start rounded-lg bg-[#16181f] p-1 sm:self-auto`}>
          {views.map((tab) => (
            <button key={tab.id} id={idBase + "-cal-view-" + tab.id} type="button" aria-pressed={view === tab.id}
              onClick={() => calendar.current?.getApi().changeView(tab.id)}
              className={`music-school-package-calendar__view-button ${idBase}__cal-view-btn inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs lg:text-sm transition ${view === tab.id ? "bg-[#1b84ff] text-white" : "text-[#9a9cae] hover:text-[#f5f5f5]"}`}>
              <i id={idBase + "-cal-view-icon-" + tab.id} className={`music-school-package-calendar__view-icon ${idBase}__cal-view-icon ${tab.icon}`} aria-hidden="true" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      {legend}
      <div id={idBase + "-fullcalendar"} className={`music-school-package-calendar__grid ${idBase}__fullcalendar music-school-fullcalendar overflow-hidden rounded-xl border border-[#1e2028] bg-white p-3 text-[#111827]`}>
        <FullCalendar
          ref={calendar}
          plugins={plugins}
          initialDate={focus?.date}
          initialView="dayGridMonth"
          locale={thLocale}
          headerToolbar={false}
          height="auto"
          contentHeight={680}
          dayMaxEvents={4}
          slotMinTime="08:00:00"
          slotMaxTime="21:00:00"
          allDaySlot={false}
          nowIndicator
          events={events}
          dateClick={onDateClick}
          datesSet={(info) => {
            setTitle(info.view.title);
            const nextView = views.find((item) => item.id === info.view.type);
            if (nextView) setView(nextView.id);
          }}
          eventClick={onEventClick}
          eventDrop={onEventDrop}
          eventInteractive
          dayCellClass={dayCellClass}
          eventContent={renderEvent}
        />
      </div>
    </Card>
  );
}
