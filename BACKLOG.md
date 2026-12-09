# Feature Backlog — Music School Management System

บันทึกฟังก์ชันของระบบ (อัปเดต 2026-12-09: แดชบอร์ดวิเคราะห์ — โฟกัส "ทุกปี" (year=0) ใน analytics API ทุก endpoint + ตัวกรองบน /analytics, ปฏิทิน heatmap ฐานขาว (กิจกรรม=เขียว, รายรับ=ทอง, ตารางเรียน=แดง 5 ระดับ), redesign การ์ดตารางเรียน + year view ตารางสรุป, คอนโทรล/tooltip ใช้ semantic tokens รองรับ dark/light)

สิ่งที่ทำแล้วทั้งหมด: auth + RBAC, CRUD ครู/นักเรียน/คอร์ส/ห้อง/สาขา/ความถนัด, แพ็กเกจ + แผนเรียน, ตารางเรียน (กันชน + กันลงวันหยุด), เช็กชื่อ bulk + แก้อุด, บันทึกผลเรียน (เพิ่ม/แก้ไข/ลบ), เงินเข้า (payments) + ยกเลิก, รายงาน/กราฟ/CSV, วันหยุดโรงเรียน, audit log, เปลี่ยน/รีเซ็ตรหัสผ่าน, อัปโหลดรูป webp, แดชบอร์ด admin

## Backend / API

- [x] **ค่าเรียน / บิลลิง** — ตาราง `payments` (migration 010) + `GET/POST/DELETE /api/payments`, void แบบ soft delete
- [x] **แก้ไขบันทึกผลเรียน** — `PUT /api/lesson-logs/{id}` (field เชิง schedule/student/teacher ถูกลock)
- [x] **แก้/ยกเลิกการเช็กชื่อ** — `PATCH /api/attendance/{id}` ใน tx เดียว ปรับ `remaining_sessions` คืน/หัก ให้สอดคล้อง bulk check-in, 409 เมื่อแพ็กเกจหมด/เกินโควตาคืน
- [x] **ปิดใช้งานครู/นักเรียน** — ใช้ `PUT /api/users/{id}` (`is_active=false`) คงประวัติทั้งหมด (ยังไม่มี endpoint รายตัวครู/นักเรียนโดยเฉพาะ)
- [x] **แก้/ยกเลิกแพ็กเกจ** — `PUT /api/packages/{id}` และ `DELETE /api/packages/{id}` (status=cancelled)
- [x] **จัดการรหัสผ่าน** — `POST /api/auth/change-password`, `forgot-password`/`reset-password` (โทเคน sha256 อายุ 1 ชม. dev โหมดคืน token ใน response เพื่อทดสอบ), `PUT /api/users/{id}/password` สำหรับ admin
- [x] **ค่าตอบแทนอาจารย์ (เงินออก)** — ตาราง `teacher_payouts` (migration 012) + `GET/POST/DELETE /api/teacher-payouts*`, generate ร่างจาก attendance (present+late × อัตรา), คงอัตราเดิมจากรอบก่อน, ห้ามแก้รายการที่ paid/voided แล้ว; ครูเห็นเฉพาะของตัวเอง
- [x] **เงินเดือนพนักงาน (payroll)** — ตาราง `positions` / `employee_profiles` / `payroll_runs` / `payslips` (migration 013) + role `staff`, endpoint `/api/positions|employees|payroll/runs|payroll/payslips` (admin) และ `/api/payroll/my-payslips` (ทุกบัญชีดูสลิปตัวเอง)
  - Engine ภาษี/ประกันสังคมอยู่ใน `internal/service/payroll_tax.go` + unit test ผ่านตามตัวอย่าง rd.go.th (เงินเดือน 50,000 → หัก 1,716.66/เดือน, โบนัส/OT เพิ่มแบบขั้นบันไดสะสม, ธ.ค. ปัดเศษยอดคงเหลือ)
  - ประกันสังคม 5/5 ฐานขั้นสูงเท่าที่กฎหมายแต่ละปี (≤2568: 15,000 → 2569–71: 17,500 → …), PVD 0 หรือ 2–15% ทั้งสองฝ่าย, เบี้ยเลี้ยงยกเว้นฐานภาษี+สมทบ
  - รอบจ่ายสถานะ draft→approved→paid, สร้างซ้ำ/แก้รายการเฉพาะ draft, paid ห้ามลบ (ทำรอบแก้)
- [x] **ภาษีหัก ณ ที่จ่ายครู (ค่าตอบแทน 40(2))** — คอลัมน์ `tax_rate/tax_amount/net_amount` ใน `teacher_payouts` (migration 017, ค่าเริ่มต้น 3% แก้ต่อรายการได้, สืบทอดอัตราจากรอบก่อน) + `GET /api/teacher-payouts/wht` สรุป ภ.ง.ด.3 รายเดือน + คอลัมน์หัก/สุทธิและปุ่ม CSV ใน UI
- [x] **Analytics API + shadcn chart** — `GET /api/analytics/students|finance` (staff) + `/api/analytics/staff` (admin) ใน `internal/{model,repository,service,handler}/analytics.go` + `ui/chart.tsx` (ChartContainer/Tooltip/Legend บน recharts v3 ธีมเข้ม palette 7 สี)
  - หน้า `/performance` (เมนู ผลประกอบการ, admin+teacher): KPI รายได้/ต้นทุน/กำไร, ComposedChart รายเดือน (bars รายได้+ต้นทุนซ้อน + เส้นกำไร), donut ช่องทาง, bar คอร์ส, bar ครู net+tax — สลับ 6M/12M + หน้า `/payroll/staff-analytics` (submenu เงินเดือนพนักงาน, admin): อายุเฉลี่ย/ช่วงอายุ/ประเภทจ้าง/ตำแหน่งเทียบเงินเดือน — /reports คงเป็นตาราง/กราฟสรุปเดิม + การ์ดลิงก์ไป 2 หน้านี้
  - `/students/analytics` (submenu นักเรียน): อายุเฉลี่ย/มัธยฐาน, histogram ช่วงอายุ, donut เพศ, bar tier, area นักเรียนเข้าใหม่ 12 เดือน
  - seed `018_seed_student_demographics.sql`: student_profiles 15 คน (เกิด/เพศ/tier) + กระจายวันสมัครเป็นกราฟเติบโต
- [x] **หน้า `/analytics` (แดชบอร์ดวิเคราะห์)** — hub หลักแบบ TAB กดสลับ 6 แท็บ: ภาพรวม (KPI + combo การเงิน) / ปฏิทินสมัครเรียน / ตารางเรียน / นักเรียน (StudentInsights + CourseBreakdown) / ผลประกอบการ (FinanceAnalyticsSection) / พนักงาน (StaffAnalyticsSection, admin) พร้อม deep-link `?tab=` — ยุบหน้า `/performance`, `/payroll/staff-analytics`, `/students/analytics` เข้าเป็นแท็บ (ลบหน้าเก่า+submenu ซ้ำแล้ว)
- [x] **หน้า `/reports`** — คงเป็นตารางรายงาน + CSV (ต่างหน้าที่: reporting = ตาราง/ส่งออก, analytics = กราฟ) มีการ์ดลิงก์ไปแท็บกราฟใน /analytics
- [x] **Analytics APIs (ยุบซ้ำแล้ว)** — เหลือ 5 ตัว: `/api/analytics/finance?year` (monthly gross/teacher_net/staff/net + new/renewal + by_method/course/teachers + totals), `enrollment-heatmap`, `schedule-heatmap`, `students` (bands 4-6..26+ + top_instrument), `staff` (admin) — ลบ `/api/analytics/age-distribution`, `/api/analytics/financial-summary`, `/api/reports/revenue` (ซ้ำ finance) + types/query/handler ที่ตาย, เพิ่ม unit test contract ใหม่
- [ ] **Refresh token / session rotation** — ยังใช้ signed token อายุยาว (30 วันเมื่อ remember)
- [x] **วันหยุดโรงเรียน** — ตาราง `holidays` + CRUD และบังคับใช้ใน CreateSchedules / UpdateSchedule / CreatePackageWithSchedules / แผนแพ็กเกจ (book/move)
- [ ] **Availability รายครู** — ยังเป็นข้อความ `availability_note` เดิม
- [x] **รายงาน / สถิติ** — `GET /api/reports/summary|attendance` + export CSV ฝั่ง client (revenue ย้ายไป analytics/finance แล้ว)
- [ ] **แจ้งเตือน LINE/email** — ยังไม่มี (โครงสร้างพร้อมต่อ: audit + endpoints รายงาน)
- [x] **Audit log** — ตาราง `audit_logs` + `GET /api/audit-logs` (admin) + บันทึกใน service ทุก mutation สำคัญ
- [ ] **Pagination ฝั่ง server ทุก list** — มีแล้วเฉพาะ payments/audit-logs/teacher-payouts; list เดิมยังดึงทั้งหมด
- [ ] **`GET /api/packages?student_id=`** — repo ยังคืนทั้งหมดยก filter client-side ของ PaymentFormModal

## ความปลอดภัย / RBAC

- [x] จำกัด role writes: courses/rooms → admin; packages/schedules/attendance/lesson-logs → admin|teacher; payments void, holidays writes, audit → admin (ดู route table ใน `backend/cmd/api/main.go`)
- [x] Rate limit บน `POST /api/auth/login` (พร้อม forgot/reset) — 10 ครั้ง/IP+บัญชี ต่อนาที → 429 + Retry-After (`internal/auth/ratelimit.go`, มี unit test)

## Frontend

- [x] **หน้า role ครู** — `/schedules` เปิดมาด้วยตัวกรอง "ครู" = ตัวเองอัตโนมัติสำหรับ role teacher (แก้/ล้างได้)
- [x] **ลบหน้าทดลอง test-upload** — พร้อม reference ใน nav/TopBar/dashboard (การ์ดใหม่เป็น shortcut เงินเดือน)
- [ ] **Student portal** — พอร์ทัลนักเรียนดูตาราง/ประวัติ/session เหลือ
- [x] **หน้ารายงาน** — `/reports` การ์ดสถิติ + กราฟแท่ง + ตาราง % มาเรียน + ปุ่ม CSV
- [x] **หน้าการเงิน** — `/billing` 2 แท็บ: เงินเข้า (นักเรียน) และ ค่าตอบแทน (ครู) พร้อมปุ่มคำนวณจากเช็กชื่อ, full pagination ทั้งคู่
- [x] **หน้าตั้งค่า** — `/settings` 3 แท็บ: วันหยุด (CRUD), เปลี่ยนรหัสผ่านของฉัน, ประวัติการใช้งาน (audit, admin)
- [x] **หน้าเงินเดือนพนักงาน** — `/payroll` (admin) 4 แท็บ: พนักงาน, รอบจ่ายเงิน, ตำแหน่ง, แบบนำส่ง/รายงาน — ทุกการกดยืนยันใช้ popup shadcn
- [x] **สมัครสมาชิกบริษัท (member registration)** — `POST /api/members/register` (transaction: users bcrypt จริง + employee_profiles + ประวัติเงินเดือน) + modal ฟอร์มครบ 5 ส่วน (บัญชี/ส่วนตัว/ติดต่อฉุกเฉิน/การจ้าง/ลดหย่อน) แทนปุ่มเพิ่มพนักงานเดิม
- [x] **ค่าลดหย่อนแบบ ล.ย.01** — คู่สมรส/บุตร/บิดามารดา/ดอกเบี้ยบ้าน/ประกัน/ศึกษา/อื่น → ต่อเข้า engine ภ.ง.ด.1 (ลดภาษีสะสมจริง, มี unit test)
- [x] **ประวัติการปรับเงินเดือน (effective-dated)** — ตาราง `employee_salary_history`, Generate เลือกเงินเดือนตามเดือนของรอบ, UI modal ไทม์ไลน์ + ฟิลด์วันมีผล/เหตุผลตอนแก้เงินเดือน
- [x] **ไฟล์นำส่ง สปส.1-10 / ภ.ง.ด.1 / 1ก / 50 ทวิ** — endpoint รายงาน + แท็บ "แบบนำส่ง/รายงาน" (ตาราง + ยอดรวม + CSV + ใบ 50 ทวิพิมพ์ได้)
- [x] **สลิปพิมพ์ได้ + พอร์ทัลสลิปตัวเอง** — `PaySlipSheet` (โหมดสลิป/50ทวิ, print CSS) ปุ่มในหน้ารอบจ่าย + `/payslips` (ทุก role ดูสลิป/ยอดปีของตัวเอง)
- [x] **mockup ข้อมูลการเงิน + activity 1 ปี** — `016_seed_finance_mock.sql` (พนักงาน 7 คน รวมครูกฤตเงินเดือนประจำ, 12 รอบจ่าย 84 สลิป integrity 0, ค่าตอบแทนครู มิ.ย.–ธ.ค., payments ธ.ค.) และ `020_seed_activity_history.sql` กระจายตารางเรียน/เช็กชื่อ/สมัครเรียนทั้ง 12 เดือน (ปฏิทินสมัคร 304/365 วัน, density matrix 31/77 ช่อง) แก้จุดเดิมที่ activity กระจุก 3 เดือนทำให้ heatmap ดูว่าง — รันเข้าทั้ง docker local และ Neon แล้ว
- [x] **แก้ไขบันทึกผลเรียนจาก UI** — ปุ่ม "แก้ไข" ในหน้า lesson-logs ใช้ LessonLogFormModal โหมด edit
- [x] **ลืมรหัสผ่านที่หน้า login** — โฟลว์ forgot → token → reset 3 ขั้นตอน
- [ ] ลบหน้าทดลอง `frontend/src/app/test-upload/` เมื่อไม่ต้องใช้
- [x] **Popup ยืนยันแบบ shadcn แทน window.confirm/alert** — `ConfirmProvider` + `useConfirm()` ใน `components/ui/ConfirmDialog.tsx` ใช้ทั้ง billing/payouts/holidays/bulk-delete แล้ว

## หมายเหตุค้าง

- แก้แล้ว: `ImageUploader` ไม่บอก "Backend ยังไม่เปิด" หลอกอีก (ข้อความตรงสาเหตุ + fallback เดิมยังทำงาน)
- `frontend/src/components/ImageUploader.tsx:40` ยังขึ้นข้อความ "Backend ยังไม่เปิด" ทั้งที่ `POST /upload` มีแล้ว
- `golang.org/x/term`, `golang.org/x/sys` ถูก declare ใน `backend/go.mod` แต่ไม่ได้ใช้ (รัน `go mod tidy`)
- ต้องรัน migration ใหม่: `go -C backend run ./cmd/migrate -seed` เพื่อสร้างตาราง + seed dev ถึง `016` (payments/holidays/audit_logs/password_reset_tokens, teacher_payouts, payroll, payroll_plus, member_registration, seed_finance_mock)
- `migrations/016_seed_finance_mock.sql` = ข้อมูล mock การเงินทั้งระบบ (dev เท่านั้น) — ถ้าต้องการฐานข้อมูลโล่งให้ `docker compose down -v` แล้วรัน migration ใหม่โดยข้ามไฟล์ seed

## การตรวจสอบล่าสุด (2026-12-09)

- `go vet`, `go build`, `go test -count=1 ./...` ผ่านทั้งหมด
- `npx tsc --noEmit` ผ่าน, `node scripts/bem-id-codemod.mjs --check` PASS (71 ไฟล์)
- `npm run build` ผ่าน (คง warning unused ตัวแปรเดิม 2 จุดใน schedules/students)

## แนวทางระบบการเงิน (payroll / ภาษี) — สำหรับเฟสถัดไป

โครงสร้างปัจจุบัน: เงินเข้า = `payments` (นักเรียน), เงินออก = `teacher_payouts` (ค่าตอบแทนครูนับเป็นครั้ง) — แยกตารางแต่กลุ่มเมนู/รายงานเดียวกัน

ลำดับที่ควรทำ:

1. **ภาษีหัก ณ ที่จ่ายค่าตอบแทนครู (จ้างทำของ 40(2))**
   - เพิ่มคอลัมน์ `tax_rate` (ค่าเริ่มต้น 3%), `tax_amount`, `net_amount` ใน `teacher_payouts`
   - ตอน generate/แก้ rate ให้คำนวณ gross → tax → net อัตโนมัติ, ยอดที่ตัดจ่ายจริง = net
   - รายงานสรุป ภ.ง.ด.1 / ใบหัก ณ ที่จ่ายต่อเดือน (CSV สำหรับนักบัญชี)
2. **เงินเดือนพนักงาน (เงินได้ 40(1))** — ทำแล้ว ✅ (`/payroll` + engine ใน `payroll_tax.go`)
   - ตาราง `payroll_runs`/`payslips`: employee(user_id), เดือน, base, OT/ค่ากะ/คอม/โบนัส/เบี้ยเลี้ยง, หักประกันสังคม ม.33 5% (เพดานฐานตามปี 15,000→17,500 ฐาน 1 ม.ค. 2569), ภาษี progressive, PVD 2–15% สองฝ่าย, net, สถานะ draft/approved/paid/voided
   - คงเหลือเฟส 2b: ค่าลดหย่อนเฉพาะบุคคลตามแบบ ล.ย.01 (คู่สมรส/บุตร/ดอกเบี้ยบ้าน) — ตอนนี้ใช้ส่วนตัว 60,000 + ชั้น 10,000 ของ PVD เท่านั้น
3. **รายจ่ายดำเนินการอื่น**
   - ตาราง `other_expenses`: category (ค่าห้อง/อุปกรณ์/ไฟฟ้า/การตลาด), amount, paid_at, voided ได้แบบ payments
4. **รายงานภาพรวม (หน้า reports)**
   - P&L รายเดือน: รายรับ (payments ไม่ voided) − ค่าตอบแทนครู net − เงินเดือน − อื่น ๆ = กำไรสุทธิ
   - ต้นทุนต่อคอร์ส/ต่อครู (เทียบ revenue กับ payout ตาม teacher_id)
   - หมายเหตุ: ตัวเลขภาษีเป็นการช่วยคำนวณ ไม่ใช่การยื่นแบบ — ให้นักบัญชีตรวจก่อนใช้งานจริง
