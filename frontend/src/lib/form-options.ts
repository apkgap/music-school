export const EMPLOYMENT_TYPE_OPTIONS = [
  "พนักงานประจำ (Full-time)",
  "พาร์ทไทม์ (Part-time)",
  "รายชั่วโมง / ฟรีแลนซ์ (Hourly / Freelance)",
  "แบ่งเปอร์เซ็นต์ค่าเรียน (Revenue Share)",
  "สัญญาจ้างตามรอบ/เทอม (Fixed-Term Contract)",
  "ครูพิเศษ / วิทยากรรับเชิญ (Visiting / Guest Instructor)",
  "ทดลองงาน (Probation)",
] as const;

export const TEACHING_LANGUAGE_OPTIONS = [
  "ไทย",
  "อังกฤษ",
  "จีนกลาง",
  "ญี่ปุ่น",
  "เกาหลี",
] as const;

export const TEACHING_LEVEL_OPTIONS = [
  "เด็กเล็กปูพื้นฐาน (3–6 ปี)",
  "เริ่มต้น (Beginner)",
  "ระดับกลาง (Intermediate)",
  "ระดับสูง (Advanced)",
  "เตรียมสอบเกรดสากล (ABRSM / Trinity / Rockschool)",
  "ติวสอบเข้ามหาวิทยาลัยดนตรี / แข่งขัน (Audition)",
  "ผู้ใหญ่ / งานอดิเรก (Adult & Hobby)",
] as const;

export const AGE_GROUP_OPTIONS = [
  "เด็กเล็ก (3–6 ปี)",
  "เด็กประถม (7–12 ปี)",
  "วัยรุ่น / มัธยม (13–18 ปี)",
  "นักศึกษา / วัยทำงาน (19+ ปี)",
  "ผู้สูงอายุ (Senior 55+ ปี)",
] as const;

export const CLASS_FORMAT_OPTIONS = [
  "เรียนเดี่ยวตัวต่อตัว (Private 1:1)",
  "เรียนคู่ (Duo 1:2)",
  "คลาสกลุ่มย่อย (Small Group 3–8 คน)",
  "คลาสกลุ่มใหญ่ / เวิร์กชอป (Group / Workshop)",
  "สอนออนไลน์ (Online Live)",
] as const;

export const RELATION_OPTIONS = [
  "บิดา (พ่อ)",
  "มารดา (แม่)",
  "คู่สมรส",
  "พี่ / น้อง",
  "ปู่ / ย่า / ตา / ยาย",
  "ลุง / ป้า / น้า / อา",
  "ผู้ปกครองตามกฎหมาย",
  "บุตร",
  "เพื่อน / คนใกล้ชิด",
  "อื่นๆ",
] as const;

export const SPECIALTY_CATEGORY_OPTIONS = [
  "คีย์บอร์ด",
  "เครื่องสาย",
  "กลองและเพอร์คัชชัน",
  "ขับร้อง",
  "เครื่องเป่า",
  "ทฤษฎี โปรดักชัน และรวมวง",
  "ดนตรีไทย",
  "ทั่วไป",
] as const;

export function parseMultiValue(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function serializeMultiValue(items: string[]): string {
  return Array.from(new Set(items.map((s) => s.trim()).filter(Boolean))).join(
    ", "
  );
}
