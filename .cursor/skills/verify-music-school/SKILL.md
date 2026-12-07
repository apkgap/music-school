---
name: verify-music-school
description: "Verify the Music School Management System end-to-end: Go tests/vet, Next.js BEM/ID check, tsc, production build, and live browser/API verification of login, package batch scheduling, package rescheduling, and attendance check-in on localhost:3000 + localhost:8080."
disable-model-invocation: true
---

# Verify Music School

End-to-end verification skill for the Music School Management System (PostgreSQL 16 + Go `chi`/`pgx` API on `:8080` + Next.js App Router on `:3000`).

**Shared instance warning:** Local development shares one PostgreSQL database (`music_school_postgres`), one backend port (`:8080`), and one frontend port (`:3000`). Do not run two verification suites simultaneously against the same ports or DB.

## Launch

1. Start PostgreSQL if not already up:
   ```powershell
   docker compose up -d
   ```
2. Run database migrations and start the Go backend:
   ```powershell
   go -C backend run ./cmd/migrate
   cd backend; go run ./cmd/api
   ```
   Ready signal: `music-school backend listening on http://localhost:8080`
3. Start the Next.js frontend:
   ```powershell
   cd frontend; npm run dev
   ```
   Ready signal: `Ready in ...` on `http://localhost:3000`

## Doctor

Read-only health and static-gate check before driving live UI flows:

```powershell
curl.exe -s http://localhost:8080/health
go -C backend test ./...
go -C backend vet ./...
node frontend/scripts/bem-id-codemod.mjs --check
cd frontend; npx tsc --noEmit
```

Expected: `/health` returns HTTP `200` (`"status":"ok"`), all Go packages pass, `bem-id-codemod.mjs --check` prints `PASS`, and `npx tsc --noEmit` exits `0`.

## Drive

Run `cd frontend; npm run build` to verify the production Next.js bundle compiles cleanly, then drive the mapped user journeys in Chrome (`browser` subagent) against `http://localhost:3000`:

1. Read [`features/README.md`](features/README.md) and drive each mapped feature using real UI clicks, form inputs, and FullCalendar drag/drop interactions (never internal state setters).
2. Prefer stable `id` selectors (`#music-school-...`) and ARIA labels (`aria-label`) over positional selectors.

## Evidence

Capture and preserve proof artifacts outside transient process logs:
- Terminal outputs (`go test`, `go vet`, `bem-id-codemod --check`, `npx tsc --noEmit`, `npm run build`).
- Browser network status codes (`200`/`201` on mutation, `409` on intentional conflict) and screenshots/recordings showing both the action and the resulting persisted state after page reload.

## Cleanup

- Restore any test-mutated schedules/packages (e.g., move dragged lessons back to original dates/times).
- Stop only the processes you started in Launch (`manage_task` `kill` for agent-started background tasks; never kill pre-existing user servers).
- Evidence files in the artifact directory survive cleanup.
