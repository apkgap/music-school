# Package Calendar Rescheduling

## Sub-features
- Display package lessons (green editable, black locked) and teacher/room busy slots (red)
- Drag-and-drop or click a lesson to reschedule with real-time conflict check and free-slot chips
- Save via `PATCH /api/students/{id}/packages/{packageId}/plan`

## How to get to it (user POV)
From `/students/[id]`, open a package's schedule editor (`/students/[id]/packages/[packageId]/edit`).

## Driving it with Chrome DevTools
1. Confirm `#music-school-package-plan-fullcalendar` renders green editable lessons and red busy slots (`#music-school-package-plan-busy-toggle` checked).
2. Drag an editable lesson onto another date; verify `#music-school-package-plan-edit-form` opens.
3. If `#music-school-package-plan-conflict-alert` appears, click a free-time chip (`#music-school-package-plan-slot-...`) and verify the alert clears.
4. Click `#music-school-package-plan-save`, verify `200 OK` and `#music-school-package-plan-notice` (`อัปเดตวันเรียนแล้ว`), then restore the original date.

## Gotchas
- Group lessons require checking `#music-school-package-plan-group-confirm` before saving.
