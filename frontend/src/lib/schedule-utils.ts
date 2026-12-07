import { addWeeks, format, isValid, parseISO } from "date-fns";
import type { Schedule } from "@/types/models";

export interface ScheduleCandidate {
  scheduled_date: string;
  start_time: string;
  end_time: string;
  teacher_id: string;
  room: string;
}

export interface ConflictResult {
  schedule: Schedule;
  reason: "room" | "teacher";
}

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function isValidTimeRange(startTime: string, endTime: string): boolean {
  return toMinutes(endTime) > toMinutes(startTime);
}

export function findScheduleConflict(
  schedules: Schedule[],
  candidate: ScheduleCandidate,
  ignoreScheduleId?: string
): ConflictResult | null {
  const cStart = toMinutes(candidate.start_time);
  const cEnd = toMinutes(candidate.end_time);
  const normalizedRoom = candidate.room.trim().toLowerCase();

  for (const existing of schedules) {
    if (existing.id === ignoreScheduleId) continue;
    if (existing.status === "cancelled") continue;
    if (existing.scheduled_date !== candidate.scheduled_date) continue;

    const eStart = toMinutes(existing.start_time);
    const eEnd = toMinutes(existing.end_time);
    const overlaps = cStart < eEnd && cEnd > eStart;
    if (!overlaps) continue;

    const existingRoom = (existing.room || "").trim().toLowerCase();
    if (normalizedRoom && existingRoom === normalizedRoom) {
      return { schedule: existing, reason: "room" };
    }
    if (existing.teacher_id === candidate.teacher_id) {
      return { schedule: existing, reason: "teacher" };
    }
  }

  return null;
}

export function generateRecurringDates(
  startDate: string,
  weeks: number
): string[] {
  const base = parseISO(startDate);
  if (!isValid(base) || weeks <= 1) return [startDate];

  const dates: string[] = [];
  for (let i = 0; i < weeks; i++) {
    dates.push(format(addWeeks(base, i), "yyyy-MM-dd"));
  }
  return dates;
}
