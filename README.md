# Music School Management System

ระบบจัดการโรงเรียนดนตรีสำหรับลงทะเบียนนักเรียน จัดตารางเรียน เช็กชื่อ และติดตามจำนวนครั้งที่เหลือในแพ็กเกจ ผ่านเว็บภาษาไทย

[![Next.js](https://img.shields.io/badge/Next.js-App_Router-000000?logo=nextdotjs)](https://nextjs.org/docs)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/docs/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-0891B2?logo=tailwindcss&logoColor=white)](https://v3.tailwindcss.com/docs)
[![Go](https://img.shields.io/badge/Go-1.24%2B-007D9C?logo=go&logoColor=white)](https://go.dev/doc/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/docs/16/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://docs.docker.com/compose/)
[![CI](https://github.com/apkgap/music-school/actions/workflows/ci.yml/badge.svg)](https://github.com/apkgap/music-school/actions/workflows/ci.yml)

[เริ่มใช้งาน](#quick-start) · [URL และหน้าที่ใช้บ่อย](#urls) · [สถาปัตยกรรม](#architecture) · [ขั้นตอนการทำงาน](#workflows) · [API](#api) · [ตรวจสอบโปรเจกต์](#checks)

## บริการและเครื่องมือที่ใช้รันระบบ

| บริการหรือเครื่องมือ | ใช้ทำอะไร | ใช้เมื่อไร |
| --- | --- | --- |
| PostgreSQL 16 | เก็บข้อมูลบัญชี นักเรียน แพ็กเกจ และตารางเรียน | ในเครื่องรันผ่าน Docker Compose ส่วนตอน deploy ให้เชื่อม PostgreSQL ผ่าน `DATABASE_URL` |
| Docker Compose | เปิด PostgreSQL และ pgAdmin ตามค่าจากไฟล์ `.env` | ใช้ตอนพัฒนาบนเครื่อง โดยเปิด pgAdmin เพิ่มเมื่อต้องการตรวจฐานข้อมูล |
| Vercel | ตั้งเส้นทางให้ Next.js รับหน้าเว็บ และ Go รับ `/api/*`, `/uploads/*` และ `/health` | ใช้ตอน deploy ตามไฟล์ [`vercel.json`](vercel.json) |
| GitHub Actions | รัน Go test/vet และตรวจ TypeScript, BEM และ Next.js build | รันอัตโนมัติเมื่อ push หรือเปิด pull request เข้า `main` หรือ `dev` ตาม [workflow](.github/workflows/ci.yml) |
| ระบบไฟล์ของ Go API | เก็บภาพที่แปลงเป็น WebP ใน `UPLOAD_DIR` และเสิร์ฟผ่าน `/uploads/*` | ในเครื่องใช้โฟลเดอร์ `uploads` ส่วนการ deploy บน Vercel ต้องเพิ่มที่เก็บถาวรเพื่อให้ไฟล์อยู่ข้ามการรัน |

ระบบล็อกอินตรวจรหัสผ่านกับ PostgreSQL และออก JWT ผ่าน HttpOnly cookie โดย Go API จึงเริ่มทดลองบนเครื่องได้ด้วย PostgreSQL, Go และ Node.js ตามขั้นตอนด้านล่าง

## ระบบทำอะไรได้บ้าง

| งาน | สิ่งที่ทำได้ |
| --- | --- |
| นักเรียนและครู | จัดการโปรไฟล์ ข้อมูลติดต่อ และเปิดดูข้อมูลที่เกี่ยวข้องจากหน้าโปรไฟล์ |
| ข้อมูลโรงเรียน | จัดการสาขา ห้องเรียน รายวิชา และความเชี่ยวชาญ |
| แพ็กเกจและนัดเรียน | กำหนดจำนวนครั้ง เลือกหลายวันจากปฏิทิน ตรวจเวลาซ้อน และเลื่อนนัดรายครั้ง |
| เช็กชื่อและบันทึกการสอน | เช็กชื่อทั้งคลาส บันทึกการสอน และอัปโหลดรูปที่ระบบแปลงเป็น WebP |
| การเงินและรายงาน | บันทึกการชำระเงิน ค่าตอบแทนครู เงินเดือน สลิป และดูรายงานตามสิทธิ์ |

<a id="quick-start"></a>

## เริ่มใช้งานบนเครื่อง

ต้องมี [Git](https://git-scm.com/downloads), [Go 1.24 ขึ้นไป](https://go.dev/dl/), [Node.js 22 ขึ้นไป](https://nodejs.org/en/download) พร้อม npm และ [Docker Compose](https://docs.docker.com/compose/install/) โดยใช้ Docker Desktop ได้บน Windows และ macOS

**1. ดาวน์โหลดโปรเจกต์และสร้างไฟล์ตั้งค่า**

```powershell
git clone https://github.com/apkgap/music-school.git
cd music-school
Copy-Item .env.example .env
```

บน Bash ใช้ `cp .env.example .env` แทน `Copy-Item` จากนั้นเปิด [`.env.example`](.env.example) ดูตัวแปร และแก้ค่าใน `.env` ตามเครื่อง โดยให้รหัสและชื่อฐานข้อมูลใน `DATABASE_URL` ตรงกับค่าของ PostgreSQL และตั้ง `JWT_SECRET` เป็นค่าสุ่มของเครื่อง

**2. เริ่ม PostgreSQL และ Go API**

รันจากโฟลเดอร์รากของโปรเจกต์

```sh
docker compose up -d --wait postgres
go -C backend run ./cmd/migrate
go -C backend run ./cmd/set-admin-password -email admin@musicschool.com
go -C backend run ./cmd/api
```

ตัวตั้งรหัสจะรับรหัสจาก terminal สำหรับบัญชีแอดมินที่สร้างโดย migration สำหรับข้อมูลทดสอบ หากใช้ฐานข้อมูลเดิม ให้ระบุอีเมลของบัญชีที่มีอยู่ในฐานข้อมูลนั้น เปิด [API health check](http://localhost:8080/health) เพื่อตรวจว่า API ตอบสนอง

**3. เริ่ม Next.js ใน terminal อีกหน้าต่าง**

เปิดจากโฟลเดอร์รากของโปรเจกต์ หากเปลี่ยนพอร์ต API ให้กำหนด `NEXT_PUBLIC_API_URL` ใน `frontend/.env.local` แล้วเริ่ม Next.js ใหม่ ค่าเริ่มต้นคือ `http://localhost:8080`

```sh
cd frontend
npm ci
npm run dev
```

เปิด [หน้าเข้าสู่ระบบ](http://localhost:3000/login) แล้วเข้าสู่ระบบด้วยบัญชีและรหัสที่ตั้งไว้ ใช้ hostname เดียวกันกับทั้งเว็บและ API เช่น `localhost` เพื่อให้การส่งคุกกี้สอดคล้องกัน

<a id="urls"></a>

## URL และหน้าที่ใช้บ่อย

| URL | วิธีใช้ |
| --- | --- |
| [localhost:3000](http://localhost:3000) | หน้าภาพรวมหลังเข้าสู่ระบบ |
| [localhost:3000/login](http://localhost:3000/login) | เข้าสู่ระบบด้วยอีเมลหรือชื่อผู้ใช้และรหัสผ่าน |
| [localhost:3000/students](http://localhost:3000/students) | เปิดโปรไฟล์นักเรียน แล้วเข้าเมนูเพิ่มแพ็กเกจหรือแก้ไขตารางของแพ็กเกจ |
| [localhost:3000/teachers](http://localhost:3000/teachers) | ดูรายชื่อและเปิดโปรไฟล์ครู |
| [localhost:3000/courses](http://localhost:3000/courses) | จัดการรายวิชาที่ใช้กับแพ็กเกจ |
| [localhost:3000/schedules](http://localhost:3000/schedules) | เปิดปฏิทินรวม เลือกคลาส และเช็กชื่อนักเรียน |
| [localhost:3000/billing](http://localhost:3000/billing) / [reports](http://localhost:3000/reports) | เข้าหน้าการเงินหรือรายงานตามสิทธิ์ของบัญชี |
| [localhost:8080/health](http://localhost:8080/health) | ตรวจสถานะ Go API |
| [localhost:5050](http://localhost:5050) | pgAdmin สำหรับตรวจฐานข้อมูล เปิดด้วย `docker compose up -d pgadmin` และใช้ค่า `PGADMIN_DEFAULT_*` สำหรับล็อกอิน เมื่อตั้ง connection จาก pgAdmin ให้ใช้ host `postgres` พอร์ต `5432` |

URL ในตารางเป็นของเครื่องที่รันระบบ ส่วน [URL บน Vercel](https://music-school-akegapol.vercel.app) เป็น URL ที่ระบุไว้ใน GitHub แต่ตอบกลับ `404` ตอนตรวจสอบ ให้ใช้ URL ในตารางเพื่อทดลองระบบบนเครื่อง ดูการกำหนด routing ของ frontend และ backend บน Vercel ได้ใน [`vercel.json`](vercel.json)

<a id="architecture"></a>

## สถาปัตยกรรม

| ส่วน | เครื่องมือและหน้าที่ |
| --- | --- |
| Frontend | Next.js App Router และ TypeScript แยกหน้าและคอมโพเนนต์ ส่วนควบคุมใช้ Tailwind CSS และ shadcn/ui |
| ปฏิทิน | [FullCalendar v7](https://v7.fullcalendar.io/docs) ใช้เลือกวัน ดูคลาส และลากนัดเรียนเพื่อเริ่มแก้ไขวันเวลา |
| API | Go กับ [chi](https://github.com/go-chi/chi) รับ HTTP request และจัดกลุ่มเส้นทางตามสิทธิ์ |
| Data layer | [pgx/v5](https://github.com/jackc/pgx) จัดการ connection pool และ transaction ของ PostgreSQL |
| Session | ตรวจรหัสผ่านด้วย bcrypt แล้วส่ง JWT ผ่าน HttpOnly cookie เส้นทางที่ต้องล็อกอินตรวจสถานะบัญชีและบทบาทตามที่ route กำหนด |
| สภาพแวดล้อม | Docker Compose รัน PostgreSQL 16 และ pgAdmin สำหรับการพัฒนา |

```mermaid
flowchart LR
    Browser["Next.js App Router"] -->|"HTTP + JSON or multipart"| Router["Go / chi router"]
    Router --> Public{"Protected route?"}
    Public -->|"No"| Handler["Handler: parse request / map status"]
    Public -->|"Yes"| Auth["Validate session, account and route role"]
    Auth -->|"Allowed"| Handler
    Auth -->|"Denied"| Reject["401 / 403"]
    Handler --> Service["Service: business rules"]
    Service --> Repo["Repository: SQL / transaction"]
    Repo --> DB[("PostgreSQL 16")]
    Handler -->|"HTTP status + response"| Browser
```

| โฟลเดอร์ | หน้าที่ |
| --- | --- |
| [`frontend/src/app`](frontend/src/app) | หน้าเว็บตามเส้นทางของ Next.js |
| [`frontend/src/components`](frontend/src/components) | UI ที่ใช้ร่วมกัน เช่น ปฏิทินและฟอร์ม |
| [`frontend/src/lib/api.ts`](frontend/src/lib/api.ts) | client สำหรับเรียก Go API พร้อมส่งคุกกี้ |
| [`backend/cmd`](backend/cmd) | คำสั่งเริ่ม API รัน migration และตั้งรหัสสำหรับบัญชีที่มีอยู่ |
| [`backend/internal`](backend/internal) | handler, service, repository และโค้ดสนับสนุน |
| [`migrations`](migrations) | SQL สำหรับ schema และข้อมูลทดสอบ |

<a id="workflows"></a>

## ขั้นตอนการทำงาน

### เพิ่มแพ็กเกจและจัดตารางหลายวัน

จาก **นักเรียน → โปรไฟล์ → เพิ่มแพ็กเกจเรียน** เลือกวิชา จำนวนครั้ง และครู ห้อง หรือช่วงเวลาที่ใช้กับนัดเรียน จากนั้นเลือกวันบน FullCalendar ได้ตามจำนวนครั้งของแพ็กเกจ ระบบตรวจเวลาซ้อนของครู ห้อง และนักเรียน การบันทึกแพ็กเกจพร้อมนัดที่เลือกจะทำใน transaction เดียว

```mermaid
flowchart TD
    Start(["Open student profile"]) --> Form["Select course and session quota"]
    Form --> Calendar["Pick lesson dates on FullCalendar"]
    Calendar --> Submit["POST /api/packages/with-schedules"]
    Submit --> Check{"Valid plan and no overlap?"}
    Check -->|"No"| Fix["Show error and adjust selection"]
    Fix --> Calendar
    Check -->|"Yes"| Save["Write package, schedules and enrollments in one transaction"]
    Save --> Detail(["201 Created / return to student profile"])
```

### เลื่อนนัดเรียนในแพ็กเกจ

จากโปรไฟล์นักเรียน เปิด **แก้ไขตารางเรียน** ของแพ็กเกจ แล้วคลิกนัดเพื่อแก้วันและเวลา หรือลากนัดไปยังวันใหม่ หากช่วงเวลาชน ให้เลือกเวลาว่างแล้วตรวจอีกครั้ง สำหรับคลาสกลุ่มให้ยืนยันการแก้ไขนัดร่วมก่อนบันทึก

```mermaid
flowchart TD
    Open(["Open package calendar"]) --> Move["Click or drag an editable lesson"]
    Move --> Slot{"Conflicting slot?"}
    Slot -->|"Yes"| Change["Select another date or time"]
    Change --> Slot
    Slot -->|"No"| Group{"Group lesson?"}
    Group -->|"Yes"| Confirm["Confirm change to shared lesson"]
    Group -->|"No"| Patch["PATCH package plan"]
    Confirm --> Patch
    Patch --> Result{"API accepted update?"}
    Result -->|"No"| Error["Show validation or conflict error"]
    Error --> Move
    Result -->|"Yes"| Reload(["Refresh saved schedule"])
```

### เช็กชื่อ

เปิด **ตารางเรียน → เลือกคลาส → เช็กชื่อ** แล้วเลือกสถานะของแต่ละคน สถานะ `present` เป็นสถานะที่ใช้ตัดจำนวนครั้งของแพ็กเกจ การอัปเดตการเช็กชื่อและยอดครั้งเรียนที่เกี่ยวข้องทำใน transaction เดียว ดูยอดที่อัปเดตได้จากโปรไฟล์นักเรียน

<a id="api"></a>

## API ที่ใช้ในขั้นตอนหลัก

Base URL ในเครื่องคือ `http://localhost:8080` เส้นทางที่ต้องล็อกอินใช้คุกกี้จาก API เข้าสู่ระบบ สำหรับเส้นทางที่มีวงเล็บปีกกาให้แทนด้วย ID จริงจากระบบ

| Method และ path | การใช้งาน |
| --- | --- |
| `GET /health` | ตรวจว่า API ตอบสนอง |
| `POST /api/auth/login` | ตรวจรหัสผ่านและส่ง session cookie |
| `GET /api/auth/me` | อ่านข้อมูลบัญชีของ session ปัจจุบัน |
| `GET /api/students/{id}` | อ่านโปรไฟล์นักเรียน |
| `POST /api/packages/with-schedules` | สร้างแพ็กเกจพร้อมนัดเรียน |
| `GET /api/students/{studentId}/packages/{packageId}/plan` | โหลดแผนของแพ็กเกจ |
| `PATCH /api/students/{studentId}/packages/{packageId}/plan` | อัปเดตแผนจากหน้าแก้ไข |
| `POST /api/schedules/{id}/attendance/bulk` | บันทึกการเช็กชื่อทั้งคลาส |
| `POST /api/upload` | รับไฟล์ภาพและคืน path ของรูปที่จัดเก็บ |

ดูเส้นทางทั้งหมดและสิทธิ์ของแต่ละ route ใน [Go API entry point](backend/cmd/api/main.go)

<a id="checks"></a>

## ตรวจสอบโปรเจกต์

รันจากโฟลเดอร์ราก และติดตั้ง frontend dependencies ตามขั้นตอนด้านบนแล้ว

```sh
go -C backend vet ./...
go -C backend build ./...
go -C backend test ./...
node frontend/scripts/bem-id-codemod.mjs --check
cd frontend
npx tsc --noEmit
npm run build
```

ดูรายละเอียดของ CI ใน [GitHub Actions workflow](.github/workflows/ci.yml)
