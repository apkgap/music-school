# Music School Management System — Architecture & Coding Rules

## 1. Project Overview
Full-Stack Music School Management System designed for local development and testing before production deployment.

- **Backend**: Go (Golang) with `chi` router (`go-chi/chi/v5`) and `pgx/v5` (`jackc/pgx/v5/pgxpool`) for PostgreSQL.
- **Image Processing**: Uploaded images are converted and compressed to `.webp` (~50 KB target) and stored locally in `./uploads` (configurable via `.env`).
- **Frontend**: Next.js (App Router, TypeScript, Tailwind CSS).
- **Database**: PostgreSQL 16 (via Docker Compose).

---

## 2. Architecture & Layering (Backend)
Strictly separate concerns using a 3-layer architecture. **Never skip layers.**

```text
HTTP Request -> Handler -> Service -> Repository -> PostgreSQL (pgx/v5)
```

1. **Handler Layer (`backend/internal/handler/`)**
   - Parses HTTP requests (URL params, query strings, JSON body, multipart form uploads).
   - Performs basic request validation and binds DTOs.
   - Calls the corresponding **Service** method.
   - Maps domain errors to appropriate HTTP status codes and standardized JSON responses.
   - **FORBIDDEN**: Direct SQL queries, `pgxpool` calls, or complex business logic.

2. **Service Layer (`backend/internal/service/`)**
   - Contains all business logic, authorization checks (role-based: `admin`, `teacher`, `student`), and transaction orchestration.
   - Coordinates image conversion/compression (via `internal/pkg/imageutil/`) before storing file paths.
   - Enforces domain invariants (e.g., deducting `remaining_sessions` in `student_packages` when attendance is marked `present`).
   - **FORBIDDEN**: HTTP `http.Request` / `http.ResponseWriter` dependencies or raw SQL strings.

3. **Repository Layer (`backend/internal/repository/`)**
   - Encapsulates all PostgreSQL queries using `pgx/v5` (`pgxpool.Pool` / `pgx.Tx`).
   - Uses parameterized queries (`$1, $2, ...`) exclusively to prevent SQL injection.
   - Maps database rows to Go structs (`backend/internal/model/`).
   - **FORBIDDEN**: Business rules or HTTP status handling.

---

## 3. Configuration & Path Rules
- **No Hardcoded Paths or Secrets**: Always load configuration from environment variables (`.env` locally) via `backend/internal/config/`.
  - `UPLOAD_DIR` (default `./uploads`) must be resolved via `filepath.Join` / `filepath.Clean` — never hardcode OS-specific slashes or absolute paths.
  - `DATABASE_URL`, `APP_PORT`, `JWT_SECRET`, `MAX_UPLOAD_IMAGE_KB`, and `CORS_ALLOWED_ORIGINS` must come from `.env`.
- **Database URLs & Image Paths**:
  - Store **relative paths** (e.g., `lessons/2026/11/abc123.webp`) in the database (`lesson_logs.image_path`), not full filesystem paths or localhost URLs.
  - Serve uploaded files via a dedicated static route (e.g., `GET /uploads/*`) configured from `UPLOAD_DIR`.

---

## 4. Image Upload & WebP Compression Rules
- Accept only safe image MIME types (`image/jpeg`, `image/png`, `image/webp`).
- Enforce max upload request size (e.g., 10 MB raw upload) before decoding.
- Convert and compress images to `.webp` targeting `~50 KB` (`TARGET_IMAGE_SIZE_KB=50`) using iterative quality/dimension reduction in `backend/internal/pkg/imageutil/`.
- Generate collision-free filenames (UUID v4) and sanitize/validate output paths so directory traversal (`../`) is impossible.

---

## 5. Database & Migration Rules
- All schema changes live in `migrations/` as numbered SQL files (`001_init.sql`, `002_...sql`).
- Use `UUID` (`gen_random_uuid()`) for primary keys and `TIMESTAMPTZ` for all timestamps.
- Always use database transactions (`pgx.Tx`) when updating multiple tables atomically (e.g., recording `attendance_logs` + decrementing `student_packages.remaining_sessions`).

---

## 6. Frontend Rules (Next.js App Router)
- Use TypeScript strict mode; define shared API response/entity types in `frontend/src/types/`.
- Centralize API calls in `frontend/src/lib/api.ts` reading `NEXT_PUBLIC_API_URL` from `.env`.
- Style exclusively with Tailwind CSS utility classes.
- Keep Server Components as default; add `'use client'` only for interactive components (forms, modals, uploaders).
- **Custom ID & BEM Class Convention (Mandatory on Every Element)**:
  - Every HTML/SVG element and `<Link>` in `frontend/src/app/**` and `frontend/src/components/**` MUST have both an `id` and a scoped BEM `className`.
  - Pattern: `id="music-school-<section>-<element>"` and `className="music-school-<section>__<element> ..."` (root element uses `music-school-<section>`).
  - Attribute order: `id` MUST always come before `className`.
  - Loops (`.map()`): append a unique identifier or index (`-${item.id}` or `-${_idx}`) to `id` so DOM IDs never duplicate.
  - Run `node frontend/scripts/bem-id-codemod.mjs --check` (or `--write` to auto-fix) to verify compliance before finishing frontend changes.

---

## 7. Security & Code Quality Checklist
- Never log passwords, JWT secrets, or raw connection strings.
- Hash passwords with `bcrypt` or `argon2id`.
- Validate user roles (`admin`, `teacher`, `student`) in middleware and service layer.
- Always check and wrap errors with context (`fmt.Errorf("...: %w", err)`).
- Never commit `.env` or contents of `uploads/` (except `.gitkeep`).

---

## 8. Git Workflow (standing instruction)
After every **completed unit of work** (a task that passes `go vet`/`go build`/`go test` and `npx tsc --noEmit` + BEM check), commit and push to **both** `main` and `dev` without waiting for a separate request.
- Do not commit half-finished or failing work; finish and verify the task first.
- Group changes into logical commits (one concern per commit); never include `.env`, secrets, or `uploads/`.
- `main` is the source of truth. `dev` must be kept as a fast-forward of `main`.
- Push sequence:
  ```bash
  git push origin main
  git branch -f dev main        # dev trails main; fast-forward local dev
  git push origin dev
  ```
  If `dev` has its own commits not on `main`, merge `main` into `dev` and push instead of force-moving the branch.
- Never rewrite pushed history or force-push `main`.
