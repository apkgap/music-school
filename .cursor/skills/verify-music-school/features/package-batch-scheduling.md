# Package-First Batch Scheduling

## Sub-features
- Select course, `total_sessions`, default teacher, room, and start/end time
- Pick 0..`total_sessions` dates on FullCalendar (`packages/new`) with real-time conflict highlighting
- Persist `student_packages`, `schedules`, and `schedule_enrollments` atomically via `POST /api/packages/with-schedules`

## How to get to it (user POV)
Open `/students/[id]` and click `#music-school-student-assign-pkg-btn` (`เพิ่มแพ็กเกจเรียน`) to navigate to `/students/[id]/packages/new`.

## Driving it with Chrome DevTools
1. Choose course in `#music-school-package-new-course-select` and teacher in `#music-school-package-new-teacher-select`.
2. Click an available date cell on `#music-school-package-new-fullcalendar` and verify `#music-school-package-new-quota-badge` increments (`เลือกวันเรียนแล้ว 1 / ...`).
3. Click `#music-school-package-new-submit-btn` and verify `POST /api/packages/with-schedules` returns `201 Created` and redirects to `/students/[id]`.

## Gotchas
- Selecting a date/time overlapping an existing teacher, room, or student schedule blocks submission until resolved.
