"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import TierBadge from "@/components/students/TierBadge";
import ThaiAddressFields from "@/components/ui/ThaiAddressFields";
import { useSchoolData } from "@/hooks/useSchoolData";
import { createStudent } from "@/lib/api";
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

export default function NewStudentPage() {
  const router = useRouter();
  const { reload } = useSchoolData();

  // 1. Account Credentials
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isActive, setIsActive] = useState(true);

  // 2. Personal Info + Tier
  const [fullName, setFullName] = useState("");
  const [nickname, setNickname] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [gender, setGender] = useState<StudentGender>("unspecified");
  const [schoolName, setSchoolName] = useState("");
  const [gradeLevel, setGradeLevel] = useState("");
  const [tier, setTier] = useState<StudentTier>("B");

  // 3. Contact & Address
  const [phone, setPhone] = useState("");
  const [lineId, setLineId] = useState("");
  const [address, setAddress] = useState("");
  const [subdistrict, setSubdistrict] = useState("");
  const [district, setDistrict] = useState("");
  const [province, setProvince] = useState("");
  const [postalCode, setPostalCode] = useState("");

  // 4. Parent & Notes
  const [parentName, setParentName] = useState("");
  const [parentPhone, setParentPhone] = useState("");
  const [parentRelation, setParentRelation] = useState("");
  const [musicalBackground, setMusicalBackground] = useState("");
  const [medicalNotes, setMedicalNotes] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const age = useMemo(() => computeAge(birthDate), [birthDate]);

  const generatePassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    let pwd = "";
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(pwd);
    setConfirmPassword(pwd);
    setShowPassword(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!username.trim() || !email.trim() || !fullName.trim()) {
      setError("กรุณากรอก User ID, อีเมล และชื่อ-นามสกุล ให้ครบถ้วน");
      return;
    }
    if (password.length < 6) {
      setError("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    if (password !== confirmPassword) {
      setError("รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createStudent({
        username: username.trim(),
        email: email.trim(),
        password,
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
      router.push(`/students/${created.user.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถสร้างข้อมูลนักเรียนได้"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="music-school-student-new"
      className="music-school-student-new mx-auto max-w-5xl space-y-5"
    >
      <div id="music-school-student-new-box" className="music-school-student-new__box flex flex-wrap items-center justify-between gap-3">
        <Link
          id="music-school-student-new-back"
          href="/students"
          className="music-school-student-new__link inline-flex items-center gap-1.5 rounded-lg border border-[#1e2028] bg-[#111217] px-3 py-1.5 text-xs lg:text-sm font-normal text-[#9a9cae] transition hover:text-[#f5f5f5]"
        >
          <i id="music-school-student-new-icon" className="music-school-student-new__icon ri-arrow-left-line text-xs lg:text-sm" aria-hidden="true" />
          กลับหน้ารายชื่อนักเรียน
        </Link>
      </div>

      <div id="music-school-student-new-box-2" className="music-school-student-new__box-2">
        <h2
          id="music-school-student-new-title"
          className="music-school-student-new__heading text-2xl font-normal text-[#f5f5f5]"
        >
          เพิ่มนักเรียนใหม่
        </h2>
        <p id="music-school-student-new-desc" className="music-school-student-new__desc mt-1 text-xs lg:text-sm text-[#9a9cae]">
          สร้างบัญชีเข้าใช้งาน (User ID / รหัสผ่าน) พร้อมข้อมูลส่วนตัวและระดับ Tier
        </p>
      </div>

      <form
        id="music-school-student-new-form"
        onSubmit={handleSubmit}
        className="music-school-student-new__form space-y-5"
      >
        {/* Section 1: Account Credentials */}
        <section
          id="music-school-student-new-account"
          className="music-school-student-new__section rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6"
        >
          <h3 id="music-school-student-new-subheading" className="music-school-student-new__subheading text-base font-normal text-[#f5f5f5]">
            1. บัญชีเข้าใช้งาน (Account)
          </h3>
          <div id="music-school-student-new-box-3" className="music-school-student-new__box-3 mt-4 grid gap-4 sm:grid-cols-2">
            <div id="music-school-student-new-box-4" className="music-school-student-new__box-4">
              <label
                htmlFor="music-school-student-new-username"
                id="music-school-student-new-label" className="music-school-student-new__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                User ID (สำหรับเข้าสู่ระบบ) *
              </label>
              <input
                id="music-school-student-new-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="เช่น stu001"
                className={`music-school-student-new__input ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-new-box-5" className="music-school-student-new__box-5">
              <label
                htmlFor="music-school-student-new-email"
                id="music-school-student-new-label-2" className="music-school-student-new__label-2 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                อีเมล *
              </label>
              <input
                id="music-school-student-new-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                className={`music-school-student-new__input-2 ${INPUT_CLASS}`}
              />
            </div>

            <div id="music-school-student-new-box-6" className="music-school-student-new__box-6">
              <div id="music-school-student-new-box-7" className="music-school-student-new__box-7 flex items-center justify-between">
                <label
                  htmlFor="music-school-student-new-password"
                  id="music-school-student-new-label-3" className="music-school-student-new__label-3 block text-xs lg:text-sm font-normal text-[#9a9cae]"
                >
                  รหัสผ่าน (อย่างน้อย 6 ตัว) *
                </label>
                <button
                  type="button"
                  onClick={generatePassword}
                  id="music-school-student-new-btn" className="music-school-student-new__btn text-[11px] text-[#1b84ff] hover:underline"
                >
                  สุ่มรหัสผ่าน
                </button>
              </div>
              <div id="music-school-student-new-box-8" className="music-school-student-new__box-8 relative">
                <input
                  id="music-school-student-new-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`music-school-student-new__input-3 ${INPUT_CLASS} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  id="music-school-student-new-btn-2" className="music-school-student-new__btn-2 absolute right-3 top-1/2 mt-0.5 -translate-y-1/2 text-[#6b6e7f] hover:text-[#f5f5f5]"
                  aria-label="แสดง/ซ่อนรหัสผ่าน"
                >
                  <i
                    id="music-school-student-new-icon-2" className={`music-school-student-new__icon-2 ${showPassword ? "ri-eye-off-line" : "ri-eye-line"}`}
                  />
                </button>
              </div>
            </div>

            <div id="music-school-student-new-box-9" className="music-school-student-new__box-9">
              <label
                htmlFor="music-school-student-new-confirm-password"
                id="music-school-student-new-label-4" className="music-school-student-new__label-4 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                ยืนยันรหัสผ่าน *
              </label>
              <input
                id="music-school-student-new-confirm-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className={`music-school-student-new__input-4 ${INPUT_CLASS}`}
              />
            </div>
          </div>

          <label id="music-school-student-new-label-5" className="music-school-student-new__label-5 mt-4 inline-flex items-center gap-2 text-xs lg:text-sm text-[#f5f5f5]">
            <input
              id="music-school-student-new-active"
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="music-school-student-new__input-5 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
            />
            เปิดใช้งานบัญชีนักเรียนทันที
          </label>
        </section>

        {/* Section 2: Personal Info + Tier */}
        <section
          id="music-school-student-new-personal"
          className="music-school-student-new__section-2 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6"
        >
          <div id="music-school-student-new-box-10" className="music-school-student-new__box-10 flex flex-wrap items-center justify-between gap-2">
            <h3 id="music-school-student-new-subheading-2" className="music-school-student-new__subheading-2 text-base font-normal text-[#f5f5f5]">
              2. ข้อมูลส่วนตัวนักเรียน & ระดับ Tier
            </h3>
            <TierBadge id="music-school-student-new-tier-preview" tier={tier} />
          </div>

          <div id="music-school-student-new-box-11" className="music-school-student-new__box-11 mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div id="music-school-student-new-box-12" className="music-school-student-new__box-12 sm:col-span-2">
              <label
                htmlFor="music-school-student-new-fullname"
                id="music-school-student-new-label-6" className="music-school-student-new__label-6 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                ชื่อ-นามสกุล *
              </label>
              <input
                id="music-school-student-new-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="เช่น ด.ญ. ข้าวหอม สุขสันต์"
                className={`music-school-student-new__input-6 ${INPUT_CLASS}`}
              />
            </div>

            <div id="music-school-student-new-box-13" className="music-school-student-new__box-13">
              <label
                htmlFor="music-school-student-new-nickname"
                id="music-school-student-new-label-7" className="music-school-student-new__label-7 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                ชื่อเล่น
              </label>
              <input
                id="music-school-student-new-nickname"
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="เช่น น้องข้าวหอม"
                className={`music-school-student-new__input-7 ${INPUT_CLASS}`}
              />
            </div>

            <div id="music-school-student-new-box-14" className="music-school-student-new__box-14">
              <div id="music-school-student-new-box-15" className="music-school-student-new__box-15 flex items-center justify-between">
                <label
                  htmlFor="music-school-student-new-birthdate"
                  id="music-school-student-new-label-8" className="music-school-student-new__label-8 block text-xs lg:text-sm font-normal text-[#9a9cae]"
                >
                  วันเกิด
                </label>
                {age !== null && (
                  <span id="music-school-student-new-text" className="music-school-student-new__text text-[11px] text-[#1b84ff]">
                    อายุ {age} ปี
                  </span>
                )}
              </div>
              <input
                id="music-school-student-new-birthdate"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className={`music-school-student-new__input-8 ${INPUT_CLASS}`}
              />
            </div>

            <div id="music-school-student-new-box-16" className="music-school-student-new__box-16">
              <label
                htmlFor="music-school-student-new-gender"
                id="music-school-student-new-label-9" className="music-school-student-new__label-9 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                เพศ
              </label>
              <select
                id="music-school-student-new-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as StudentGender)}
                className={`music-school-student-new__select ${INPUT_CLASS}`}
              >
                <option id="music-school-student-new-option" className="music-school-student-new__option" value="unspecified">ไม่ระบุ</option>
                <option id="music-school-student-new-option-2" className="music-school-student-new__option-2" value="female">หญิง</option>
                <option id="music-school-student-new-option-3" className="music-school-student-new__option-3" value="male">ชาย</option>
                <option id="music-school-student-new-option-4" className="music-school-student-new__option-4" value="other">อื่นๆ</option>
              </select>
            </div>

            <div id="music-school-student-new-box-17" className="music-school-student-new__box-17">
              <label
                htmlFor="music-school-student-new-tier"
                id="music-school-student-new-label-10" className="music-school-student-new__label-10 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                ระดับ Tier (เห็นเฉพาะครูและ Admin)
              </label>
              <select
                id="music-school-student-new-tier"
                value={tier}
                onChange={(e) => setTier(e.target.value as StudentTier)}
                className={`music-school-student-new__select-2 ${INPUT_CLASS}`}
              >
                {TIER_OPTIONS.map((opt, _idx) => (
                  <option id={`music-school-student-new-option-5-${_idx}`} className="music-school-student-new__option-5" key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div id="music-school-student-new-box-18" className="music-school-student-new__box-18 sm:col-span-2">
              <label
                htmlFor="music-school-student-new-school"
                id="music-school-student-new-label-11" className="music-school-student-new__label-11 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                โรงเรียน / สถานศึกษา
              </label>
              <input
                id="music-school-student-new-school"
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="เช่น โรงเรียนสาธิต..."
                className={`music-school-student-new__input-9 ${INPUT_CLASS}`}
              />
            </div>

            <div id="music-school-student-new-box-19" className="music-school-student-new__box-19">
              <label
                htmlFor="music-school-student-new-grade"
                id="music-school-student-new-label-12" className="music-school-student-new__label-12 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                ระดับชั้น
              </label>
              <input
                id="music-school-student-new-grade"
                type="text"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                placeholder="เช่น ป.4, ม.2"
                className={`music-school-student-new__input-10 ${INPUT_CLASS}`}
              />
            </div>
          </div>
        </section>

        {/* Section 3: Contact & Address */}
        <section
          id="music-school-student-new-contact"
          className="music-school-student-new__section-3 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6"
        >
          <h3 id="music-school-student-new-subheading-3" className="music-school-student-new__subheading-3 text-base font-normal text-[#f5f5f5]">
            3. ช่องทางติดต่อ & ที่อยู่
          </h3>
          <div id="music-school-student-new-box-20" className="music-school-student-new__box-20 mt-4 grid gap-4 sm:grid-cols-2">
            <div id="music-school-student-new-box-21" className="music-school-student-new__box-21">
              <label
                htmlFor="music-school-student-new-phone"
                id="music-school-student-new-label-13" className="music-school-student-new__label-13 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                เบอร์โทรศัพท์
              </label>
              <input
                id="music-school-student-new-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08x-xxx-xxxx"
                className={`music-school-student-new__input-11 ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-new-box-22" className="music-school-student-new__box-22">
              <label
                htmlFor="music-school-student-new-line"
                id="music-school-student-new-label-14" className="music-school-student-new__label-14 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                Line ID
              </label>
              <input
                id="music-school-student-new-line"
                type="text"
                value={lineId}
                onChange={(e) => setLineId(e.target.value)}
                placeholder="@lineid"
                className={`music-school-student-new__input-12 ${INPUT_CLASS}`}
              />
            </div>
          </div>

          <div id="music-school-student-new-box-23" className="music-school-student-new__box-23 mt-4">
            <ThaiAddressFields
              idPrefix="music-school-student-new"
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

        {/* Section 4: Parent & Notes */}
        <section
          id="music-school-student-new-parent"
          className="music-school-student-new__section-4 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6"
        >
          <h3 id="music-school-student-new-subheading-4" className="music-school-student-new__subheading-4 text-base font-normal text-[#f5f5f5]">
            4. ข้อมูลผู้ปกครอง & หมายเหตุเพิ่มเติม
          </h3>
          <div id="music-school-student-new-box-24" className="music-school-student-new__box-24 mt-4 grid gap-4 sm:grid-cols-3">
            <div id="music-school-student-new-box-25" className="music-school-student-new__box-25">
              <label
                htmlFor="music-school-student-new-parent-name"
                id="music-school-student-new-label-15" className="music-school-student-new__label-15 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                ชื่อผู้ปกครอง
              </label>
              <input
                id="music-school-student-new-parent-name"
                type="text"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                className={`music-school-student-new__input-13 ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-new-box-26" className="music-school-student-new__box-26">
              <label
                htmlFor="music-school-student-new-parent-phone"
                id="music-school-student-new-label-16" className="music-school-student-new__label-16 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                เบอร์โทรผู้ปกครอง
              </label>
              <input
                id="music-school-student-new-parent-phone"
                type="tel"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                className={`music-school-student-new__input-14 ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-new-box-27" className="music-school-student-new__box-27">
              <label
                htmlFor="music-school-student-new-parent-relation"
                id="music-school-student-new-label-17" className="music-school-student-new__label-17 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                ความสัมพันธ์
              </label>
              <select
                id="music-school-student-new-parent-relation"
                value={parentRelation}
                onChange={(e) => setParentRelation(e.target.value)}
                className={`music-school-student-new__select-3 ${INPUT_CLASS}`}
              >
                <option id="music-school-student-new-option-6" className="music-school-student-new__option-6" value="">เลือกความสัมพันธ์</option>
                {RELATION_OPTIONS.map((rel, _idx) => (
                  <option id={`music-school-student-new-option-7-${_idx}`} className="music-school-student-new__option-7" key={rel} value={rel}>
                    {rel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div id="music-school-student-new-box-28" className="music-school-student-new__box-28 mt-4 grid gap-4 sm:grid-cols-2">
            <div id="music-school-student-new-box-29" className="music-school-student-new__box-29">
              <label
                htmlFor="music-school-student-new-music-bg"
                id="music-school-student-new-label-18" className="music-school-student-new__label-18 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                พื้นฐานดนตรีเดิม
              </label>
              <textarea
                id="music-school-student-new-music-bg"
                rows={2}
                value={musicalBackground}
                onChange={(e) => setMusicalBackground(e.target.value)}
                placeholder="เช่น เคยเรียนเปียโนมา 1 ปี..."
                className={`music-school-student-new__textarea ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-student-new-box-30" className="music-school-student-new__box-30">
              <label
                htmlFor="music-school-student-new-medical"
                id="music-school-student-new-label-19" className="music-school-student-new__label-19 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                ข้อมูลสุขภาพ / ข้อควรระวัง
              </label>
              <textarea
                id="music-school-student-new-medical"
                rows={2}
                value={medicalNotes}
                onChange={(e) => setMedicalNotes(e.target.value)}
                placeholder="เช่น แพ้ฝุ่น, ไม่มี..."
                className={`music-school-student-new__textarea-2 ${INPUT_CLASS}`}
              />
            </div>
          </div>

          <div id="music-school-student-new-box-31" className="music-school-student-new__box-31 mt-4">
            <label
              htmlFor="music-school-student-new-notes"
              id="music-school-student-new-label-20" className="music-school-student-new__label-20 block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              หมายเหตุเพิ่มเติม
            </label>
            <textarea
              id="music-school-student-new-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={`music-school-student-new__textarea-3 ${INPUT_CLASS}`}
            />
          </div>
        </section>

        {error && (
          <p id="music-school-student-new-desc-2" className="music-school-student-new__desc-2 rounded-lg bg-[#f8285a]/15 px-4 py-3 text-xs lg:text-sm text-[#f8285a]">
            {error}
          </p>
        )}

        <div id="music-school-student-new-box-32" className="music-school-student-new__box-32 flex items-center justify-end gap-2.5 pb-6">
          <Link
            id="music-school-student-new-cancel"
            href="/students"
            className="music-school-student-new__link-2 rounded-lg bg-[#f8285a] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#e11d48]"
          >
            ยกเลิก
          </Link>
          <button
            id="music-school-student-new-submit"
            type="submit"
            disabled={submitting}
            className="music-school-student-new__btn-3 inline-flex items-center gap-1.5 rounded-lg bg-[#1b84ff] px-5 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#156fd6] disabled:opacity-50"
          >
            <i id="music-school-student-new-icon-3" className="music-school-student-new__icon-3 ri-check-line" />
            {submitting ? "กำลังบันทึก..." : "บันทึกข้อมูลนักเรียน"}
          </button>
        </div>
      </form>
    </div>
  );
}
