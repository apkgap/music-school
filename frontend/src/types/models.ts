export type UserRole = "admin" | "teacher" | "student";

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
