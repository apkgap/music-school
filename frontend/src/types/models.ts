export type UserRole = "admin" | "teacher" | "student" | "staff";

export interface PackageLesson {
  id: string;
  course_id: string;
  class_type: Schedule["class_type"];
  teacher_id: string;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  room?: string;
  status: Schedule["status"];
  editable: boolean;
}

export interface PackagePlan {
  package: StudentPackage;
  lessons: PackageLesson[];
  can_reset_course: boolean;
}

type PackageLessonTime = { scheduled_date: string; start_time: string; end_time: string };

export type UpdatePackagePlan =
  | ({ action: "move"; schedule_id: string; confirm_group_move?: boolean } & PackageLessonTime)
  | ({ action: "book"; teacher_id: string; room?: string } & PackageLessonTime)
  | { action: "clear_from"; schedule_id: string; expected_schedule_ids: string[] }
  | { action: "reset_course"; course_id: string; expected_schedule_ids: string[] };

export interface TeacherProfile {
  nickname?: string;
  staff_code?: string;
  start_date?: string;
  branch?: string;
  alternate_phone?: string;
  work_email?: string;
  line_id?: string;
  line_url?: string;
  facebook_url?: string;
  instagram_url?: string;
  tiktok_url?: string;
  youtube_url?: string;
  website_url?: string;
  address?: string;
  subdistrict?: string;
  district?: string;
  province?: string;
  postal_code?: string;
  country?: string;
  emergency_name?: string;
  emergency_relation?: string;
  emergency_phone?: string;
  instruments?: string;
  levels?: string;
  age_groups?: string;
  class_formats?: string;
  languages?: string;
  education?: string;
  certifications?: string;
  certificate_images?: string[];
  experience?: string;
  bio?: string;
  availability?: string;
  employment_type?: string;
  coordinator?: string;
  notes?: string;
  not_accepting_students?: boolean;
}

export interface TeacherWithProfile {
  user: User;
  profile?: TeacherProfile;
  can_edit: boolean;
}

export interface User {
  id: string;
  username?: string;
  email: string;
  full_name: string;
  phone?: string;
  avatar_url?: string;
  role: UserRole;
  specialty?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type CourseLevel = "beginner" | "intermediate" | "advanced" | "all";

export interface Course {
  id: string;
  title: string;
  description?: string;
  instrument: string;
  level: CourseLevel;
  duration_minutes: number;
  default_sessions: number;
  price: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type PackageStatus = "active" | "completed" | "expired" | "cancelled";

export interface StudentPackage {
  id: string;
  student_id: string;
  course_id: string;
  total_sessions: number;
  remaining_sessions: number;
  purchased_at: string;
  expires_at?: string;
  status: PackageStatus;
  created_at: string;
  updated_at: string;
}

export type ClassType = "private" | "group";
export type ScheduleStatus = "scheduled" | "completed" | "cancelled" | "no_show";
export type EnrollmentStatus = "enrolled" | "cancelled";

export interface Schedule {
  id: string;
  class_type: ClassType;
  max_students: number;
  title?: string;
  teacher_id: string;
  course_id: string;
  scheduled_date: string; // YYYY-MM-DD
  start_time: string; // HH:MM
  end_time: string; // HH:MM
  room?: string;
  status: ScheduleStatus;
  notes?: string;
  enrolled_count?: number;
  created_at: string;
  updated_at: string;
}

export interface ScheduleEnrollment {
  id: string;
  schedule_id: string;
  student_id: string;
  student_package_id: string;
  status: EnrollmentStatus;
  created_at: string;
  updated_at: string;
}

export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export interface AttendanceLog {
  id: string;
  schedule_id: string;
  enrollment_id?: string;
  student_id: string;
  teacher_id: string;
  status: AttendanceStatus;
  session_deducted: boolean;
  checked_in_at: string;
  remarks?: string;
  created_at: string;
  updated_at: string;
}

export interface LessonLog {
  id: string;
  schedule_id: string;
  teacher_id: string;
  student_id: string;
  topic: string;
  summary?: string;
  homework?: string;
  practice_minutes?: number;
  image_path?: string;
  image_size_bytes?: number;
  created_at: string;
  updated_at: string;
}

export interface Room {
  id: string;
  name: string;
  instrument?: string;
  capacity: number;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type StudentTier = "D" | "C" | "B" | "A" | "S" | "SS" | "SSS";
export type StudentGender = "male" | "female" | "other" | "unspecified";

export interface StudentProfile {
  user_id: string;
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
  tier?: StudentTier;
  created_at: string;
  updated_at: string;
}

export interface StudentWithProfile {
  user: User;
  profile?: StudentProfile | null;
}

export interface Branch {
  id: string;
  name: string;
  code?: string;
  phone?: string;
  address?: string;
  subdistrict?: string;
  district?: string;
  province?: string;
  postal_code?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SpecialtyItem {
  id: string;
  name: string;
  category: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type PaymentMethod = "cash" | "transfer" | "card" | "other";

export interface PaymentRecord {
  id: string;
  student_id: string;
  student_name: string;
  package_id?: string | null;
  amount: number;
  method: PaymentMethod;
  status: string;
  description?: string;
  paid_at: string; // RFC3339
  recorded_by: string;
  recorded_by_name?: string;
  voided_at?: string | null;
}

export interface PaginatedList<T> {
  items: T[];
  total: number;
}

export interface PaymentListResult {
  items: PaymentRecord[];
  total: number; // sum of non-voided amounts matching the filter (THB)
  count: number; // total rows matching the filter, voided included
}

export type PayoutStatus = "pending" | "paid" | "voided";

export interface TeacherPayout {
  id: string;
  teacher_id: string;
  teacher_name: string;
  period_from: string; // YYYY-MM-DD
  period_to: string; // YYYY-MM-DD
  sessions_count: number;
  rate_per_session: number;
  amount: number;
  tax_rate: number;
  tax_amount: number;
  net_amount: number;
  status: PayoutStatus;
  paid_at?: string | null;
  note?: string | null;
  recorded_by?: string | null;
  recorded_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PayoutListResult {
  items: TeacherPayout[];
  total: number; // sum of non-voided amounts (THB)
  count: number; // total rows matching the filter
}

export interface TeacherWithholdingRow {
  teacher_id: string;
  teacher_name: string;
  payout_count: number;
  gross: number;
  tax: number;
  net: number;
}

export interface Position {
  id: string;
  name: string;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type EmploymentType = "full_time" | "part_time" | "contract";

export interface EmployeeProfile {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone?: string;
  position_id?: string | null;
  position_name?: string | null;
  hire_date: string; // YYYY-MM-DD
  base_salary: number;
  employment_type: EmploymentType;
  pvd_rate: number; // 0 or 2-15 (%)
  insured: boolean;
  bank_name?: string | null;
  bank_account?: string | null;
  notes?: string | null;
  user_is_active: boolean;

  dep_spouse: number;
  dep_children: number;
  dep_parents: number;
  allow_housing: number;
  allow_insurance: number;
  allow_education: number;
  allow_other: number;

  national_id?: string | null;
  birth_date?: string | null;
  gender?: string | null;
  address?: string | null;
  subdistrict?: string | null;
  district?: string | null;
  province?: string | null;
  postal_code?: string | null;
  emergency_name?: string | null;
  emergency_phone?: string | null;
  emergency_relationship?: string | null;

  created_at: string;
  updated_at: string;
}

export type PayrollRunStatus = "draft" | "approved" | "paid" | "voided";

export interface PayrollRun {
  id: string;
  period_year: number;
  period_month: number; // 1-12 calendar month
  pay_date: string; // YYYY-MM-DD
  status: PayrollRunStatus;
  note?: string | null;
  created_by_name?: string | null;
  approved_at?: string | null;
  paid_at?: string | null;
  created_at: string;
  updated_at: string;
  employee_count: number;
  total_earnings: number;
  total_deductions: number;
  total_net: number;
  total_tax: number;
  ss_employee_total: number;
  ss_employer_total: number;
  pvd_employee_total: number;
  pvd_employer_total: number;
  employer_cost: number;
}

export interface Payslip {
  id: string;
  run_id: string;
  employee_id: string;
  employee_name: string;
  position_name?: string | null;
  base_salary: number;
  overtime: number;
  shift_allowance: number;
  commission: number;
  bonus: number;
  per_diem: number;
  other_earnings: number;
  total_earnings: number;
  ss_employee: number;
  pvd_employee: number;
  tax_amount: number;
  other_deductions: number;
  total_deductions: number;
  net_pay: number;
  ss_employer: number;
  pvd_employer: number;
  ytd_regular: number;
  ytd_special: number;
  ytd_tax: number;
  period_index: number;
  note?: string | null;
  created_at: string;
  updated_at: string;
}

export interface UpdatePayslipPayload {
  overtime?: number;
  shift_allowance?: number;
  commission?: number;
  bonus?: number;
  per_diem?: number;
  other_earnings?: number;
  other_deductions?: number;
  note?: string;
}

export interface SalaryChange {
  id: string;
  base_salary: number;
  effective_from: string; // YYYY-MM-DD
  reason?: string | null;
  changed_by_name?: string | null;
  created_at: string;
}

export interface MemberRegistrationPayload {
  full_name: string;
  email: string;
  username?: string;
  password: string;
  phone?: string;
  role: "staff" | "teacher" | "admin";
  national_id?: string;
  birth_date?: string;
  gender?: "male" | "female" | "other";
  address?: string;
  subdistrict?: string;
  district?: string;
  province?: string;
  postal_code?: string;
  emergency_name?: string;
  emergency_phone?: string;
  emergency_relationship?: string;
  position_id?: string;
  hire_date: string;
  employment_type: EmploymentType;
  base_salary: number;
  pvd_rate: number;
  insured: boolean;
  bank_name?: string;
  bank_account?: string;
  notes?: string;
  dep_spouse?: number;
  dep_children?: number;
  dep_parents?: number;
  allow_housing?: number;
  allow_insurance?: number;
  allow_education?: number;
  allow_other?: number;
}

export interface MemberRegistrationResult {
  user: User;
  employee: EmployeeProfile;
}

export interface SSReportRow {
  employee_id: string;
  employee_name: string;
  wage_actual: number;
  wage_base: number;
  ss_employee: number;
  ss_employer: number;
}

export interface WithholdingRow {
  employee_id: string;
  employee_name: string;
  income: number;
  tax: number;
}

export interface AnnualIncomeRow {
  employee_id: string;
  employee_name: string;
  taxable_income: number;
  exempt_income: number;
  tax_paid: number;
  ss_employee: number;
  pvd_employee: number;
  other_deductions: number;
  months_paid: number;
}

export interface Holiday {
  id: string;
  holiday_date: string; // YYYY-MM-DD
  name: string;
  note?: string;
}

export interface ReportsSummary {
  revenue_total: number;
  payments_count: number;
  attendance: {
    present: number;
    absent: number;
    late: number;
    excused: number;
  };
  schedules: {
    completed: number;
    cancelled: number;
    upcoming: number;
  };
  active_packages: number;
  expiring_packages: number;
  new_students: number;
}

export interface ReportsRevenuePoint {
  month: string; // YYYY-MM
  total: number;
}

export interface ReportsAttendanceByTeacher {
  teacher_id: string;
  teacher_name: string;
  present: number;
  absent: number;
  late: number;
  excused: number;
}

export interface AuditLogEntry {
  id: string;
  actor_id?: string;
  actor_name?: string;
  action: string;
  entity: string;
  entity_id?: string;
  // Backend serialises detail as raw JSON (usually an object); older rows may hold plain text.
  detail?: unknown;
  created_at: string; // RFC3339
}
