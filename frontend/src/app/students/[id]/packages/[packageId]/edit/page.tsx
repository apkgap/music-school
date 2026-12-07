"use client";

import type { EventDropInfo, EventInput } from "@fullcalendar/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import PageSkeleton from "@/components/PageSkeleton";
import StatusBadge from "@/components/StatusBadge";
import PackageCalendar from "@/components/students/PackageCalendar";
import { Button } from "@/components/ui/button";
import { useSchoolData } from "@/hooks/useSchoolData";
import { ApiRequestError, fetchPackagePlan, updatePackagePlan } from "@/lib/api";
import type { PackageLesson, PackagePlan, UpdatePackagePlan } from "@/types/models";

type Editor =
  | { action: "move"; lesson: PackageLesson; index: number; date?: string; start?: string; end?: string }
  | { action: "clear_from"; lesson: PackageLesson; index: number }
  | { action: "book"; date?: string; start?: string }
  | { action: "reset_course" };

const inputStyle = "mt-1 block min-h-10 w-full rounded-lg border border-[#1e2028] bg-[#16181f] px-2.5 text-xs lg:text-sm text-[#f5f5f5] focus:outline-none focus:ring-1 focus:ring-[#1b84ff]";
const thaiDate = new Intl.DateTimeFormat("th-TH", { dateStyle: "long", timeZone: "Asia/Bangkok" });
const bangkokDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" });
const dialogTitles = {
  move: "เลื่อนวันเรียน",
  clear_from: "ล้างวันเรียนตั้งแต่ครั้งนี้",
  reset_course: "ล้างตารางและเปลี่ยนคอร์ส",
  book: "เพิ่มวันเรียน",
};

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

function fromMinutes(total: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, total));
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
}

function timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && aEnd > bStart;
}

export default function EditPackagePlanPage() {
  const { id, packageId } = useParams<{ id: string; packageId: string }>();
  const { data, reload } = useSchoolData();
  const [plan, setPlan] = useState<PackagePlan | null>(null);
  const [loadError, setLoadError] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [focusedLessonId, setFocusedLessonId] = useState<string | null>(null);
  const [calendarFocus, setCalendarFocus] = useState<{ date: string }>();
  const [draftDate, setDraftDate] = useState("");
  const [draftStart, setDraftStart] = useState("");
  const [draftEnd, setDraftEnd] = useState("");
  const [draftTeacherId, setDraftTeacherId] = useState("");
  const [draftRoom, setDraftRoom] = useState("");
  const [showBusySlots, setShowBusySlots] = useState(true);

  useEffect(() => {
    let active = true;
    const requestedLesson = new URLSearchParams(window.location.search).get("lesson");
    fetchPackagePlan(id, packageId).then((result) => {
      if (!active) return;
      setPlan(result);
      const index = result.lessons.findIndex((item) => item.id === requestedLesson);
      const target = result.lessons[index];
      const today = bangkokDate.format(new Date());
      const initialLesson = target
        ?? result.lessons.find((item) => item.status === "scheduled" && item.scheduled_date >= today)
        ?? result.lessons.at(-1);
      if (initialLesson) setCalendarFocus({ date: initialLesson.scheduled_date });
      if (requestedLesson) {
        setFocusedLessonId(requestedLesson);
        if (target?.editable) {
          setEditor({ action: "move", lesson: target, index });
        } else {
          setNotice("คาบที่เลือกแก้ไขวันเรียนไม่ได้ เนื่องจากมีประวัติเรียนหรือสถานะคาบเปลี่ยนไปแล้ว");
        }
      }
    }).catch((err: unknown) => {
      if (!active) return;
      const status = err instanceof ApiRequestError ? err.status : undefined;
      setLoadError(status === 403 ? "เฉพาะผู้ดูแลที่จัดการตารางแพ็กเกจได้"
        : status === 404 ? "ไม่พบแพ็กเกจของนักเรียนคนนี้" : "โหลดตารางแพ็กเกจไม่สำเร็จ");
    });
    return () => { active = false; };
  }, [id, packageId]);

  function openEditor(next: Editor) {
    setError("");
    setNotice("");
    if (next.action === "move") {
      setDraftDate(next.date ?? next.lesson.scheduled_date);
      setDraftStart(next.start ?? next.lesson.start_time);
      setDraftEnd(next.end ?? next.lesson.end_time);
      setDraftTeacherId(next.lesson.teacher_id);
      setDraftRoom(next.lesson.room ?? "");
    } else if (next.action === "book") {
      const defaultDur = data.courses.find((c) => c.id === plan?.package.course_id)?.duration_minutes ?? 60;
      const startVal = next.start ?? "10:00";
      setDraftDate(next.date ?? bangkokDate.format(new Date()));
      setDraftStart(startVal);
      setDraftEnd(fromMinutes(toMinutes(startVal) + defaultDur));
      setDraftTeacherId("");
      setDraftRoom("");
    }
    setEditor(next);
  }

  function editCalendarLesson(scheduleId: string, date?: string, start?: string, end?: string) {
    const index = plan?.lessons.findIndex((item) => item.id === scheduleId) ?? -1;
    if (index === -1) {
      setNotice("คาบนี้เป็นตารางอื่นของครูหรือห้องเรียน (แสดงเพื่อช่วยเช็กเวลาว่าง)");
      return;
    }
    const lesson = plan?.lessons[index];
    if (!lesson?.editable) {
      setNotice("คาบนี้แก้ไขไม่ได้ เนื่องจากมีประวัติเรียนหรือสถานะคาบเปลี่ยนไปแล้ว");
      return;
    }
    openEditor({ action: "move", lesson, index, date, start, end });
  }

  function previewCalendarMove(info: EventDropInfo) {
    const { id: scheduleId, startStr, endStr } = info.event;
    info.revert();
    if (!startStr) return;
    const monthView = info.view.type === "dayGridMonth";
    editCalendarLesson(
      scheduleId,
      startStr.slice(0, 10),
      monthView ? undefined : startStr.slice(11, 16) || undefined,
      monthView ? undefined : endStr.slice(11, 16) || undefined
    );
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !editor || !plan) return;
    const form = new FormData(event.currentTarget);
    const field = (name: string) => String(form.get(name) ?? "");
    const timing = {
      scheduled_date: draftDate || field("scheduled_date"),
      start_time: draftStart || field("start_time"),
      end_time: draftEnd || field("end_time"),
    };
    let change: UpdatePackagePlan;
    switch (editor.action) {
      case "move":
        change = { action: "move", schedule_id: editor.lesson.id, confirm_group_move: form.has("confirm_group_move"), ...timing };
        break;
      case "clear_from":
        change = { action: "clear_from", schedule_id: editor.lesson.id, expected_schedule_ids: plan.lessons.slice(editor.index).map((item) => item.id) };
        break;
      case "reset_course":
        change = { action: "reset_course", course_id: field("course_id"), expected_schedule_ids: plan.lessons.map((item) => item.id) };
        break;
      case "book":
        change = { action: "book", teacher_id: draftTeacherId || field("teacher_id"), room: (draftRoom || field("room")) || undefined, ...timing };
        break;
    }
    setError("");
    setBusy(true);
    try {
      await updatePackagePlan(id, packageId, change);
      try {
        const [updatedPlan] = await Promise.all([fetchPackagePlan(id, packageId), reload()]);
        setPlan(updatedPlan);
        setNotice(change.action === "reset_course" ? "บันทึกคอร์สแล้ว เลือกเพิ่มวันเรียนเพื่อจัดตารางใหม่ได้" : "อัปเดตวันเรียนแล้ว");
      } catch {
        setPlan(null);
        setLoadError("บันทึกสำเร็จ แต่โหลดตารางล่าสุดไม่ได้ กรุณารีเฟรชหน้า");
      }
      setEditor(null);
      if (change.action === "move") setFocusedLessonId(change.schedule_id);
      if (change.action === "move" || change.action === "book") {
        setCalendarFocus({ date: change.scheduled_date });
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : "บันทึกตารางไม่สำเร็จ";
      const cleaned = raw.replace(/^schedule conflict: /, "").replace(/^invalid input: /, "");
      setError(
        cleaned.includes("teacher or room is already booked")
          ? "ครูหรือห้องเรียนมีคาบอื่นในช่วงเวลานี้แล้ว กรุณาเลือกเวลาว่างด้านล่างหรือเปลี่ยนวัน"
          : cleaned
      );
    } finally {
      setBusy(false);
    }
  }

  const pkg = plan?.package;
  const course = data.courses.find((item) => item.id === pkg?.course_id);
  const student = data.users.find((item) => item.id === id);
  const activeCourses = data.courses.filter((item) => item.is_active);
  const teachers = data.users.filter((item) => item.is_active && item.role === "teacher");
  const rooms = data.rooms.filter((item) => item.is_active);
  const lesson = editor && "lesson" in editor ? editor.lesson : undefined;
  const movingGroup = editor?.action === "move" && lesson?.class_type === "group";
  const scheduledCount = plan?.lessons.filter((item) => item.status === "scheduled").length ?? 0;
  const bookable = Math.max(0, (pkg?.remaining_sessions ?? 0) - scheduledCount);
  const canBook = pkg?.status === "active" && bookable > 0;

  const packageLessonIds = useMemo(
    () => new Set((plan?.lessons ?? []).map((item) => item.id)),
    [plan?.lessons]
  );
  const lessonSessionNumbers = useMemo(() => {
    const map = new Map<string, number>();
    const countsByCourse = new Map<string, number>();
    for (const item of plan?.lessons ?? []) {
      const next = (countsByCourse.get(item.course_id) ?? 0) + 1;
      countsByCourse.set(item.course_id, next);
      map.set(item.id, next);
    }
    return map;
  }, [plan?.lessons]);
  const packageTeacherIds = useMemo(
    () => new Set((plan?.lessons ?? []).map((item) => item.teacher_id)),
    [plan?.lessons]
  );
  const packageRooms = useMemo(
    () => new Set((plan?.lessons ?? []).map((item) => (item.room ?? "").trim()).filter(Boolean)),
    [plan?.lessons]
  );

  const packageEvents: EventInput[] = (plan?.lessons ?? []).map((item, index) => {
    const sessionNum = lessonSessionNumbers.get(item.id) ?? index + 1;
    return {
      id: item.id,
      title: `ครั้งที่ ${sessionNum}${item.class_type === "group" ? " · กลุ่ม" : ""}`,
      start: item.scheduled_date + "T" + item.start_time,
      end: item.scheduled_date + "T" + item.end_time,
      startEditable: item.editable,
      durationEditable: false,
      extendedProps: {
        kind: item.editable ? "editable" : "locked",
        editable: item.editable,
        label: data.courses.find((entry) => entry.id === item.course_id)?.title || course?.title || "คาบเรียน",
      },
    };
  });

  const busyEvents: EventInput[] = useMemo(() => {
    if (!showBusySlots) return [];
    const out: EventInput[] = [];
    for (const sch of data.schedules) {
      if (sch.status === "cancelled" || packageLessonIds.has(sch.id)) continue;
      const tMatch = packageTeacherIds.has(sch.teacher_id);
      const rMatch = Boolean(sch.room && packageRooms.has(sch.room.trim()));
      if (!tMatch && !rMatch) continue;
      const tName = data.users.find((u) => u.id === sch.teacher_id)?.full_name || "ครู";
      out.push({
        id: `busy-${sch.id}`,
        title: `ไม่ว่าง (${tName})`,
        start: `${sch.scheduled_date}T${sch.start_time}`,
        end: `${sch.scheduled_date}T${sch.end_time}`,
        startEditable: false,
        durationEditable: false,
        extendedProps: {
          kind: "busy",
          editable: false,
          label: `${sch.room ? sch.room + " · " : ""}${data.courses.find((c) => c.id === sch.course_id)?.title || "คาบอื่น"}`,
        },
      });
    }
    return out;
  }, [showBusySlots, data.schedules, data.users, data.courses, packageLessonIds, packageTeacherIds, packageRooms]);

  const calendarEvents: EventInput[] = [...packageEvents, ...busyEvents];

  const draftConflicts = useMemo(() => {
    if (!editor || (editor.action !== "move" && editor.action !== "book")) return [];
    if (!draftDate || !draftStart || !draftEnd || draftEnd <= draftStart) return [];
    const excludeId = editor.action === "move" ? editor.lesson.id : "";
    const tId = editor.action === "move" ? editor.lesson.teacher_id : draftTeacherId;
    const rm = (editor.action === "move" ? editor.lesson.room ?? "" : draftRoom).trim();
    const list: string[] = [];
    for (const sch of data.schedules) {
      if (sch.status === "cancelled" || sch.id === excludeId || sch.scheduled_date !== draftDate) continue;
      if (!timesOverlap(draftStart, draftEnd, sch.start_time, sch.end_time)) continue;
      const hits: string[] = [];
      if (tId && sch.teacher_id === tId) hits.push("ครูติดสอน");
      if (rm && (sch.room ?? "").trim() === rm) hits.push(`ห้อง ${rm} ไม่ว่าง`);
      if (hits.length > 0) {
        list.push(`${hits.join(" / ")} เวลา ${sch.start_time}–${sch.end_time}`);
      }
    }
    return list;
  }, [editor, draftDate, draftStart, draftEnd, draftTeacherId, draftRoom, data.schedules]);

  const suggestedSlots = useMemo(() => {
    if (!editor || (editor.action !== "move" && editor.action !== "book") || !draftDate) return [];
    const excludeId = editor.action === "move" ? editor.lesson.id : "";
    const tId = editor.action === "move" ? editor.lesson.teacher_id : draftTeacherId;
    const rm = (editor.action === "move" ? editor.lesson.room ?? "" : draftRoom).trim();
    const dur =
      editor.action === "move"
        ? Math.max(30, toMinutes(editor.lesson.end_time) - toMinutes(editor.lesson.start_time))
        : data.courses.find((c) => c.id === plan?.package.course_id)?.duration_minutes ?? 60;
    const candidates: { start: string; end: string }[] = [];
    for (let h = 9; h <= 19; h++) {
      const s = `${String(h).padStart(2, "0")}:00`;
      const e = fromMinutes(h * 60 + dur);
      const blocked = data.schedules.some((sch) => {
        if (sch.status === "cancelled" || sch.id === excludeId || sch.scheduled_date !== draftDate) return false;
        if (!timesOverlap(s, e, sch.start_time, sch.end_time)) return false;
        return Boolean((tId && sch.teacher_id === tId) || (rm && (sch.room ?? "").trim() === rm));
      });
      if (!blocked) candidates.push({ start: s, end: e });
    }
    return candidates;
  }, [editor, draftDate, draftTeacherId, draftRoom, data.schedules, data.courses, plan?.package.course_id]);

  if (!plan && !loadError) return <PageSkeleton variant="detail" />;

  return (
    <div id="music-school-package-plan" className="music-school-package-plan mx-auto max-w-7xl space-y-4">
      <Link id="music-school-package-plan-back" className="music-school-package-plan__back inline-flex min-h-9 items-center text-xs lg:text-sm text-[#1b84ff] hover:underline" href={"/students/" + id + "?tab=schedules" + (focusedLessonId ? "&focus=" + encodeURIComponent(focusedLessonId) : "")}>
        ← กลับตารางเรียนของนักเรียน
      </Link>
      {loadError && <p id="music-school-package-plan-load-error" className="music-school-package-plan__load-error text-xs lg:text-sm text-[#f8285a]" role="alert">{loadError}</p>}
      {plan && pkg && (
        <>
          <header id="music-school-package-plan-header" className="music-school-package-plan__header flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#1e2028] bg-[#111217] p-5">
            <div id="music-school-package-plan-overview" className="music-school-package-plan__overview min-w-0 space-y-1">
              <h1 id="music-school-package-plan-title" className="music-school-package-plan__title break-words text-2xl text-[#f5f5f5]">{course?.title || "ตารางเรียนของแพ็กเกจ"}</h1>
              <p id="music-school-package-plan-summary" className="music-school-package-plan__summary text-xs lg:text-sm text-[#9a9cae]">
                {student?.full_name ? student.full_name + " · " : ""}เหลือ {pkg.remaining_sessions} / {pkg.total_sessions} ครั้ง · จองเพิ่มได้ {bookable} ครั้ง
              </p>
            </div>
            {pkg.status === "active" && (
              <div id="music-school-package-plan-actions" className="music-school-package-plan__actions flex flex-wrap gap-2">
                <Button id="music-school-package-plan-book" className="music-school-package-plan__book" disabled={!bookable} onClick={() => openEditor({ action: "book" })} type="button">เพิ่มวันเรียน</Button>
                {plan.can_reset_course && (
                  <Button id="music-school-package-plan-reset" className="music-school-package-plan__reset" variant="outline" onClick={() => openEditor({ action: "reset_course" })} type="button">ล้างตาราง / เปลี่ยนคอร์ส</Button>
                )}
              </div>
            )}
          </header>
          {pkg.status === "active" && !plan.can_reset_course && (
            <p id="music-school-package-plan-reset-hint" className="music-school-package-plan__reset-hint text-xs lg:text-sm text-[#9a9cae]">ล้างทั้งตารางหรือเปลี่ยนคอร์สได้เมื่อแพ็กเกจยังไม่ถูกใช้และไม่มีประวัติเรียนหรือคาบกลุ่ม</p>
          )}
          {notice && <p id="music-school-package-plan-notice" className="music-school-package-plan__notice rounded-lg bg-[#1b84ff]/10 p-3 text-xs lg:text-sm text-[#1b84ff]" role="status">{notice}</p>}
          <div id="music-school-package-plan-workspace" className="music-school-package-plan__workspace grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:[&>#music-school-package-plan-calendar-card]:col-start-2 lg:[&>#music-school-package-plan-calendar-card]:row-start-1">
            <PackageCalendar
              idBase="music-school-package-plan"
              events={calendarEvents}
              focus={calendarFocus}
              onDateClick={canBook ? (info) => {
                const date = info.dateStr.slice(0, 10);
                openEditor({ action: "book", date, start: info.allDay ? undefined : info.dateStr.slice(11, 16) });
              } : undefined}
              onEventClick={(info) => editCalendarLesson(info.event.id)}
              onEventDrop={previewCalendarMove}
              legend={
                <div id="music-school-package-plan-legend" className="music-school-package-plan__legend flex flex-wrap items-center justify-between gap-2 text-xs lg:text-sm text-[#9a9cae]">
                  <div id="music-school-package-plan-legend-items" className="music-school-package-plan__legend-items flex flex-wrap items-center gap-x-4 gap-y-1 text-xs lg:text-sm">
                    <span id="music-school-package-plan-legend-editable" className="music-school-package-plan__legend-editable inline-flex items-center gap-1.5 text-[#17c653]">
                      <span id="music-school-package-plan-legend-editable-dot" className="music-school-package-plan__legend-editable-dot inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#17c653]" />
                      คาบที่แก้ไขได้
                    </span>
                    <span id="music-school-package-plan-legend-locked" className="music-school-package-plan__legend-locked inline-flex items-center gap-1.5 text-[#9a9cae]">
                      <span id="music-school-package-plan-legend-locked-dot" className="music-school-package-plan__legend-locked-dot inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-[#3f3f46] bg-black" />
                      คาบที่ล็อกไว้
                    </span>
                    <span id="music-school-package-plan-legend-busy" className="music-school-package-plan__legend-busy inline-flex items-center gap-1.5 text-[#f8285a]">
                      <span id="music-school-package-plan-legend-busy-dot" className="music-school-package-plan__legend-busy-dot inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#f8285a]" />
                      คาบอื่นของครู/ห้อง (ไม่ว่าง)
                    </span>
                    <span id="music-school-package-plan-calendar-help" className="music-school-package-plan__calendar-help inline-flex items-center">กดหรือลากคาบเพื่อเลื่อนวันเรียน{canBook ? " · กดวันที่ว่างเพื่อเพิ่มคาบ" : ""}</span>
                  </div>
                  <label id="music-school-package-plan-busy-toggle-label" className="music-school-package-plan__busy-toggle-label inline-flex cursor-pointer items-center gap-1.5 text-xs lg:text-sm text-[#9a9cae]">
                    <input
                      id="music-school-package-plan-busy-toggle"
                      type="checkbox"
                      checked={showBusySlots}
                      onChange={(e) => setShowBusySlots(e.target.checked)}
                      className="music-school-package-plan__busy-toggle accent-[#1b84ff]"
                    />
                    แสดงเวลาไม่ว่างของครู/ห้อง
                  </label>
                </div>
              }
              renderEvent={(arg) => {
                const eventID = arg.event.id + (arg.isMirror ? "-preview" : "");
                const kind = String(arg.event.extendedProps.kind ?? "locked");
                const eventStyle =
                  kind === "editable"
                    ? "border-[#13a844] bg-[#17c653] text-white"
                    : kind === "busy"
                    ? "border-[#e11d48] bg-[#f8285a] text-white"
                    : "border-neutral-800 bg-black text-white";
                return (
                  <div id={`music-school-package-plan-event-${eventID}`} className={`music-school-package-plan__event w-full min-w-0 cursor-pointer rounded border px-1.5 py-0.5 text-[11px] leading-tight ${eventStyle}`} title={String(arg.event.extendedProps.label)}>
                    <div id={`music-school-package-plan-event-title-${eventID}`} className="music-school-package-plan__event-title truncate">{arg.event.title}</div>
                    <div id={`music-school-package-plan-event-meta-${eventID}`} className="music-school-package-plan__event-meta truncate opacity-90">{arg.timeText} {String(arg.event.extendedProps.label)}</div>
                  </div>
                );
              }}
            />
          <section id="music-school-package-plan-lessons" className="music-school-package-plan__lessons rounded-2xl border border-[#1e2028] bg-[#111217] p-4 sm:p-5 lg:col-start-1 lg:row-start-1">
            <h2 id="music-school-package-plan-lessons-title" className="music-school-package-plan__lessons-title mb-3 text-lg text-[#f5f5f5]">วันเรียนในแพ็กเกจ</h2>
            {plan.lessons.length ? (
              <ol id="music-school-package-plan-lesson-list" className="music-school-package-plan__lesson-list divide-y divide-[#1e2028] lg:max-h-[680px] lg:overflow-y-auto lg:pr-1">
                {plan.lessons.map((item, index) => {
                  const sessionNum = lessonSessionNumbers.get(item.id) ?? index + 1;
                  return (
                  <li key={item.id} id={`music-school-package-plan-lesson-${item.id}`} className="music-school-package-plan__lesson flex scroll-mt-24 flex-wrap items-center justify-between gap-3 py-3">
                    <div id={`music-school-package-plan-lesson-info-${item.id}`} className="music-school-package-plan__lesson-info min-w-0">
                      <p id={`music-school-package-plan-lesson-date-${item.id}`} className="music-school-package-plan__lesson-date text-xs lg:text-sm text-[#f5f5f5]">
                        ครั้งที่ {sessionNum} · {thaiDate.format(new Date(item.scheduled_date + "T00:00:00+07:00"))}
                      </p>
                      <p id={`music-school-package-plan-lesson-time-${item.id}`} className="music-school-package-plan__lesson-time mt-1 text-xs lg:text-sm text-[#9a9cae]">
                        {item.start_time}–{item.end_time} · {data.users.find((user) => user.id === item.teacher_id)?.full_name || "ครูผู้สอน"}{item.room ? " · " + item.room : ""}{item.class_type === "group" ? " · คาบกลุ่ม" : ""}
                      </p>
                      {item.course_id !== pkg.course_id && (
                        <p id={`music-school-package-plan-lesson-course-${item.id}`} className="music-school-package-plan__lesson-course mt-1 text-xs lg:text-sm text-[#9a9cae]">
                          คอร์สของคาบเรียน: {data.courses.find((entry) => entry.id === item.course_id)?.title || "ไม่พบชื่อคอร์ส"}
                        </p>
                      )}
                    </div>
                    <div id={`music-school-package-plan-lesson-actions-${item.id}`} className="music-school-package-plan__lesson-actions flex flex-wrap items-center gap-2">
                      <StatusBadge id={`music-school-package-plan-lesson-status-${item.id}`} value={item.status} />
                      {item.editable && (
                        <Button id={`music-school-package-plan-move-${item.id}`} className="music-school-package-plan__move" variant="outline" size="sm" onClick={() => { setCalendarFocus({ date: item.scheduled_date }); editCalendarLesson(item.id); }} type="button">{item.class_type === "group" ? "เลื่อนวันคาบกลุ่ม" : "แก้ไขวันเรียน"}</Button>
                      )}
                      {plan.lessons.slice(index).every((later) => later.editable && later.class_type === "private") && (
                        <Button id={`music-school-package-plan-clear-${item.id}`} className="music-school-package-plan__clear text-[#f8285a]" variant="ghost" size="sm" onClick={() => openEditor({ action: "clear_from", lesson: item, index })} type="button">ล้างตั้งแต่ครั้งนี้</Button>
                      )}
                    </div>
                  </li>
                  );
                })}
              </ol>
            ) : <p id="music-school-package-plan-no-lessons" className="music-school-package-plan__no-lessons rounded-xl bg-[#16181f] p-4 text-xs lg:text-sm text-[#9a9cae]">ยังไม่มีวันเรียนในแพ็กเกจนี้</p>}
          </section>
          </div>
          {editor && (
            <Modal open title={dialogTitles[editor.action]} onClose={() => { if (!busy) setEditor(null); }}>
              <form id="music-school-package-plan-edit-form" className="music-school-package-plan__edit-form space-y-4" onSubmit={save}>
                {"index" in editor && (
                  <p id="music-school-package-plan-edit-info" className="music-school-package-plan__edit-info text-xs lg:text-sm text-[#9a9cae]">
                    {editor.action === "clear_from"
                      ? `จะยกเลิก ${plan.lessons.length - editor.index} คาบ ตั้งแต่ครั้งที่ ${lessonSessionNumbers.get(editor.lesson.id) ?? editor.index + 1} และเก็บคาบก่อนหน้านี้ไว้`
                      : `แก้วันและเวลาของครั้งที่ ${lessonSessionNumbers.get(editor.lesson.id) ?? editor.index + 1} โดยใช้ครูและห้องเดิม`}
                  </p>
                )}
                {editor.action === "reset_course" && (
                  <>
                    <p id="music-school-package-plan-reset-info" className="music-school-package-plan__reset-info text-xs lg:text-sm text-[#9a9cae]">จะยกเลิกตารางเดิม {plan.lessons.length} คาบ และเก็บจำนวนสิทธิ์เรียนของแพ็กเกจไว้ เลือกคอร์สเดิมได้ถ้าต้องการล้างเฉพาะตาราง</p>
                    <label id="music-school-package-plan-course-label" className="music-school-package-plan__course-label block text-xs lg:text-sm text-[#9a9cae]">
                      คอร์สสำหรับแพ็กเกจ
                      <select id="music-school-package-plan-course" className={"music-school-package-plan__course " + inputStyle} name="course_id" defaultValue={activeCourses.some((item) => item.id === pkg.course_id) ? pkg.course_id : ""} required>
                        <option id="music-school-package-plan-course-placeholder" className="music-school-package-plan__course-placeholder" value="">เลือกคอร์ส</option>
                        {activeCourses.map((item) => <option key={item.id} id={`music-school-package-plan-course-${item.id}`} className="music-school-package-plan__course-option" value={item.id}>{item.title}</option>)}
                      </select>
                    </label>
                  </>
                )}
                {editor.action === "book" && (
                  <div id="music-school-package-plan-book-fields" className="music-school-package-plan__book-fields grid gap-3 sm:grid-cols-2">
                    <label id="music-school-package-plan-teacher-label" className="music-school-package-plan__teacher-label min-w-0 text-xs lg:text-sm text-[#9a9cae]">
                      ครูผู้สอน
                      <select
                        id="music-school-package-plan-teacher"
                        className={"music-school-package-plan__teacher " + inputStyle}
                        name="teacher_id"
                        required
                        value={draftTeacherId}
                        onChange={(e) => setDraftTeacherId(e.target.value)}
                      >
                        <option id="music-school-package-plan-teacher-placeholder" className="music-school-package-plan__teacher-placeholder" value="">เลือกครู</option>
                        {teachers.map((item) => <option key={item.id} id={`music-school-package-plan-teacher-${item.id}`} className="music-school-package-plan__teacher-option" value={item.id}>{item.full_name}</option>)}
                      </select>
                    </label>
                    <label id="music-school-package-plan-room-label" className="music-school-package-plan__room-label min-w-0 text-xs lg:text-sm text-[#9a9cae]">
                      ห้องเรียน
                      <select
                        id="music-school-package-plan-room"
                        className={"music-school-package-plan__room " + inputStyle}
                        name="room"
                        value={draftRoom}
                        onChange={(e) => setDraftRoom(e.target.value)}
                      >
                        <option id="music-school-package-plan-room-placeholder" className="music-school-package-plan__room-placeholder" value="">ไม่ระบุห้อง</option>
                        {rooms.map((item) => <option key={item.id} id={`music-school-package-plan-room-${item.id}`} className="music-school-package-plan__room-option" value={item.name}>{item.name}</option>)}
                      </select>
                    </label>
                  </div>
                )}
                {(editor.action === "move" || editor.action === "book") && (
                  <>
                    <div id="music-school-package-plan-time-fields" className="music-school-package-plan__time-fields grid grid-cols-2 gap-3">
                      <label id="music-school-package-plan-label-scheduled_date" className="music-school-package-plan__time-label col-span-2 min-w-0 text-xs lg:text-sm text-[#9a9cae]">
                        วันเรียน
                        <input
                          id="music-school-package-plan-input-scheduled_date"
                          className={"music-school-package-plan__time-input " + inputStyle}
                          name="scheduled_date"
                          type="date"
                          value={draftDate}
                          onChange={(e) => setDraftDate(e.target.value)}
                          required
                        />
                      </label>
                      <label id="music-school-package-plan-label-start_time" className="music-school-package-plan__time-label min-w-0 text-xs lg:text-sm text-[#9a9cae]">
                        เวลาเริ่ม
                        <input
                          id="music-school-package-plan-input-start_time"
                          className={"music-school-package-plan__time-input " + inputStyle}
                          name="start_time"
                          type="time"
                          value={draftStart}
                          onChange={(e) => {
                            const nextStart = e.target.value;
                            setDraftStart(nextStart);
                            const dur = lesson
                              ? Math.max(30, toMinutes(lesson.end_time) - toMinutes(lesson.start_time))
                              : course?.duration_minutes ?? 60;
                            if (nextStart) setDraftEnd(fromMinutes(toMinutes(nextStart) + dur));
                          }}
                          required
                        />
                      </label>
                      <label id="music-school-package-plan-label-end_time" className="music-school-package-plan__time-label min-w-0 text-xs lg:text-sm text-[#9a9cae]">
                        เวลาสิ้นสุด
                        <input
                          id="music-school-package-plan-input-end_time"
                          className={"music-school-package-plan__time-input " + inputStyle}
                          name="end_time"
                          type="time"
                          value={draftEnd}
                          onChange={(e) => setDraftEnd(e.target.value)}
                          required
                        />
                      </label>
                    </div>

                    {draftConflicts.length > 0 && (
                      <div id="music-school-package-plan-conflict-alert" className="music-school-package-plan__conflict-alert rounded-lg border border-[#f8285a]/40 bg-[#f8285a]/10 p-3 text-xs lg:text-sm text-[#f8285a]">
                        <p id="music-school-package-plan-conflict-title" className="music-school-package-plan__conflict-title font-normal">พบเวลาชนกันในวันที่เลือก:</p>
                        {draftConflicts.map((msg, cIdx) => (
                          <p key={cIdx} id={`music-school-package-plan-conflict-item-${cIdx}`} className="music-school-package-plan__conflict-item mt-0.5">• {msg}</p>
                        ))}
                      </div>
                    )}

                    {suggestedSlots.length > 0 && (
                      <div id="music-school-package-plan-free-slots" className="music-school-package-plan__free-slots space-y-1.5">
                        <p id="music-school-package-plan-free-slots-label" className="music-school-package-plan__free-slots-label text-xs lg:text-sm text-[#9a9cae]">ช่วงเวลาว่างในวันที่เลือก (คลิกเพื่อเลือก):</p>
                        <div id="music-school-package-plan-free-slots-list" className="music-school-package-plan__free-slots-list flex flex-wrap gap-1.5">
                          {suggestedSlots.map((slot) => {
                            const active = draftStart === slot.start && draftEnd === slot.end;
                            return (
                              <button
                                key={slot.start}
                                id={`music-school-package-plan-slot-${slot.start}`}
                                type="button"
                                onClick={() => {
                                  setDraftStart(slot.start);
                                  setDraftEnd(slot.end);
                                }}
                                className={`music-school-package-plan__slot-btn rounded-md border px-2 py-1 text-xs lg:text-sm transition ${
                                  active
                                    ? "border-[#1b84ff] bg-[#1b84ff] text-white"
                                    : "border-[#1e2028] bg-[#16181f] text-[#9a9cae] hover:text-[#f5f5f5]"
                                }`}
                              >
                                {slot.start}–{slot.end}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                )}
                {movingGroup && (
                  <label id="music-school-package-plan-group-confirm-label" className="music-school-package-plan__group-confirm-label flex items-start gap-2 rounded-lg bg-[#1b84ff]/10 p-3 text-xs lg:text-sm text-[#f5f5f5]">
                    <input id="music-school-package-plan-group-confirm" className="music-school-package-plan__group-confirm mt-1 shrink-0 accent-[#1b84ff]" type="checkbox" name="confirm_group_move" required />
                    ยืนยันว่าเปลี่ยนวันและเวลาสำหรับนักเรียนทุกคนในคาบกลุ่มนี้
                  </label>
                )}
                {error && <p id="music-school-package-plan-edit-error" className="music-school-package-plan__edit-error text-xs lg:text-sm text-[#f8285a]" role="alert">{error}</p>}
                <div id="music-school-package-plan-dialog-actions" className="music-school-package-plan__dialog-actions flex justify-end gap-2">
                  <Button id="music-school-package-plan-dismiss" className="music-school-package-plan__dismiss" variant="outline" disabled={busy} onClick={() => setEditor(null)} type="button">ยกเลิก</Button>
                  <Button id="music-school-package-plan-save" className="music-school-package-plan__save" disabled={busy} type="submit">
                    {busy ? "กำลังบันทึก…" : editor.action === "clear_from" || editor.action === "reset_course" ? "ยืนยันการล้างตาราง" : "บันทึกวันเรียน"}
                  </Button>
                </div>
              </form>
            </Modal>
          )}
        </>
      )}
    </div>
  );
}
