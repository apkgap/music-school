import type { ApiResponse, HealthData, UploadResult } from "@/types/api";
import type {
  AttendanceLog,
  AttendanceStatus,
  Branch,
  Course,
  CourseLevel,
  LessonLog,
  PackagePlan,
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

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"
).replace(/\/+$/, "");

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export class ApiRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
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
  const payload: ApiResponse<T> = await res.json();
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
  password: string
): Promise<{ user: User; token: string }> {
  return apiRequest<{ user: User; token: string }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ identifier, password }),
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

  const payload: ApiResponse<UploadResult> = await res.json();
  if (!res.ok || !payload.success) {
    throw new Error(payload.error || `Upload failed with status ${res.status}`);
  }
  return payload;
}
