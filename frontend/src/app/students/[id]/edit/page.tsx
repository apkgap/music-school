"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import PageSkeleton from "@/components/PageSkeleton";
import TierBadge from "@/components/students/TierBadge";
import ThaiAddressFields from "@/components/ui/ThaiAddressFields";
import { useSchoolData } from "@/hooks/useSchoolData";
import { fetchStudentDetail, updateStudent } from "@/lib/api";
import { RELATION_OPTIONS } from "@/lib/form-options";
import type { StudentGender, StudentTier } from "@/types/models";

const INPUT_CLASS =
  "mt-1.5 w-full rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] transition focus:border-[#1b84ff] focus:outline-none";

const TIER_OPTIONS: { value: StudentTier; label: string }[] = [
  { value: "D", label: "Tier D — ทั่วไป / เริ่มต้น" },
  { value: "C", label: "Tier C — มาตรฐาน" },
  { value: "B", label: "Tier B — ปกติ (ค่าเริ่มต้น)" },
  { value: "A", label: "Tier A — ตั้งใจเรียน / พัฒนาไว" },
  { value: "S", label: "Tier S — พิเศษ / แข่งขัน" },
  { value: "SS", label: "Tier SS — ดีเด่นมาก" },
  { value: "SSS", label: "Tier SSS — ระดับท็อป / VIP พิเศษ" },
];

function computeAge(birthDate: string): number | null {
  if (!birthDate) return null;
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

export default function EditStudentPage() {
  const params = useParams<{ id: string }>();
  const studentId = params?.id ?? "";
  const router = useRouter();
  const { reload } = useSchoolData();

  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [fullName, setFullName] = useState("");
  const [nickname, setNickname] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [gender, setGender] = useState<StudentGender>("unspecified");
  const [schoolName, setSchoolName] = useState("");
  const [gradeLevel, setGradeLevel] = useState("");
  const [tier, setTier] = useState<StudentTier>("B");

  const [phone, setPhone] = useState("");
  const [lineId, setLineId] = useState("");
  const [address, setAddress] = useState("");
  const [subdistrict, setSubdistrict] = useState("");
  const [district, setDistrict] = useState("");
  const [province, setProvince] = useState("");
  const [postalCode, setPostalCode] = useState("");

  const [parentName, setParentName] = useState("");
  const [parentPhone, setParentPhone] = useState("");
  const [parentRelation, setParentRelation] = useState("");
  const [musicalBackground, setMusicalBackground] = useState("");
  const [medicalNotes, setMedicalNotes] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    setLoading(true);
    fetchStudentDetail(studentId)
      .then(({ user, profile }) => {
        if (!active) return;
        setUsername(user.username ?? "");
        setEmail(user.email);
        setFullName(user.full_name);
        setPhone(user.phone ?? "");
        setIsActive(user.is_active);
        if (profile) {
          setNickname(profile.nickname ?? "");
          setBirthDate(profile.birth_date ?? "");
          setGender(profile.gender ?? "unspecified");
          setSchoolName(profile.school_name ?? "");
          setGradeLevel(profile.grade_level ?? "");
          setTier((profile.tier as StudentTier) || "B");
          setLineId(profile.line_id ?? "");
          setAddress(profile.address ?? "");
          setSubdistrict(profile.subdistrict ?? "");
          setDistrict(profile.district ?? "");
          setProvince(profile.province ?? "");
          setPostalCode(profile.postal_code ?? "");
          setParentName(profile.parent_name ?? "");
          setParentPhone(profile.parent_phone ?? "");
          setParentRelation(profile.parent_relation ?? "");
          setMusicalBackground(profile.musical_background ?? "");
          setMedicalNotes(profile.medical_notes ?? "");
          setNotes(profile.notes ?? "");
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "ไม่สามารถโหลดข้อมูลนักเรียนได้"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentId]);

  const age = useMemo(() => computeAge(birthDate), [birthDate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (!email.trim() || !fullName.trim()) {
      setError("กรุณากรอกอีเมลและชื่อ-นามสกุล");
      return;
    }
    if (password && password.length < 6) {
      setError("รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }

    setSubmitting(true);
    try {
      await updateStudent(studentId, {
        username: username.trim() || undefined,
        email: email.trim(),
        password: password.trim() || undefined,
        full_name: fullName.trim(),
        phone: phone.trim() || undefined,
        is_active: isActive,
        nickname: nickname.trim() || undefined,
        birth_date: birthDate || undefined,
        gender,
        school_name: schoolName.trim() || undefined,
        grade_level: gradeLevel.trim() || undefined,
        line_id: lineId.trim() || undefined,
        address: address.trim() || undefined,
        subdistrict: subdistrict.trim() || undefined,
        district: district.trim() || undefined,
        province: province.trim() || undefined,
        postal_code: postalCode.trim() || undefined,
        parent_name: parentName.trim() || undefined,
        parent_phone: parentPhone.trim() || undefined,
        parent_relation: parentRelation.trim() || undefined,
        musical_background: musicalBackground.trim() || undefined,
        medical_notes: medicalNotes.trim() || undefined,
        notes: notes.trim() || undefined,
        tier,
      });
      await reload();
      router.push(`/students/${studentId}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถบันทึกข้อมูลนักเรียนได้"
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <PageSkeleton variant="detail" />;
  }

  return (
    <div
      id="music-school-student-edit"
      className="music-school-student-edit mx-auto max-w-5xl space-y-5"
    >
      <div id="music-school-student-edit-box" className="music-school-student-edit__box flex flex-wrap items-center justify-between gap-3">
        <Link
          id="music-school-student-edit-back"
          href={`/students/${studentId}`}
          className="music-school-student-edit__link inline-flex items-center gap-1.5 rounded-lg border border-[#1e2028] bg-[#111217] px-3 py-1.5 text-xs lg:text-sm font-normal text-[#9a9cae] transition hover:text-[#f5f5f5]"
        >
          <i id="music-school-student-edit-icon" className="music-school-student-edit__icon ri-arrow-left-line text-xs lg:text-sm" aria-hidden="true" />
          กลับหน้าข้อมูลนักเรียน
        </Link>
      </div>

      <div id="music-school-student-edit-box-2" className="music-school-student-edit__box-2">
        <h2 id="music-school-student-edit-heading" className="music-school-student-edit__heading text-2xl font-normal text-[#f5f5f5]">
          แก้ไขข้อมูลนักเรียน
        </h2>
        <p id="music-school-student-edit-desc" className="music-school-student-edit__desc mt-1 text-xs lg:text-sm text-[#9a9cae]">
          อัปเดตบัญชีเข้าใช้งาน ข้อมูลส่วนตัว ที่อยู่ ผู้ปกครอง และระดับ Tier
        </p>
      </div>

      <form onSubmit={handleSubmit} id="music-school-student-edit-form" className="music-school-student-edit__form space-y-5">
        <section id="music-school-student-edit-section" className="music-school-student-edit__section rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6">
          <h3 id="music-school-student-edit-subheading" className="music-school-student-edit__subheading text-base font-normal text-[#f5f5f5]">
            1. บัญชีเข้าใช้งาน (Account)
          </h3>
          <div id="music-school-student-edit-box-3" className="music-school-student-edit__box-3 mt-4 grid gap-4 sm:grid-cols-3">
            <div id="music-school-student-edit-box-4" className="music-school-student-edit__box-4">
              <label
                htmlFor="music-school-student-edit-username"
                id="music-school-student-edit-label" className="music-school-student-edit__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                User ID (username)
              </label>
              <input
                id="music-school-student-edit-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="เช่น stu001"
                className={`music-school-student-edit__input ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-edit-box-5" className="music-school-student-edit__box-5">
              <label
                htmlFor="music-school-student-edit-email"
                id="music-school-student-edit-label-2" className="music-school-student-edit__label-2 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                อีเมล *
              </label>
              <input
                id="music-school-student-edit-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`music-school-student-edit__input-2 ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-edit-box-6" className="music-school-student-edit__box-6">
              <label
                htmlFor="music-school-student-edit-password"
                id="music-school-student-edit-label-3" className="music-school-student-edit__label-3 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                เปลี่ยนรหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)
              </label>
              <input
                id="music-school-student-edit-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`music-school-student-edit__input-3 ${INPUT_CLASS}`}
              />
            </div>
          </div>

          <label id="music-school-student-edit-label-4" className="music-school-student-edit__label-4 mt-4 inline-flex items-center gap-2 text-xs lg:text-sm text-[#f5f5f5]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              id="music-school-student-edit-input-4" className="music-school-student-edit__input-4 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
            />
            เปิดใช้งานบัญชีนักเรียน
          </label>
        </section>

        <section id="music-school-student-edit-section-2" className="music-school-student-edit__section-2 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6">
          <div id="music-school-student-edit-box-7" className="music-school-student-edit__box-7 flex flex-wrap items-center justify-between gap-2">
            <h3 id="music-school-student-edit-subheading-2" className="music-school-student-edit__subheading-2 text-base font-normal text-[#f5f5f5]">
              2. ข้อมูลส่วนตัวนักเรียน & ระดับ Tier
            </h3>
            <TierBadge tier={tier} />
          </div>
          <div id="music-school-student-edit-box-8" className="music-school-student-edit__box-8 mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div id="music-school-student-edit-box-9" className="music-school-student-edit__box-9 sm:col-span-2">
              <label id="music-school-student-edit-label-5" className="music-school-student-edit__label-5 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                ชื่อ-นามสกุล *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                id="music-school-student-edit-input-5" className={`music-school-student-edit__input-5 ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-edit-box-10" className="music-school-student-edit__box-10">
              <label id="music-school-student-edit-label-6" className="music-school-student-edit__label-6 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                ชื่อเล่น
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                id="music-school-student-edit-input-6" className={`music-school-student-edit__input-6 ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-edit-box-11" className="music-school-student-edit__box-11">
              <div id="music-school-student-edit-box-12" className="music-school-student-edit__box-12 flex items-center justify-between">
                <label id="music-school-student-edit-label-7" className="music-school-student-edit__label-7 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                  วันเกิด
                </label>
                {age !== null && (
                  <span id="music-school-student-edit-text" className="music-school-student-edit__text text-[11px] text-[#1b84ff]">
                    อายุ {age} ปี
                  </span>
                )}
              </div>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                id="music-school-student-edit-input-7" className={`music-school-student-edit__input-7 ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-edit-box-13" className="music-school-student-edit__box-13">
              <label id="music-school-student-edit-label-8" className="music-school-student-edit__label-8 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                เพศ
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as StudentGender)}
                id="music-school-student-edit-select" className={`music-school-student-edit__select ${INPUT_CLASS}`}
              >
                <option id="music-school-student-edit-option" className="music-school-student-edit__option" value="unspecified">ไม่ระบุ</option>
                <option id="music-school-student-edit-option-2" className="music-school-student-edit__option-2" value="female">หญิง</option>
                <option id="music-school-student-edit-option-3" className="music-school-student-edit__option-3" value="male">ชาย</option>
                <option id="music-school-student-edit-option-4" className="music-school-student-edit__option-4" value="other">อื่นๆ</option>
              </select>
            </div>
            <div id="music-school-student-edit-box-14" className="music-school-student-edit__box-14">
              <label id="music-school-student-edit-label-9" className="music-school-student-edit__label-9 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                ระดับ Tier (เห็นเฉพาะครูและ Admin)
              </label>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as StudentTier)}
                id="music-school-student-edit-select-2" className={`music-school-student-edit__select-2 ${INPUT_CLASS}`}
              >
                {TIER_OPTIONS.map((opt, _idx) => (
                  <option id={`music-school-student-edit-option-5-${_idx}`} className="music-school-student-edit__option-5" key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div id="music-school-student-edit-box-15" className="music-school-student-edit__box-15 sm:col-span-2">
              <label id="music-school-student-edit-label-10" className="music-school-student-edit__label-10 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                โรงเรียน / สถานศึกษา
              </label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                id="music-school-student-edit-input-8" className={`music-school-student-edit__input-8 ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-edit-box-16" className="music-school-student-edit__box-16">
              <label id="music-school-student-edit-label-11" className="music-school-student-edit__label-11 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                ระดับชั้น
              </label>
              <input
                type="text"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                id="music-school-student-edit-input-9" className={`music-school-student-edit__input-9 ${INPUT_CLASS}`}
              />
            </div>
          </div>
        </section>

        <section id="music-school-student-edit-section-3" className="music-school-student-edit__section-3 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6">
          <h3 id="music-school-student-edit-subheading-3" className="music-school-student-edit__subheading-3 text-base font-normal text-[#f5f5f5]">
            3. ช่องทางติดต่อ & ที่อยู่
          </h3>
          <div id="music-school-student-edit-box-17" className="music-school-student-edit__box-17 mt-4 grid gap-4 sm:grid-cols-2">
            <div id="music-school-student-edit-box-18" className="music-school-student-edit__box-18">
              <label id="music-school-student-edit-label-12" className="music-school-student-edit__label-12 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                เบอร์โทรศัพท์
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                id="music-school-student-edit-input-10" className={`music-school-student-edit__input-10 ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-edit-box-19" className="music-school-student-edit__box-19">
              <label id="music-school-student-edit-label-13" className="music-school-student-edit__label-13 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                Line ID
              </label>
              <input
                type="text"
                value={lineId}
                onChange={(e) => setLineId(e.target.value)}
                id="music-school-student-edit-input-11" className={`music-school-student-edit__input-11 ${INPUT_CLASS}`}
              />
            </div>
          </div>

          <div id="music-school-student-edit-box-20" className="music-school-student-edit__box-20 mt-4">
            <ThaiAddressFields
              idPrefix="music-school-student-edit"
              value={{ address, subdistrict, district, province, postalCode }}
              onChange={(patch) => {
                if (patch.address !== undefined) setAddress(patch.address);
                if (patch.subdistrict !== undefined)
                  setSubdistrict(patch.subdistrict);
                if (patch.district !== undefined) setDistrict(patch.district);
                if (patch.province !== undefined) setProvince(patch.province);
                if (patch.postalCode !== undefined)
                  setPostalCode(patch.postalCode);
              }}
              disabled={submitting}
            />
          </div>
        </section>

        <section id="music-school-student-edit-section-4" className="music-school-student-edit__section-4 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6">
          <h3 id="music-school-student-edit-subheading-4" className="music-school-student-edit__subheading-4 text-base font-normal text-[#f5f5f5]">
            4. ข้อมูลผู้ปกครอง & หมายเหตุเพิ่มเติม
          </h3>
          <div id="music-school-student-edit-box-21" className="music-school-student-edit__box-21 mt-4 grid gap-4 sm:grid-cols-3">
            <div id="music-school-student-edit-box-22" className="music-school-student-edit__box-22">
              <label id="music-school-student-edit-label-14" className="music-school-student-edit__label-14 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                ชื่อผู้ปกครอง
              </label>
              <input
                type="text"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                id="music-school-student-edit-input-12" className={`music-school-student-edit__input-12 ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-edit-box-23" className="music-school-student-edit__box-23">
              <label id="music-school-student-edit-label-15" className="music-school-student-edit__label-15 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                เบอร์โทรผู้ปกครอง
              </label>
              <input
                type="tel"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                id="music-school-student-edit-input-13" className={`music-school-student-edit__input-13 ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-edit-box-24" className="music-school-student-edit__box-24">
              <label id="music-school-student-edit-label-16" className="music-school-student-edit__label-16 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                ความสัมพันธ์
              </label>
              <select
                value={parentRelation}
                onChange={(e) => setParentRelation(e.target.value)}
                id="music-school-student-edit-select-3" className={`music-school-student-edit__select-3 ${INPUT_CLASS}`}
              >
                <option id="music-school-student-edit-option-6" className="music-school-student-edit__option-6" value="">เลือกความสัมพันธ์</option>
                {parentRelation &&
                  !(RELATION_OPTIONS as readonly string[]).includes(
                    parentRelation
                  ) && <option id="music-school-student-edit-option-7" className="music-school-student-edit__option-7" value={parentRelation}>{parentRelation}</option>}
                {RELATION_OPTIONS.map((rel, _idx) => (
                  <option id={`music-school-student-edit-option-8-${_idx}`} className="music-school-student-edit__option-8" key={rel} value={rel}>
                    {rel}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div id="music-school-student-edit-box-25" className="music-school-student-edit__box-25 mt-4 grid gap-4 sm:grid-cols-2">
            <div id="music-school-student-edit-box-26" className="music-school-student-edit__box-26">
              <label id="music-school-student-edit-label-17" className="music-school-student-edit__label-17 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                พื้นฐานดนตรีเดิม
              </label>
              <textarea
                rows={2}
                value={musicalBackground}
                onChange={(e) => setMusicalBackground(e.target.value)}
                id="music-school-student-edit-textarea" className={`music-school-student-edit__textarea ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-edit-box-27" className="music-school-student-edit__box-27">
              <label id="music-school-student-edit-label-18" className="music-school-student-edit__label-18 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                ข้อมูลสุขภาพ / ข้อควรระวัง
              </label>
              <textarea
                rows={2}
                value={medicalNotes}
                onChange={(e) => setMedicalNotes(e.target.value)}
                id="music-school-student-edit-textarea-2" className={`music-school-student-edit__textarea-2 ${INPUT_CLASS}`}
              />
            </div>
          </div>
          <div id="music-school-student-edit-box-28" className="music-school-student-edit__box-28 mt-4">
            <label id="music-school-student-edit-label-19" className="music-school-student-edit__label-19 block text-xs lg:text-sm font-normal text-[#9a9cae]">
              หมายเหตุเพิ่มเติม
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              id="music-school-student-edit-textarea-3" className={`music-school-student-edit__textarea-3 ${INPUT_CLASS}`}
            />
          </div>
        </section>

        {error && (
          <p id="music-school-student-edit-desc-2" className="music-school-student-edit__desc-2 rounded-lg bg-[#f8285a]/15 px-4 py-3 text-xs lg:text-sm text-[#f8285a]">
            {error}
          </p>
        )}

        <div id="music-school-student-edit-box-29" className="music-school-student-edit__box-29 flex items-center justify-end gap-2.5 pb-6">
          <Link
            id="music-school-student-edit-cancel"
            href={`/students/${studentId}`}
            className="music-school-student-edit__link-2 rounded-lg bg-[#f8285a] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#e11d48]"
          >
            ยกเลิก
          </Link>
          <button
            id="music-school-student-edit-submit"
            type="submit"
            disabled={submitting}
            className="music-school-student-edit__btn inline-flex items-center gap-1.5 rounded-lg bg-[#1b84ff] px-5 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#156fd6] disabled:opacity-50"
          >
            <i id="music-school-student-edit-icon-2" className="music-school-student-edit__icon-2 ri-check-line" />
            {submitting ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
          </button>
        </div>
      </form>
    </div>
  );
}
