# music-school

Full-Stack Music School Management System built with Go (`chi` + `pgx/v5`), PostgreSQL 16, and Next.js App Router (`TypeScript`, `Tailwind CSS`, `shadcn/ui`, `FullCalendar v7`).

## Local Development

1. **PostgreSQL (Docker Compose)**
   ```bash
   docker compose up -d
   ```
2. **Backend (Go on `:8080`)**
   ```bash
   go -C backend run ./cmd/migrate
   go -C backend run ./cmd/api
   ```
3. **Frontend (Next.js on `:3000`)**
   ```bash
   cd frontend && npm install && npm run dev
   ```

## Verification & CI

- Backend: `go -C backend test ./...` and `go -C backend vet ./...`
- Frontend: `node frontend/scripts/bem-id-codemod.mjs --check`, `cd frontend && npx tsc --noEmit`, `cd frontend && npm run build`
