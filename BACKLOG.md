# Feature Backlog — Music School Management System

บันทึกฟังก์ชันของระบบ (อัปเดต 2026-12-09: รอบ "สร้างเลย" เพิ่ม backend + frontend ชุดใหญ่ตามหัวข้อด้านล่าง)

สิ่งที่ทำแล้วทั้งหมด: auth + RBAC, CRUD ครู/นักเรียน/คอร์ส/ห้อง/สาขา/ความถนัด, แพ็กเกจ + แผนเรียน, ตารางเรียน (กันชน + กันลงวันหยุด), เช็กชื่อ bulk + แก้อุด, บันทึกผลเรียน (เพิ่ม/แก้ไข/ลบ), เงินเข้า (payments) + ยกเลิก, รายงาน/กราฟ/CSV, วันหยุดโรงเรียน, audit log, เปลี่ยน/รีเซ็ตรหัสผ่าน, อัปโหลดรูป webp, แดชบอร์ด admin

## Backend / API

- [x] **ค่าเรียน / บิลลิง** — ตาราง `payments` (migration 010) + `GET/POST/DELETE /api/payments`, void แบบ soft delete
- [x] **แก้ไขบันทึกผลเรียน** — `PUT /api/lesson-logs/{id}` (field เชิง schedule/student/teacher ถูกลock)
- [x] **แก้/ยกเลิกการเช็กชื่อ** — `PATCH /api/attendance/{id}` ใน tx เดียว ปรับ `remaining_sessions` คืน/หัก ให้สอดคล้อง bulk check-in, 409 เมื่อแพ็กเกจหมด/เกินโควตาคืน
- [x] **ปิดใช้งานครู/นักเรียน** — ใช้ `PUT /api/users/{id}` (`is_active=false`) คงประวัติทั้งหมด (ยังไม่มี endpoint รายตัวครู/นักเรียนโดยเฉพาะ)
- [x] **แก้/ยกเลิกแพ็กเกจ** — `PUT /api/packages/{id}` และ `DELETE /api/packages/{id}` (status=cancelled)
- [x] **จัดการรหัสผ่าน** — `POST /api/auth/change-password`, `forgot-password`/`reset-password` (โทเคน sha256 อายุ 1 ชม. dev โหมดคืน token ใน response เพื่อทดสอบ), `PUT /api/users/{id}/password` สำหรับ admin
- [ ] **Refresh token / session rotation** — ยังใช้ signed token อายุยาว (30 วันเมื่อ remember)
- [x] **วันหยุดโรงเรียน** — ตาราง `holidays` + CRUD และบังคับใช้ใน CreateSchedules / UpdateSchedule / CreatePackageWithSchedules / แผนแพ็กเกจ (book/move)
- [ ] **Availability รายครู** — ยังเป็นข้อความ `availability_note` เดิม
- [x] **รายงาน / สถิติ** — `GET /api/reports/summary|revenue|attendance` + export CSV ฝั่ง client
- [ ] **แจ้งเตือน LINE/email** — ยังไม่มี (โครงสร้างพร้อมต่อ: audit + endpoints รายงาน)
- [x] **Audit log** — ตาราง `audit_logs` + `GET /api/audit-logs` (admin) + บันทึกใน service ทุก mutation สำคัญ
- [ ] **Pagination ฝั่ง server ทุก list** — มีแล้วเฉพาะ payments/audit-logs; list เดิมยังดึงทั้งหมด
- [ ] **`GET /api/packages?student_id=`** — repo ยังคืนทั้งหมดยก filter client-side ของ PaymentFormModal

## ความปลอดภัย / RBAC

- [x] จำกัด role writes: courses/rooms → admin; packages/schedules/attendance/lesson-logs → admin|teacher; payments void, holidays writes, audit → admin (ดู route table ใน `backend/cmd/api/main.go`)
- [ ] Rate limit บน `POST /api/auth/login`

## Frontend

- [ ] **หน้า role ครู** — "ตารางสอนของฉัน" (ข้อมูลพร้อมแล้วจาก `/api/schedules`, ขอแค่ default filter = ตัวเอง)
- [ ] **Student portal** — พอร์ทัลนักเรียนดูตาราง/ประวัติ/session เหลือ
- [x] **หน้ารายงาน** — `/reports` การ์ดสถิติ + กราฟแท่ง + ตาราง % มาเรียน + ปุ่ม CSV
- [x] **หน้าการเงิน** — `/billing` ตารางเงินเข้า, filter, บันทึกรายการ, ยกเลิก (admin)
- [x] **หน้าตั้งค่า** — `/settings` 3 แท็บ: วันหยุด (CRUD), เปลี่ยนรหัสผ่านของฉัน, ประวัติการใช้งาน (audit, admin)
- [x] **แก้ไขบันทึกผลเรียนจาก UI** — ปุ่ม "แก้ไข" ในหน้า lesson-logs ใช้ LessonLogFormModal โหมด edit
- [x] **ลืมรหัสผ่านที่หน้า login** — โฟลว์ forgot → token → reset 3 ขั้นตอน
- [ ] ลบหน้าทดลอง `frontend/src/app/test-upload/` เมื่อไม่ต้องใช้

## หมายเหตุค้าง

- `frontend/src/components/ImageUploader.tsx:40` ยังขึ้นข้อความ "Backend ยังไม่เปิด" ทั้งที่ `POST /upload` มีแล้ว
- `golang.org/x/term`, `golang.org/x/sys` ถูก declare ใน `backend/go.mod` แต่ไม่ได้ใช้ (รัน `go mod tidy`)
- ต้องรัน migration ใหม่: `go -C backend run ./cmd/migrate` เพื่อสร้างตาราง `payments`, `holidays`, `audit_logs`, `password_reset_tokens`

## การตรวจสอบล่าสุด (2026-12-09)

- `go vet`, `go build`, `go test -count=1 ./...` ผ่านทั้งหมด
- `npx tsc --noEmit` ผ่าน, `node scripts/bem-id-codemod.mjs --check` PASS (70 ไฟล์)
- รัน `npm run build` — ดูผลล่าสุดในส่วนหมายเหตุการ integrate
