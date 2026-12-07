"use client";

import { useEffect, useState } from "react";
import { ApiRequestError, fetchTeacherProfile } from "@/lib/api";
import type { TeacherWithProfile } from "@/types/models";

export function useTeacherProfile(id: string) {
  const [result, setResult] = useState<{ id: string; record?: TeacherWithProfile; error?: string; status?: number }>();
  useEffect(() => {
    let active = true;
    fetchTeacherProfile(id).then((record) => {
      if (active) setResult({ id, record });
    }).catch((error: unknown) => {
      if (!active) return;
      const status = error instanceof ApiRequestError ? error.status : undefined;
      setResult({
        id,
        status,
        error: status === 401 ? "เข้าสู่ระบบเพื่อดูข้อมูลโปรไฟล์ครู"
          : status === 403 ? "บัญชีนี้ไม่มีสิทธิ์ดูโปรไฟล์ครูคนนี้"
          : status === 404 ? "ไม่พบครูผู้สอน"
          : "โหลดข้อมูลโปรไฟล์ครูไม่สำเร็จ",
      });
    });
    return () => { active = false; };
  }, [id]);
  return result?.id === id ? result : undefined;
}
