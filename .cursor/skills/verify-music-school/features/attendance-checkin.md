# Attendance Check-In & Session Deduction

## Sub-features
- Bulk attendance check-in on a scheduled class (`present`, `absent`, `late`, `excused`)
- Atomic deduction of `student_packages.remaining_sessions` only when marked `present`

## How to get to it (user POV)
Open `/schedules`, click a scheduled class, and open the attendance check-in modal.

## Driving it with Chrome DevTools
1. Select a scheduled lesson and open check-in.
2. Mark a student `present` and submit.
3. Verify `POST /api/schedules/{id}/attendance/bulk` returns `200 OK` and the student's `remaining_sessions` decreases by `1` on `/students/[id]`.

## Gotchas
- Reserved `scheduled` enrollments guard against overbooking `remaining_sessions`, while actual deduction happens only upon check-in (`present`).
