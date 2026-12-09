import type { ApiResponse, HealthData, UploadResult } from "@/types/api";
import type {
  AttendanceLog,
  AttendanceStatus,
  AuditLogEntry,
  Branch,
  Course,
  CourseLevel,
  EmployeeProfile,
  EmploymentType,
  Holiday,
  LessonLog,
  PackagePlan,
  PackageStatus,
  PaginatedList,
  PaymentListResult,
  PaymentMethod,
  PaymentRecord,
  PayoutListResult,
  TeacherPayout,
  TeacherWithholdingRow,
  PayrollRun,
  Payslip,
  Position,
  UpdatePayslipPayload,
  MemberRegistrationPayload,
  MemberRegistrationResult,
  SalaryChange,
  SSReportRow,
  WithholdingRow,
  AnnualIncomeRow,
  ReportsAttendanceByTeacher,
  ReportsRevenuePoint,
  ReportsSummary,
  Room,
  Schedule,
  ScheduleEnrollment,
  SpecialtyItem,
  StudentGender,
  StudentPackage,
  StudentTier,
  StudentWithProfile,
  TeacherProfile,
  TeacherWithProfile,
  UpdatePackagePlan,
  User,
  UserRole,
} from "@/types/models";

// Empty/"" means same-origin (e.g. Vercel services rewrites route /api and
// /uploads to the backend on the same domain); unset falls back to local dev.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080"
).replace(/\/+$/, "");

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export class ApiRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function parseApiResponse<T>(res: Response, path: string): Promise<ApiResponse<T>> {
  const raw = await res.text();
  try {
    return JSON.parse(raw) as ApiResponse<T>;
  } catch {
    const status = res.status;
    if (status === 404) {
      throw new ApiRequestError(
        `ไม่พบ endpoint ${path} บนเซิร์ฟเวอร์ — ตรวจสอบว่ากำลังรัน backend เวอร์ชันล่าสุด`,
        status
      );
    }
    throw new ApiRequestError(
      `เซิร์ฟเวอร์ตอบกลับไม่ใช่ JSON สำหรับ ${path} (HTTP ${status})`,
      status
    );
  }
}

async function apiRequest<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  const payload = await parseApiResponse<T>(res, path);
  if (!res.ok || !payload.success) {
    if (res.status === 401 && !path.startsWith("/api/auth/") && typeof window !== "undefined") {
      window.dispatchEvent(new Event("music-school:session-expired"));
    }
    throw new ApiRequestError(
      payload.error || `Request ${path} failed with status ${res.status}`,
      res.status
    );
  }
  return payload.data as T;
}

export function fetchTeacherProfile(id: string): Promise<TeacherWithProfile> {
  return apiRequest<TeacherWithProfile>("/api/teachers/" + encodeURIComponent(id));
}

export function saveTeacherProfile(payload: {
  full_name: string;
  email: string;
  phone: string;
  specialty: string;
  is_active?: boolean;
  profile: TeacherProfile;
}, id?: string): Promise<TeacherWithProfile> {
  return apiRequest<TeacherWithProfile>(id ? "/api/teachers/" + encodeURIComponent(id) : "/api/teachers", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(payload),
  });
}

export interface BootstrapPayload {
  users: User[];
  courses: Course[];
  rooms: Room[];
  branches?: Branch[];
  specialties?: SpecialtyItem[];
  packages: StudentPackage[];
  schedules: Schedule[];
  enrollments: ScheduleEnrollment[];
  attendance: AttendanceLog[];
  lesson_logs: LessonLog[];
}

export async function checkHealth(): Promise<ApiResponse<HealthData>> {
  const res = await fetch(`${API_BASE_URL}/health`, {
    method: "GET",
    cache: "no-store",
  });
  return res.json();
}

export async function fetchBootstrapData(): Promise<BootstrapPayload> {
  return apiRequest<BootstrapPayload>("/api/bootstrap");
}

export interface UserListQuery {
  role?: UserRole;
  is_active?: boolean;
  q?: string;
}

function buildUserQueryString(params?: UserListQuery): string {
  if (!params) return "";
  const search = new URLSearchParams();
  if (params.role) search.set("role", params.role);
  if (typeof params.is_active === "boolean") {
    search.set("is_active", String(params.is_active));
  }
  if (params.q && params.q.trim()) search.set("q", params.q.trim());
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export async function fetchUsers(params?: UserListQuery): Promise<User[]> {
  return apiRequest<User[]>(`/api/users${buildUserQueryString(params)}`);
}

export async function fetchTeachers(
  params?: Omit<UserListQuery, "role">
): Promise<User[]> {
  return apiRequest<User[]>(`/api/teachers${buildUserQueryString(params)}`);
}

export async function fetchStudents(
  params?: Omit<UserListQuery, "role">
): Promise<User[]> {
  return apiRequest<User[]>(`/api/students${buildUserQueryString(params)}`);
}

export interface CreateStudentPayload {
  username: string;
  email: string;
  password: string;
  full_name: string;
  phone?: string;
  avatar_url?: string;
  is_active?: boolean;
  nickname?: string;
  birth_date?: string;
  gender: StudentGender;
  school_name?: string;
  grade_level?: string;
  line_id?: string;
  address?: string;
  subdistrict?: string;
  district?: string;
  province?: string;
  postal_code?: string;
  parent_name?: string;
  parent_phone?: string;
  parent_relation?: string;
  musical_background?: string;
  medical_notes?: string;
  notes?: string;
  tier: StudentTier;
}

export async function createStudent(
  data: CreateStudentPayload
): Promise<StudentWithProfile> {
  return apiRequest<StudentWithProfile>("/api/students", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function fetchStudentDetail(id: string): Promise<StudentWithProfile> {
  return apiRequest<StudentWithProfile>(`/api/students/${id}`);
}

export interface UpdateStudentPayload
  extends Omit<CreateStudentPayload, "username" | "password"> {
  username?: string;
  password?: string;
}

export async function updateStudent(
  id: string,
  data: UpdateStudentPayload
): Promise<StudentWithProfile> {
  return apiRequest<StudentWithProfile>(`/api/students/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function createUser(data: {
  email: string;
  full_name: string;
  phone?: string;
  avatar_url?: string;
  role: UserRole;
  specialty?: string;
}): Promise<User> {
  return apiRequest<User>("/api/users", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateUser(
  id: string,
  data: {
    email: string;
    full_name: string;
    phone?: string;
    avatar_url?: string;
    role: UserRole;
    specialty?: string;
    is_active?: boolean;
  }
): Promise<User> {
  return apiRequest<User>(`/api/users/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function fetchCourses(): Promise<Course[]> {
  return apiRequest<Course[]>("/api/courses");
}

export async function fetchRooms(): Promise<Room[]> {
  return apiRequest<Room[]>("/api/rooms");
}

export async function createRoom(data: {
  name: string;
  instrument?: string;
  capacity: number;
  description?: string;
}): Promise<Room> {
  return apiRequest<Room>("/api/rooms", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateRoom(
  id: string,
  data: {
    name: string;
    instrument?: string;
    capacity: number;
    description?: string;
    is_active?: boolean;
  }
): Promise<Room> {
  return apiRequest<Room>(`/api/rooms/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function createCourse(data: {
  title: string;
  description?: string;
  instrument: string;
  level: CourseLevel;
  duration_minutes: number;
  default_sessions: number;
  price: number;
}): Promise<Course> {
  return apiRequest<Course>("/api/courses", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateCourse(
  id: string,
  data: {
    title: string;
    description?: string;
    instrument: string;
    level: CourseLevel;
    duration_minutes: number;
    default_sessions: number;
    price: number;
    is_active?: boolean;
  }
): Promise<Course> {
  return apiRequest<Course>(`/api/courses/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function createPackage(data: {
  student_id: string;
  course_id: string;
  total_sessions: number;
}): Promise<StudentPackage> {
  return apiRequest<StudentPackage>("/api/packages", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function createPackageWithSchedules(data: {
  student_id: string;
  course_id: string;
  total_sessions: number;
  teacher_id?: string;
  start_time?: string;
  end_time?: string;
  room?: string;
  title?: string;
  notes?: string;
  scheduled_dates: string[];
}): Promise<{ package: StudentPackage; schedules: Schedule[] }> {
  return apiRequest<{ package: StudentPackage; schedules: Schedule[] }>(
    "/api/packages/with-schedules",
    {
      method: "POST",
      body: JSON.stringify(data),
    }
  );
}

function packagePlanPath(studentId: string, packageId: string) {
  return `/api/students/${encodeURIComponent(studentId)}/packages/${encodeURIComponent(packageId)}/plan`;
}

export function fetchPackagePlan(studentId: string, packageId: string): Promise<PackagePlan> {
  return apiRequest<PackagePlan>(packagePlanPath(studentId, packageId));
}

export async function updatePackagePlan(studentId: string, packageId: string, change: UpdatePackagePlan): Promise<void> {
  await apiRequest<unknown>(packagePlanPath(studentId, packageId), {
    method: "PATCH",
    body: JSON.stringify(change),
  });
}

export async function createSchedules(data: {
  class_type: string;
  max_students: number;
  title?: string;
  course_id: string;
  teacher_id: string;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  room?: string;
  notes?: string;
  repeat_weeks: number;
  selected_packages: { student_id: string; student_package_id: string }[];
}): Promise<Schedule[]> {
  return apiRequest<Schedule[]>("/api/schedules", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateSchedule(
  id: string,
  data: {
    class_type: string;
    max_students: number;
    title?: string;
    course_id: string;
    teacher_id: string;
    scheduled_date: string;
    start_time: string;
    end_time: string;
    room?: string;
    notes?: string;
    selected_packages: { student_id: string; student_package_id: string }[];
  }
): Promise<Schedule> {
  return apiRequest<Schedule>(`/api/schedules/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function cancelSchedule(id: string): Promise<void> {
  await apiRequest<unknown>(`/api/schedules/${id}/cancel`, {
    method: "PATCH",
  });
}

export async function bulkCheckIn(
  scheduleId: string,
  items: { student_id: string; status: AttendanceStatus; remarks?: string }[]
): Promise<unknown> {
  return apiRequest<unknown>(`/api/schedules/${scheduleId}/attendance/bulk`, {
    method: "POST",
    body: JSON.stringify({ items }),
  });
}

export async function fetchLessonLogs(): Promise<LessonLog[]> {
  return apiRequest<LessonLog[]>("/api/lesson-logs");
}

export async function loginWithPassword(
  identifier: string,
  password: string,
  remember = true
): Promise<{ user: User; token: string }> {
  return apiRequest<{ user: User; token: string }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ identifier, password, remember }),
  });
}

export async function logoutSession(): Promise<void> {
  await apiRequest<unknown>("/api/auth/logout", { method: "POST" });
}

export function fetchAuthUser(): Promise<User> {
  return apiRequest<User>("/api/auth/me");
}

export async function deleteUser(id: string): Promise<void> {
  await apiRequest<unknown>(`/api/users/${id}`, { method: "DELETE" });
}

export async function deleteCourse(id: string): Promise<void> {
  await apiRequest<unknown>(`/api/courses/${id}`, { method: "DELETE" });
}

export async function deleteRoom(id: string): Promise<void> {
  await apiRequest<unknown>(`/api/rooms/${id}`, { method: "DELETE" });
}

export async function fetchBranches(): Promise<Branch[]> {
  return apiRequest<Branch[]>("/api/branches");
}

export async function createBranch(data: {
  name: string;
  code?: string;
  phone?: string;
  address?: string;
  subdistrict?: string;
  district?: string;
  province?: string;
  postal_code?: string;
  is_active?: boolean;
}): Promise<Branch> {
  return apiRequest<Branch>("/api/branches", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateBranch(
  id: string,
  data: {
    name: string;
    code?: string;
    phone?: string;
    address?: string;
    subdistrict?: string;
    district?: string;
    province?: string;
    postal_code?: string;
    is_active?: boolean;
  }
): Promise<Branch> {
  return apiRequest<Branch>(`/api/branches/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function deleteBranch(id: string): Promise<void> {
  await apiRequest<unknown>(`/api/branches/${id}`, { method: "DELETE" });
}

export async function fetchSpecialties(): Promise<SpecialtyItem[]> {
  return apiRequest<SpecialtyItem[]>("/api/specialties");
}

export async function createSpecialty(data: {
  name: string;
  category: string;
  is_active?: boolean;
}): Promise<SpecialtyItem> {
  return apiRequest<SpecialtyItem>("/api/specialties", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateSpecialty(
  id: string,
  data: {
    name: string;
    category: string;
    is_active?: boolean;
  }
): Promise<SpecialtyItem> {
  return apiRequest<SpecialtyItem>(`/api/specialties/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function deleteSpecialty(id: string): Promise<void> {
  await apiRequest<unknown>(`/api/specialties/${id}`, { method: "DELETE" });
}

export async function deleteLessonLog(id: string): Promise<void> {
  await apiRequest<unknown>(`/api/lesson-logs/${id}`, { method: "DELETE" });
}

export async function createLessonLog(data: {
  schedule_id: string;
  teacher_id: string;
  student_id: string;
  topic: string;
  summary?: string;
  homework?: string;
  practice_minutes?: number;
  image_path?: string;
  image_size_bytes?: number;
}): Promise<LessonLog> {
  return apiRequest<LessonLog>("/api/lesson-logs", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function uploadLessonImage(
  file: File
): Promise<ApiResponse<UploadResult>> {
  const formData = new FormData();
  formData.append("image", file);

  const res = await fetch(`${API_BASE_URL}/api/upload`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  const payload = await parseApiResponse<UploadResult>(res, "/api/upload");
  if (!res.ok || !payload.success) {
    throw new Error(payload.error || `Upload failed with status ${res.status}`);
  }
  return payload;
}

// ---------------------------------------------------------------------------
// Query-string helper for the newer endpoints (payments / reports / audit)
// ---------------------------------------------------------------------------

function buildQueryString(
  params: Record<string, string | number | boolean | undefined | null>
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (!text) continue;
    search.set(key, text);
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

// ---------------------------------------------------------------------------
// Billing (payments)
// ---------------------------------------------------------------------------

export interface PaymentListQuery {
  student_id?: string;
  package_id?: string;
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
  q?: string;
  page?: number;
  limit?: number;
}

/**
 * GET /api/payments.
 * `total` is the SUM of non-voided amounts matching the filter, and
 * `count` is the number of rows (voided included) for count-based pagination.
 */
export async function fetchPayments(
  params?: PaymentListQuery
): Promise<PaymentListResult> {
  return apiRequest<PaymentListResult>(
    `/api/payments${buildQueryString({ ...(params ?? {}) })}`
  );
}

export interface CreatePaymentPayload {
  student_id: string;
  package_id?: string;
  amount: number;
  method: PaymentMethod;
  description?: string;
  paid_at?: string; // YYYY-MM-DD
}

export async function createPayment(
  data: CreatePaymentPayload
): Promise<PaymentRecord> {
  return apiRequest<PaymentRecord>("/api/payments", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function voidPayment(id: string): Promise<void> {
  await apiRequest<unknown>(`/api/payments/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// ---------------------------------------------------------------------------
// Teacher payouts (ค่าตอบแทนอาจารย์ — ฝั่งรายจ่ายของกลุ่มการเงิน)
// ---------------------------------------------------------------------------

export interface PayoutListQuery {
  teacher_id?: string;
  status?: string;
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
  page?: number;
  limit?: number;
}

export async function fetchTeacherPayouts(
  params?: PayoutListQuery
): Promise<PayoutListResult> {
  return apiRequest<PayoutListResult>(
    `/api/teacher-payouts${buildQueryString({ ...(params ?? {}) })}`
  );
}

export interface GeneratePayoutsPayload {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  default_rate: number;
}

export async function generateTeacherPayouts(
  data: GeneratePayoutsPayload
): Promise<TeacherPayout[]> {
  return apiRequest<TeacherPayout[]>("/api/teacher-payouts/generate", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export interface UpdatePayoutPayload {
  rate_per_session?: number;
  tax_rate?: number;
  note?: string;
  mark_paid?: boolean;
}

export async function fetchTeacherPayoutWithholding(params: {
  year: number;
  month: number;
}): Promise<TeacherWithholdingRow[]> {
  return apiRequest<TeacherWithholdingRow[]>(
    `/api/teacher-payouts/wht${buildQueryString(params)}`
  );
}

export async function updateTeacherPayout(
  id: string,
  data: UpdatePayoutPayload
): Promise<TeacherPayout> {
  return apiRequest<TeacherPayout>(
    `/api/teacher-payouts/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(data) }
  );
}

export async function voidTeacherPayout(id: string): Promise<TeacherPayout> {
  return apiRequest<TeacherPayout>(
    `/api/teacher-payouts/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}

// ---------------------------------------------------------------------------
// Payroll (เงินเดือนพนักงาน)
// ---------------------------------------------------------------------------

export async function fetchPositions(params?: {
  include_inactive?: boolean;
}): Promise<Position[]> {
  return apiRequest<Position[]>(
    `/api/positions${buildQueryString({ ...(params ?? {}) })}`
  );
}

export interface PositionPayload {
  name: string;
  description?: string;
  is_active?: boolean;
}

export async function createPosition(data: PositionPayload): Promise<Position> {
  return apiRequest<Position>("/api/positions", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updatePosition(
  id: string,
  data: PositionPayload
): Promise<Position> {
  return apiRequest<Position>(`/api/positions/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function deletePosition(id: string): Promise<void> {
  await apiRequest<unknown>(`/api/positions/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function fetchEmployees(): Promise<EmployeeProfile[]> {
  return apiRequest<EmployeeProfile[]>("/api/employees");
}

export interface UpsertEmployeePayload {
  user_id: string;
  position_id?: string;
  hire_date?: string; // YYYY-MM-DD
  base_salary: number;
  employment_type: EmploymentType;
  pvd_rate: number;
  insured: boolean;
  bank_name?: string;
  bank_account?: string;
  notes?: string;
  salary_effective_from?: string; // YYYY-MM-DD, record salary change
  salary_reason?: string;
  national_id?: string;
  birth_date?: string;
  gender?: string;
  address?: string;
  subdistrict?: string;
  district?: string;
  province?: string;
  postal_code?: string;
  emergency_name?: string;
  emergency_phone?: string;
  emergency_relationship?: string;
  dep_spouse?: number;
  dep_children?: number;
  dep_parents?: number;
  allow_housing?: number;
  allow_insurance?: number;
  allow_education?: number;
  allow_other?: number;
}

export async function upsertEmployee(
  data: UpsertEmployeePayload
): Promise<EmployeeProfile> {
  return apiRequest<EmployeeProfile>("/api/employees", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function deleteEmployee(userId: string): Promise<void> {
  await apiRequest<unknown>(
    `/api/employees/${encodeURIComponent(userId)}`,
    { method: "DELETE" }
  );
}

export async function fetchPayrollRuns(): Promise<PayrollRun[]> {
  return apiRequest<PayrollRun[]>("/api/payroll/runs");
}

export interface CreatePayrollRunPayload {
  period_year: number;
  period_month: number;
  pay_date?: string; // defaults to last day of the period month
  note?: string;
}

export async function createPayrollRun(
  data: CreatePayrollRunPayload
): Promise<PayrollRun> {
  return apiRequest<PayrollRun>("/api/payroll/runs", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function fetchPayrollRun(id: string): Promise<{
  run: PayrollRun;
  payslips: Payslip[];
}> {
  return apiRequest<{ run: PayrollRun; payslips: Payslip[] }>(
    `/api/payroll/runs/${encodeURIComponent(id)}`
  );
}

export async function generatePayrollRun(id: string): Promise<Payslip[]> {
  return apiRequest<Payslip[]>(
    `/api/payroll/runs/${encodeURIComponent(id)}/generate`,
    { method: "POST" }
  );
}

export type PayrollRunAction = "approve" | "mark_paid" | "void" | "reopen";

export async function payrollRunAction(
  id: string,
  action: PayrollRunAction,
  note?: string
): Promise<PayrollRun> {
  return apiRequest<PayrollRun>(
    `/api/payroll/runs/${encodeURIComponent(id)}/action`,
    { method: "POST", body: JSON.stringify({ action, note }) }
  );
}

export async function updatePayslip(
  id: string,
  data: UpdatePayslipPayload
): Promise<Payslip> {
  return apiRequest<Payslip>(
    `/api/payroll/payslips/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(data) }
  );
}

export async function fetchMyPayslips(): Promise<Payslip[]> {
  return apiRequest<Payslip[]>("/api/payroll/my-payslips");
}

// ---------------------------------------------------------------------------
// Member registration (สมัครสมาชิกบริษัท) + payroll reports (แบบนำส่ง)
// ---------------------------------------------------------------------------

export async function registerMember(
  data: MemberRegistrationPayload
): Promise<MemberRegistrationResult> {
  return apiRequest<MemberRegistrationResult>("/api/members/register", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function fetchSalaryHistory(userId: string): Promise<SalaryChange[]> {
  return apiRequest<SalaryChange[]>(
    `/api/employees/${encodeURIComponent(userId)}/salary-history`
  );
}

export async function fetchSSReport(params: {
  year: number;
  month: number;
}): Promise<{ rows: SSReportRow[]; run_status: string | null }> {
  return apiRequest<{ rows: SSReportRow[]; run_status: string | null }>(
    `/api/payroll/reports/social-security${buildQueryString(params)}`
  );
}

export async function fetchWithholdingReport(params: {
  year: number;
  month: number; // 0 = whole year (ภ.ง.ด.1ก)
  scope: "pnd1" | "pnd1k";
}): Promise<WithholdingRow[]> {
  return apiRequest<WithholdingRow[]>(
    `/api/payroll/reports/withholding${buildQueryString(params)}`
  );
}

export async function fetchAnnualIncome(params: { year: number }): Promise<AnnualIncomeRow[]> {
  return apiRequest<AnnualIncomeRow[]>(
    `/api/payroll/reports/annual-income${buildQueryString(params)}`
  );
}

export async function fetchMyAnnualIncome(params: { year: number }): Promise<AnnualIncomeRow[]> {
  return apiRequest<AnnualIncomeRow[]>(
    `/api/payroll/my-annual-income${buildQueryString(params)}`
  );
}

// ---------------------------------------------------------------------------
// Analytics (ผลประกอบการ + ประชาศาสตร์)
// ---------------------------------------------------------------------------

export interface AnalyticsBucket {
  label: string;
  count: number;
  avg?: number;
}

export interface AnalyticsKeyCount {
  key: string;
  label: string;
  count: number;
}

export interface FinanceMonthPoint {
  month: string; // YYYY-MM
  revenue: number;
  teacher_cost: number;
  staff_cost: number;
  net: number;
}

export interface FinanceMethodSlice {
  method: string;
  label: string;
  total: number;
  count: number;
}

export interface FinanceCourseRevenue {
  course: string;
  total: number;
}

export interface FinanceTeacherRow {
  teacher_name: string;
  gross: number;
  tax: number;
  net: number;
}

export interface FinanceAnalytics {
  from: string;
  to: string;
  monthly: FinanceMonthPoint[];
  by_method: FinanceMethodSlice[];
  by_course: FinanceCourseRevenue[];
  teachers: FinanceTeacherRow[];
  revenue_total: number;
  teacher_cost_total: number;
  staff_cost_total: number;
  withheld_tax_total: number;
  net_total: number;
}

export interface StudentAnalytics {
  total: number;
  active: number;
  inactive: number;
  age_avg: number;
  age_median: number;
  age_buckets: AnalyticsBucket[];
  genders: AnalyticsKeyCount[];
  tiers: AnalyticsKeyCount[];
  new_by_month: { month: string; count: number }[];
}

export interface StaffAnalytics {
  total: number;
  active: number;
  age_avg: number;
  age_buckets: AnalyticsBucket[];
  by_type: AnalyticsKeyCount[];
  by_position: AnalyticsBucket[];
}

export async function fetchStudentAnalytics(): Promise<StudentAnalytics> {
  return apiRequest<StudentAnalytics>("/api/analytics/students");
}

export async function fetchFinanceAnalytics(params?: {
  from?: string; // YYYY-MM
  to?: string; // YYYY-MM
}): Promise<FinanceAnalytics> {
  return apiRequest<FinanceAnalytics>(
    `/api/analytics/finance${buildQueryString(params ?? {})}`
  );
}

export async function fetchStaffAnalytics(): Promise<StaffAnalytics> {
  return apiRequest<StaffAnalytics>("/api/analytics/staff");
}

// ---------------------------------------------------------------------------
// Analytics dashboard (แดชบอร์ดวิเคราะห์)
// ---------------------------------------------------------------------------

export interface HeatDay {
  date: string; // YYYY-MM-DD
  enrollments: number;
  revenue: number;
  checkins: number;
  top_course?: string | null;
}

export interface HeatMonth {
  month: string; // YYYY-MM
  enrollments: number;
  revenue: number;
  checkins: number;
  top_course?: string | null;
}

export interface HeatYear {
  year: number;
  enrollments: number;
  revenue: number;
  checkins: number;
}

export interface EnrollmentHeatmap {
  year: number;
  instrument: string;
  days: HeatDay[];
  months: HeatMonth[];
  years: HeatYear[];
}

export interface ScheduleCell {
  day: number; // 1=Mon..7=Sun
  hour: number;
  classes: number;
  rooms_used: number;
  occupancy_rate: number;
  top_instrument?: string | null;
}

export interface ScheduleHeatmap {
  total_rooms: number;
  cells: ScheduleCell[];
}

export interface AgeGroupRow {
  label: string;
  sub: string;
  count: number;
  percent: number;
  top_instrument?: string | null;
}

export interface AgeDistribution {
  total: number;
  avg: number;
  rows: AgeGroupRow[];
}

export interface FinancialSummaryMonth {
  month: string; // YYYY-MM or "totals"
  gross_revenue: number;
  teacher_payout: number;
  staff_cost: number;
  net_profit: number;
  new_student_count: number;
  renewal_count: number;
  renewal_rate: number;
}

export interface FinancialSummary {
  year: number;
  months: FinancialSummaryMonth[];
  totals: FinancialSummaryMonth;
}

export async function fetchEnrollmentHeatmap(params: {
  year: number;
  instrument?: string;
}): Promise<EnrollmentHeatmap> {
  return apiRequest<EnrollmentHeatmap>(
    `/api/analytics/enrollment-heatmap${buildQueryString(params)}`
  );
}

export async function fetchScheduleHeatmap(params?: {
  year?: number;
}): Promise<ScheduleHeatmap> {
  return apiRequest<ScheduleHeatmap>(
    `/api/analytics/schedule-heatmap${buildQueryString(params ?? {})}`
  );
}

export async function fetchAgeDistribution(): Promise<AgeDistribution> {
  return apiRequest<AgeDistribution>("/api/analytics/age-distribution");
}

export async function fetchFinancialSummary(params: {
  year: number;
}): Promise<FinancialSummary> {
  return apiRequest<FinancialSummary>(
    `/api/analytics/financial-summary${buildQueryString(params)}`
  );
}

// ---------------------------------------------------------------------------
// Packages (update / void / list per student)
// ---------------------------------------------------------------------------

export async function fetchPackages(params?: {
  student_id?: string;
}): Promise<StudentPackage[]> {
  return apiRequest<StudentPackage[]>(
    `/api/packages${buildQueryString({ ...(params ?? {}) })}`
  );
}

export interface UpdatePackagePayload {
  total_sessions?: number;
  remaining_sessions?: number;
  expires_at?: string; // YYYY-MM-DD
  status?: PackageStatus;
}

export async function updatePackage(
  id: string,
  data: UpdatePackagePayload
): Promise<StudentPackage> {
  return apiRequest<StudentPackage>(`/api/packages/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function deletePackage(id: string): Promise<void> {
  await apiRequest<unknown>(`/api/packages/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// ---------------------------------------------------------------------------
// Holidays
// ---------------------------------------------------------------------------

export async function fetchHolidays(params?: {
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
}): Promise<Holiday[]> {
  return apiRequest<Holiday[]>(
    `/api/holidays${buildQueryString({ ...(params ?? {}) })}`
  );
}

export interface HolidayPayload {
  holiday_date: string; // YYYY-MM-DD
  name: string;
  note?: string;
}

export async function createHoliday(data: HolidayPayload): Promise<Holiday> {
  return apiRequest<Holiday>("/api/holidays", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateHoliday(
  id: string,
  data: HolidayPayload
): Promise<Holiday> {
  return apiRequest<Holiday>(`/api/holidays/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function deleteHoliday(id: string): Promise<void> {
  await apiRequest<unknown>(`/api/holidays/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export async function fetchReportsSummary(
  from: string,
  to: string
): Promise<ReportsSummary> {
  return apiRequest<ReportsSummary>(
    `/api/reports/summary${buildQueryString({ from, to })}`
  );
}

export async function fetchReportsRevenue(
  from: string,
  to: string
): Promise<{ items: ReportsRevenuePoint[] }> {
  return apiRequest<{ items: ReportsRevenuePoint[] }>(
    `/api/reports/revenue${buildQueryString({ from, to })}`
  );
}

export async function fetchReportsAttendance(
  from: string,
  to: string
): Promise<{ items: ReportsAttendanceByTeacher[] }> {
  return apiRequest<{ items: ReportsAttendanceByTeacher[] }>(
    `/api/reports/attendance${buildQueryString({ from, to })}`
  );
}

// ---------------------------------------------------------------------------
// Audit logs (admin)
// ---------------------------------------------------------------------------

export interface AuditLogQuery {
  entity?: string;
  actor?: string;
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
  page?: number;
  limit?: number;
}

export async function fetchAuditLogs(
  params?: AuditLogQuery
): Promise<PaginatedList<AuditLogEntry>> {
  return apiRequest<PaginatedList<AuditLogEntry>>(
    `/api/audit-logs${buildQueryString({ ...(params ?? {}) })}`
  );
}

// ---------------------------------------------------------------------------
// Lesson log edit + attendance amendment
// ---------------------------------------------------------------------------

export interface LessonLogPayload {
  schedule_id: string;
  teacher_id: string;
  student_id: string;
  topic: string;
  summary?: string;
  homework?: string;
  practice_minutes?: number;
  image_path?: string;
  image_size_bytes?: number;
}

/**
 * PUT /api/lesson-logs/{id}. The backend treats schedule/teacher/student
 * bindings as immutable after creation, so only content fields are sent.
 */
export type UpdateLessonLogPayload = Omit<
  LessonLogPayload,
  "schedule_id" | "teacher_id" | "student_id"
>;

export async function updateLessonLog(
  id: string,
  data: UpdateLessonLogPayload
): Promise<LessonLog> {
  return apiRequest<LessonLog>(`/api/lesson-logs/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function updateAttendanceStatus(
  id: string,
  data: { status: AttendanceStatus; remarks?: string }
): Promise<AttendanceLog> {
  return apiRequest<AttendanceLog>(`/api/attendance/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

// ---------------------------------------------------------------------------
// Password management
// ---------------------------------------------------------------------------

export interface ForgotPasswordResult {
  reset_token?: string;
}

export async function requestPasswordReset(
  email: string
): Promise<ForgotPasswordResult> {
  const data = await apiRequest<ForgotPasswordResult | null>(
    "/api/auth/forgot-password",
    {
      method: "POST",
      body: JSON.stringify({ email }),
    }
  );
  return data ?? {};
}

export async function completePasswordReset(
  token: string,
  newPassword: string
): Promise<void> {
  await apiRequest<unknown>("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, new_password: newPassword }),
  });
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  await apiRequest<unknown>("/api/auth/change-password", {
    method: "POST",
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });
}

export async function resetUserPassword(
  userId: string,
  newPassword: string
): Promise<void> {
  await apiRequest<unknown>(
    `/api/users/${encodeURIComponent(userId)}/password`,
    {
      method: "PUT",
      body: JSON.stringify({ new_password: newPassword }),
    }
  );
}
