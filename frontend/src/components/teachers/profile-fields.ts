import type { TeacherProfile } from "@/types/models";

type FieldType = "text" | "date" | "tel" | "email" | "url" | "textarea";
type ProfileField = readonly [keyof Omit<TeacherProfile, "not_accepting_students" | "certificate_images">, string, FieldType?];

export const teacherProfileSections: { title: string; fields: readonly ProfileField[] }[] = [
  {
    title: "ข้อมูลส่วนตัว",
    fields: [
      ["nickname","ชื่อที่ใช้สอน"],
      ["staff_code","รหัสครู"],
      ["start_date","วันที่เริ่มสอน","date"],
      ["branch","สาขาประจำ"],
    ],
  },
  {
    title: "ช่องทางติดต่อ",
    fields: [
      ["alternate_phone","เบอร์โทรสำรอง","tel"],
      ["work_email","อีเมลสำหรับติดต่อเรื่องเรียน","email"],
      ["line_id","LINE ID"],
      ["line_url","ลิงก์ LINE","url"],
      ["facebook_url","Facebook","url"],
      ["instagram_url","Instagram","url"],
      ["tiktok_url","TikTok","url"],
      ["youtube_url","YouTube","url"],
      ["website_url","เว็บไซต์หรือพอร์ตโฟลิโอ","url"],
    ],
  },
  {
    title: "ที่อยู่สำหรับติดต่อ",
    fields: [
      ["address","บ้านเลขที่ / อาคาร / ซอย / ถนน","textarea"],
      ["subdistrict","แขวง / ตำบล"],
      ["district","เขต / อำเภอ"],
      ["province","จังหวัด"],
      ["postal_code","รหัสไปรษณีย์"],
      ["country","ประเทศ"],
    ],
  },
  {
    title: "ผู้ติดต่อฉุกเฉิน",
    fields: [
      ["emergency_name","ชื่อผู้ติดต่อ"],
      ["emergency_relation","ความสัมพันธ์"],
      ["emergency_phone","เบอร์ติดต่อฉุกเฉิน","tel"],
    ],
  },
  {
    title: "การสอนและคุณวุฒิ",
    fields: [
      ["instruments","เครื่องดนตรี / วิชาที่สอน"],
      ["levels","ระดับที่สอนได้"],
      ["age_groups","ช่วงวัยที่รับสอน"],
      ["class_formats","รูปแบบการสอน"],
      ["languages","ภาษาที่ใช้สอน"],
      ["education","การศึกษา","textarea"],
      ["certifications","ใบรับรอง / ผลงาน","textarea"],
      ["experience","ประสบการณ์สอน","textarea"],
      ["bio","ประวัติแนะนำตัว","textarea"],
    ],
  },
  {
    title: "เวลารับสอนและข้อมูลภายใน",
    fields: [
      ["availability","วันและเวลาที่รับสอน","textarea"],
      ["employment_type","ประเภทการจ้าง"],
      ["coordinator","ผู้ประสานงาน"],
      ["notes","หมายเหตุภายใน","textarea"],
    ],
  },
];
