"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import Modal from "@/components/Modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import MultiSelectPills from "@/components/ui/MultiSelectPills";
import SearchableSelect from "@/components/ui/SearchableSelect";
import { Textarea } from "@/components/ui/textarea";
import ThaiAddressFields, {
  type ThaiAddressValue,
} from "@/components/ui/ThaiAddressFields";
import { useSchoolData } from "@/hooks/useSchoolData";
import {
  ApiRequestError,
  fetchBranches,
  fetchSpecialties,
  getApiBaseUrl,
  saveTeacherProfile,
  uploadLessonImage,
} from "@/lib/api";
import {
  AGE_GROUP_OPTIONS,
  CLASS_FORMAT_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  parseMultiValue,
  RELATION_OPTIONS,
  serializeMultiValue,
  TEACHING_LANGUAGE_OPTIONS,
  TEACHING_LEVEL_OPTIONS,
} from "@/lib/form-options";
import type { Branch, SpecialtyItem, TeacherProfile, User } from "@/types/models";

const INPUT_CLASS =
  "mt-1.5 block w-full rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] transition focus:border-[#1b84ff] focus:outline-none";

const CONTACT_FIELDS = [
  ["alternate_phone", "เบอร์โทรสำรอง", "tel"],
  ["work_email", "อีเมลสำหรับติดต่อเรื่องเรียน", "email"],
  ["line_id", "LINE ID", "text"],
  ["line_url", "ลิงก์ LINE", "url"],
  ["facebook_url", "Facebook", "url"],
  ["instagram_url", "Instagram", "url"],
  ["tiktok_url", "TikTok", "url"],
  ["youtube_url", "YouTube", "url"],
  ["website_url", "เว็บไซต์หรือพอร์ตโฟลิโอ", "url"],
] as const;

export default function TeacherForm({
  teacher,
  profile,
}: {
  teacher?: User;
  profile?: TeacherProfile;
}) {
  const router = useRouter();
  const { setData } = useSchoolData();
  const [busy, setBusy] = useState(false);
  const [uploadingCert, setUploadingCert] = useState(false);
  const [error, setError] = useState("");
  const [loginRequired, setLoginRequired] = useState(false);
  const [previewImgUrl, setPreviewImgUrl] = useState<string | null>(null);

  const [branches, setBranches] = useState<Branch[]>([]);
  const [specialties, setSpecialties] = useState<SpecialtyItem[]>([]);

  // Controlled rich fields
  const [specialty, setSpecialty] = useState(teacher?.specialty ?? "");
  const [branch, setBranch] = useState(profile?.branch ?? "");
  const [employmentType, setEmploymentType] = useState(
    profile?.employment_type ?? ""
  );
  const [emergencyRelation, setEmergencyRelation] = useState(
    profile?.emergency_relation ?? ""
  );
  const [selectedInstruments, setSelectedInstruments] = useState<string[]>(() =>
    parseMultiValue(profile?.instruments)
  );
  const [selectedLevels, setSelectedLevels] = useState<string[]>(() =>
    parseMultiValue(profile?.levels)
  );
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(() =>
    parseMultiValue(profile?.languages)
  );
  const [selectedAgeGroups, setSelectedAgeGroups] = useState<string[]>(() =>
    parseMultiValue(profile?.age_groups)
  );
  const [selectedFormats, setSelectedFormats] = useState<string[]>(() =>
    parseMultiValue(profile?.class_formats)
  );
  const [certificateImages, setCertificateImages] = useState<string[]>(
    () => profile?.certificate_images ?? []
  );
  const [addr, setAddr] = useState<ThaiAddressValue>(() => ({
    address: profile?.address ?? "",
    subdistrict: profile?.subdistrict ?? "",
    district: profile?.district ?? "",
    province: profile?.province ?? "",
    postalCode: profile?.postal_code ?? "",
    country: profile?.country || "ไทย",
  }));

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchBranches().catch(() => [] as Branch[]),
      fetchSpecialties().catch(() => [] as SpecialtyItem[]),
    ]).then(([branchItems, specialtyItems]) => {
      if (!active) return;
      setBranches(branchItems.filter((b) => b.is_active));
      setSpecialties(specialtyItems.filter((s) => s.is_active));
    });
    return () => {
      active = false;
    };
  }, []);

  const specialtyOptions = useMemo(() => {
    const opts = specialties.map((sp) => ({
      value: sp.name,
      label: sp.name,
      sublabel: sp.category,
    }));
    if (specialty && !opts.some((o) => o.value === specialty)) {
      opts.unshift({ value: specialty, label: specialty, sublabel: "กำหนดเอง" });
    }
    return opts;
  }, [specialties, specialty]);

  const branchOptions = useMemo(() => {
    const opts = branches.map((b) => ({
      value: b.name,
      label: b.name,
      sublabel: b.code || b.province,
    }));
    if (branch && !opts.some((o) => o.value === branch)) {
      opts.unshift({ value: branch, label: branch, sublabel: "กำหนดเอง" });
    }
    return opts;
  }, [branches, branch]);

  const instrumentNames = useMemo(() => {
    const names = specialties.map((s) => s.name);
    for (const sel of selectedInstruments) {
      if (!names.includes(sel)) names.push(sel);
    }
    return names;
  }, [specialties, selectedInstruments]);

  const back = teacher ? "/teachers/" + teacher.id : "/teachers";

  async function handleCertificateUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    setUploadingCert(true);
    setError("");
    try {
      const uploadedPaths: string[] = [];
      for (const file of files) {
        const res = await uploadLessonImage(file);
        if (res.data?.relative_path) {
          uploadedPaths.push(res.data.relative_path);
        }
      }
      setCertificateImages((prev) => [...prev, ...uploadedPaths].slice(0, 20));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "อัปโหลดรูปใบรับรองไม่สำเร็จ กรุณาตรวจสอบไฟล์รูปภาพ"
      );
    } finally {
      setUploadingCert(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || uploadingCert) return;
    const form = new FormData(event.currentTarget);

    const details: TeacherProfile = {
      nickname: String(form.get("nickname") ?? "").trim(),
      staff_code: String(form.get("staff_code") ?? "").trim(),
      start_date: String(form.get("start_date") ?? "").trim(),
      branch: branch.trim(),
      alternate_phone: String(form.get("alternate_phone") ?? "").trim(),
      work_email: String(form.get("work_email") ?? "").trim(),
      line_id: String(form.get("line_id") ?? "").trim(),
      line_url: String(form.get("line_url") ?? "").trim(),
      facebook_url: String(form.get("facebook_url") ?? "").trim(),
      instagram_url: String(form.get("instagram_url") ?? "").trim(),
      tiktok_url: String(form.get("tiktok_url") ?? "").trim(),
      youtube_url: String(form.get("youtube_url") ?? "").trim(),
      website_url: String(form.get("website_url") ?? "").trim(),
      address: addr.address.trim(),
      subdistrict: addr.subdistrict.trim(),
      district: addr.district.trim(),
      province: addr.province.trim(),
      postal_code: addr.postalCode.trim(),
      country: (addr.country ?? "ไทย").trim(),
      emergency_name: String(form.get("emergency_name") ?? "").trim(),
      emergency_relation: emergencyRelation.trim(),
      emergency_phone: String(form.get("emergency_phone") ?? "").trim(),
      instruments: serializeMultiValue(selectedInstruments),
      levels: serializeMultiValue(selectedLevels),
      age_groups: serializeMultiValue(selectedAgeGroups),
      class_formats: serializeMultiValue(selectedFormats),
      languages: serializeMultiValue(selectedLanguages),
      education: String(form.get("education") ?? "").trim(),
      certifications: String(form.get("certifications") ?? "").trim(),
      certificate_images: certificateImages,
      experience: String(form.get("experience") ?? "").trim(),
      bio: String(form.get("bio") ?? "").trim(),
      availability: String(form.get("availability") ?? "").trim(),
      employment_type: employmentType.trim(),
      coordinator: String(form.get("coordinator") ?? "").trim(),
      notes: String(form.get("notes") ?? "").trim(),
      not_accepting_students: form.has("not_accepting_students"),
    };

    const payload = {
      full_name: String(form.get("full_name") ?? "").trim(),
      email: String(form.get("email") ?? "").trim(),
      phone: String(form.get("phone") ?? "").trim(),
      specialty: specialty.trim(),
      is_active: form.has("is_active"),
      profile: details,
    };

    if (!payload.full_name || !payload.email) {
      setError("กรุณากรอกชื่อ–นามสกุลและอีเมล");
      return;
    }

    setBusy(true);
    setError("");
    setLoginRequired(false);
    try {
      const { user: saved } = await saveTeacherProfile(payload, teacher?.id);
      setData((prev) => ({
        ...prev,
        users: [saved, ...prev.users.filter((item) => item.id !== saved.id)],
      }));
      router.push("/teachers/" + saved.id);
    } catch (err) {
      const status = err instanceof ApiRequestError ? err.status : undefined;
      setLoginRequired(status === 401);
      setError(
        status === 401
          ? "กรุณาเข้าสู่ระบบด้วยบัญชีผู้ดูแลก่อนบันทึก"
          : status === 403
            ? "บัญชีนี้ไม่มีสิทธิ์บันทึกข้อมูลครู"
            : status === 409
              ? "อีเมลนี้ถูกใช้งานแล้ว"
              : status === 400
                ? "กรุณาตรวจชื่อ อีเมล เบอร์โทร วันที่ และลิงก์ติดต่อ (ต้องขึ้นต้นด้วย https://)"
                : "บันทึกข้อมูลครูไม่สำเร็จ กรุณาลองอีกครั้ง"
      );
      setBusy(false);
    }
  }

  return (
    <section
      id="music-school-teacher-form-page"
      className="music-school-teacher-form mx-auto max-w-5xl space-y-5"
    >
      <div id="music-school-teacher-form-box" className="music-school-teacher-form__box">
        <Button
          id="music-school-teacher-form-back-btn"
          variant="outline"
          size="sm"
          asChild
          className="music-school-teacher-form__back-btn h-auto border-[#1e2028] bg-[#111217] px-3 py-1.5 text-[#9a9cae] hover:bg-[#111217] hover:text-[#f5f5f5]"
        >
          <Link
            id="music-school-teacher-form-back"
            href={back}
            className="music-school-teacher-form__link gap-1.5"
          >
            <i id="music-school-teacher-form-icon" className="music-school-teacher-form__icon ri-arrow-left-line text-xs lg:text-sm" aria-hidden="true" />
            กลับ
          </Link>
        </Button>
        <h1 id="music-school-teacher-form-title" className="music-school-teacher-form__title mt-3 text-2xl font-normal text-[#f5f5f5]">
          {teacher ? "แก้ไขข้อมูลครูผู้สอน" : "เพิ่มครูผู้สอน"}
        </h1>
      </div>

      <form
        id="music-school-teacher-form"
        onSubmit={save}
        className="music-school-teacher-form__form space-y-5"
      >
        {/* 1. Account & Primary Specialty */}
        <section id="music-school-teacher-form-section" className="music-school-teacher-form__section rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6">
          <h2 id="music-school-teacher-form-heading" className="music-school-teacher-form__heading text-base font-normal text-[#f5f5f5]">
            1. ข้อมูลบัญชีและเบอร์ติดต่อหลัก
          </h2>
          <fieldset
            disabled={busy}
            id="music-school-teacher-form-fieldset" className="music-school-teacher-form__fieldset mt-4 grid gap-4 sm:grid-cols-2"
          >
            <div id="music-school-teacher-form-box-2" className="music-school-teacher-form__box-2">
              <Label
                id="music-school-teacher-form-label"
                htmlFor="music-school-teacher-fullname"
                className="music-school-teacher-form__label block text-[#9a9cae]"
              >
                ชื่อ–นามสกุล *
              </Label>
              <Input
                id="music-school-teacher-fullname"
                name="full_name"
                type="text"
                required
                maxLength={150}
                defaultValue={teacher?.full_name}
                className="music-school-teacher-form__input mt-1.5"
              />
            </div>

            <div id="music-school-teacher-form-box-3" className="music-school-teacher-form__box-3">
              <Label
                id="music-school-teacher-form-label-2"
                htmlFor="music-school-teacher-email"
                className="music-school-teacher-form__label-2 block text-[#9a9cae]"
              >
                อีเมล *
              </Label>
              <Input
                id="music-school-teacher-email"
                name="email"
                type="email"
                required
                maxLength={255}
                defaultValue={teacher?.email}
                className="music-school-teacher-form__input-2 mt-1.5"
              />
            </div>

            <div id="music-school-teacher-form-box-4" className="music-school-teacher-form__box-4">
              <Label
                id="music-school-teacher-form-label-3"
                htmlFor="music-school-teacher-phone"
                className="music-school-teacher-form__label-3 block text-[#9a9cae]"
              >
                เบอร์โทรหลัก
              </Label>
              <Input
                id="music-school-teacher-phone"
                name="phone"
                type="tel"
                maxLength={30}
                defaultValue={teacher?.phone}
                placeholder="08x-xxx-xxxx"
                className="music-school-teacher-form__input-3 mt-1.5"
              />
            </div>

            <div id="music-school-teacher-form-box-5" className="music-school-teacher-form__box-5">
              <div id="music-school-teacher-form-box-6" className="music-school-teacher-form__box-6 flex items-center justify-between">
                <Label
                  id="music-school-teacher-form-label-4"
                  htmlFor="music-school-teacher-specialty"
                  className="music-school-teacher-form__label-4 block text-[#9a9cae]"
                >
                  ความถนัดหลัก
                </Label>
                <Link
                  href="/specialties"
                  id="music-school-teacher-form-link-2" className="music-school-teacher-form__link-2 text-[11px] text-[#1b84ff] hover:underline"
                >
                  + จัดการความถนัด
                </Link>
              </div>
              <SearchableSelect
                id="music-school-teacher-specialty"
                value={specialty}
                placeholder="เลือกความถนัดหลัก"
                searchPlaceholder="ค้นหาเครื่องดนตรี / วิชา..."
                emptyText="ไม่พบวิชาความถนัด"
                options={specialtyOptions}
                onChange={(val) => {
                  setSpecialty(val);
                  if (val && !selectedInstruments.includes(val)) {
                    setSelectedInstruments((prev) => [...prev, val]);
                  }
                }}
                triggerClassName="mt-1.5 w-full py-2 text-xs lg:text-sm"
              />
            </div>

            <label id="music-school-teacher-form-label-5" className="music-school-teacher-form__label-5 inline-flex items-center gap-2 text-xs lg:text-sm text-[#f5f5f5]">
              <input
                name="is_active"
                type="checkbox"
                defaultChecked={teacher?.is_active ?? true}
                id="music-school-teacher-form-input-4" className="music-school-teacher-form__input-4 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
              />
              เปิดใช้งานบัญชี
            </label>

            <label id="music-school-teacher-form-label-6" className="music-school-teacher-form__label-6 inline-flex items-center gap-2 text-xs lg:text-sm text-[#f5f5f5]">
              <input
                name="not_accepting_students"
                type="checkbox"
                defaultChecked={profile?.not_accepting_students ?? false}
                id="music-school-teacher-form-input-5" className="music-school-teacher-form__input-5 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
              />
              พักรับนักเรียนใหม่
            </label>
          </fieldset>
        </section>

        {/* 2. Personal & Home Branch */}
        <section id="music-school-teacher-form-section-2" className="music-school-teacher-form__section-2 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6">
          <h2 id="music-school-teacher-form-heading-2" className="music-school-teacher-form__heading-2 text-base font-normal text-[#f5f5f5]">
            2. ข้อมูลส่วนตัวและสาขาประจำ
          </h2>
          <fieldset
            disabled={busy}
            id="music-school-teacher-form-fieldset-2" className="music-school-teacher-form__fieldset-2 mt-4 grid gap-4 sm:grid-cols-2"
          >
            <div id="music-school-teacher-form-box-7" className="music-school-teacher-form__box-7">
              <Label id="music-school-teacher-form-label-7" className="music-school-teacher-form__label-7 block text-[#9a9cae]">
                ชื่อที่ใช้สอน
              </Label>
              <Input
                id="music-school-teacher-form-input-6"
                name="nickname"
                type="text"
                defaultValue={profile?.nickname}
                placeholder="เช่น ครูพิมพ์, ครูแทน"
                className="music-school-teacher-form__input-6 mt-1.5"
              />
            </div>

            <div id="music-school-teacher-form-box-8" className="music-school-teacher-form__box-8">
              <Label id="music-school-teacher-form-label-8" className="music-school-teacher-form__label-8 block text-[#9a9cae]">
                รหัสครู
              </Label>
              <Input
                id="music-school-teacher-form-input-7"
                name="staff_code"
                type="text"
                defaultValue={profile?.staff_code}
                placeholder="เช่น TCH-001"
                className="music-school-teacher-form__input-7 mt-1.5"
              />
            </div>

            <div id="music-school-teacher-form-box-9" className="music-school-teacher-form__box-9">
              <Label id="music-school-teacher-form-label-9" className="music-school-teacher-form__label-9 block text-[#9a9cae]">
                วันที่เริ่มสอน
              </Label>
              <Input
                id="music-school-teacher-form-input-8"
                name="start_date"
                type="date"
                defaultValue={profile?.start_date}
                className="music-school-teacher-form__input-8 mt-1.5"
              />
            </div>

            <div id="music-school-teacher-form-box-10" className="music-school-teacher-form__box-10">
              <div id="music-school-teacher-form-box-11" className="music-school-teacher-form__box-11 flex items-center justify-between">
                <Label
                  id="music-school-teacher-form-label-10"
                  htmlFor="music-school-teacher-branch"
                  className="music-school-teacher-form__label-10 block text-[#9a9cae]"
                >
                  สาขาประจำ
                </Label>
                <Link
                  href="/branches"
                  id="music-school-teacher-form-link-3" className="music-school-teacher-form__link-3 text-[11px] text-[#1b84ff] hover:underline"
                >
                  + จัดการสาขา
                </Link>
              </div>
              <SearchableSelect
                id="music-school-teacher-branch"
                value={branch}
                placeholder="เลือกสาขาประจำ"
                searchPlaceholder="ค้นหาชื่อสาขา / รหัสสาขา..."
                emptyText="ไม่พบสาขา"
                options={branchOptions}
                onChange={setBranch}
                triggerClassName="mt-1.5 w-full py-2 text-xs lg:text-sm"
              />
            </div>
          </fieldset>
        </section>

        {/* 3. Contact & Social */}
        <section id="music-school-teacher-form-section-3" className="music-school-teacher-form__section-3 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6">
          <h2 id="music-school-teacher-form-heading-3" className="music-school-teacher-form__heading-3 text-base font-normal text-[#f5f5f5]">
            3. ช่องทางติดต่อและโซเชียลมีเดีย
          </h2>
          <fieldset
            disabled={busy}
            id="music-school-teacher-form-fieldset-3" className="music-school-teacher-form__fieldset-3 mt-4 grid gap-4 sm:grid-cols-2"
          >
            {CONTACT_FIELDS.map(([name, label, type], _idx) => (
              <div id={`music-school-teacher-form-box-12-${_idx}`} className="music-school-teacher-form__box-12" key={name}>
                <Label id={`music-school-teacher-form-label-11-${_idx}`} className="music-school-teacher-form__label-11 block text-[#9a9cae]">
                  {label}
                </Label>
                <Input
                  id={`music-school-teacher-form-input-9-${_idx}`}
                  name={name}
                  type={type}
                  maxLength={type === "tel" ? 30 : type === "email" ? 255 : 500}
                  placeholder={type === "url" ? "https://" : undefined}
                  defaultValue={profile?.[name]}
                  className="music-school-teacher-form__input-9 mt-1.5"
                />
              </div>
            ))}
          </fieldset>
        </section>

        {/* 4. Unified Thai Address */}
        <section id="music-school-teacher-form-section-4" className="music-school-teacher-form__section-4 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6">
          <h2 id="music-school-teacher-form-heading-4" className="music-school-teacher-form__heading-4 mb-4 text-base font-normal text-[#f5f5f5]">
            4. ที่อยู่สำหรับติดต่อ
          </h2>
          <ThaiAddressFields
            idPrefix="music-school-teacher"
            value={addr}
            onChange={(patch) => setAddr((prev) => ({ ...prev, ...patch }))}
            showCountry
            disabled={busy}
          />
        </section>

        {/* 5. Emergency Contact */}
        <section id="music-school-teacher-form-section-5" className="music-school-teacher-form__section-5 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6">
          <h2 id="music-school-teacher-form-heading-5" className="music-school-teacher-form__heading-5 text-base font-normal text-[#f5f5f5]">
            5. ผู้ติดต่อฉุกเฉิน
          </h2>
          <fieldset
            disabled={busy}
            id="music-school-teacher-form-fieldset-4" className="music-school-teacher-form__fieldset-4 mt-4 grid gap-4 sm:grid-cols-3"
          >
            <div id="music-school-teacher-form-box-13" className="music-school-teacher-form__box-13">
              <Label id="music-school-teacher-form-label-12" className="music-school-teacher-form__label-12 block text-[#9a9cae]">
                ชื่อผู้ติดต่อ
              </Label>
              <Input
                id="music-school-teacher-form-input-10"
                name="emergency_name"
                type="text"
                defaultValue={profile?.emergency_name}
                className="music-school-teacher-form__input-10 mt-1.5"
              />
            </div>

            <div id="music-school-teacher-form-box-14" className="music-school-teacher-form__box-14">
              <Label
                id="music-school-teacher-form-label-13"
                htmlFor="music-school-teacher-emergency-relation"
                className="music-school-teacher-form__label-13 block text-[#9a9cae]"
              >
                ความสัมพันธ์
              </Label>
              <select
                id="music-school-teacher-emergency-relation"
                value={emergencyRelation}
                onChange={(e) => setEmergencyRelation(e.target.value)}
                className={`music-school-teacher-form__select ${INPUT_CLASS}`}
              >
                <option id="music-school-teacher-form-option" className="music-school-teacher-form__option" value="">เลือกความสัมพันธ์</option>
                {emergencyRelation &&
                  !(RELATION_OPTIONS as readonly string[]).includes(
                    emergencyRelation
                  ) && (
                    <option id="music-school-teacher-form-option-2" className="music-school-teacher-form__option-2" value={emergencyRelation}>
                      {emergencyRelation}
                    </option>
                  )}
                {RELATION_OPTIONS.map((rel, _idx) => (
                  <option id={`music-school-teacher-form-option-3-${_idx}`} className="music-school-teacher-form__option-3" key={rel} value={rel}>
                    {rel}
                  </option>
                ))}
              </select>
            </div>

            <div id="music-school-teacher-form-box-15" className="music-school-teacher-form__box-15">
              <Label id="music-school-teacher-form-label-14" className="music-school-teacher-form__label-14 block text-[#9a9cae]">
                เบอร์ติดต่อฉุกเฉิน
              </Label>
              <Input
                id="music-school-teacher-form-input-11"
                name="emergency_phone"
                type="tel"
                maxLength={30}
                defaultValue={profile?.emergency_phone}
                className="music-school-teacher-form__input-11 mt-1.5"
              />
            </div>
          </fieldset>
        </section>

        {/* 6. Teaching, Qualifications & Certificate Image Upload */}
        <section id="music-school-teacher-form-section-6" className="music-school-teacher-form__section-6 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6">
          <h2 id="music-school-teacher-form-heading-6" className="music-school-teacher-form__heading-6 text-base font-normal text-[#f5f5f5]">
            6. การสอน คุณวุฒิ และใบรับรอง
          </h2>
          <fieldset disabled={busy} id="music-school-teacher-form-fieldset-5" className="music-school-teacher-form__fieldset-5 mt-4 space-y-4">
            <div id="music-school-teacher-form-box-16" className="music-school-teacher-form__box-16">
              <div id="music-school-teacher-form-box-17" className="music-school-teacher-form__box-17 flex items-center justify-between">
                <span id="music-school-teacher-form-text" className="music-school-teacher-form__text block text-xs lg:text-sm font-normal text-[#9a9cae]">
                  เครื่องดนตรี / วิชาที่สอนได้ทั้งหมด (เลือกได้หลายวิชา)
                </span>
                <Link
                  href="/specialties"
                  id="music-school-teacher-form-link-4" className="music-school-teacher-form__link-4 text-[11px] text-[#1b84ff] hover:underline"
                >
                  + เพิ่มวิชาในระบบ
                </Link>
              </div>
              <MultiSelectPills
                idPrefix="music-school-teacher-instruments"
                options={instrumentNames}
                selected={selectedInstruments}
                onChange={setSelectedInstruments}
                disabled={busy}
              />
            </div>

            <div id="music-school-teacher-form-box-18" className="music-school-teacher-form__box-18">
              <span id="music-school-teacher-form-text-2" className="music-school-teacher-form__text-2 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                ระดับที่สอนได้ (เลือกได้หลายระดับ)
              </span>
              <MultiSelectPills
                idPrefix="music-school-teacher-levels"
                options={TEACHING_LEVEL_OPTIONS}
                selected={selectedLevels}
                onChange={setSelectedLevels}
                disabled={busy}
              />
            </div>

            <div id="music-school-teacher-form-box-19" className="music-school-teacher-form__box-19">
              <span id="music-school-teacher-form-text-3" className="music-school-teacher-form__text-3 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                ภาษาที่ใช้สอน (เลือกได้หลายภาษา)
              </span>
              <MultiSelectPills
                idPrefix="music-school-teacher-languages"
                options={TEACHING_LANGUAGE_OPTIONS}
                selected={selectedLanguages}
                onChange={setSelectedLanguages}
                disabled={busy}
              />
            </div>

            <div id="music-school-teacher-form-box-20" className="music-school-teacher-form__box-20 grid gap-4 sm:grid-cols-2">
              <div id="music-school-teacher-form-box-21" className="music-school-teacher-form__box-21">
                <span id="music-school-teacher-form-text-4" className="music-school-teacher-form__text-4 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                  ช่วงวัยที่รับสอน
                </span>
                <MultiSelectPills
                  idPrefix="music-school-teacher-ages"
                  options={AGE_GROUP_OPTIONS}
                  selected={selectedAgeGroups}
                  onChange={setSelectedAgeGroups}
                  disabled={busy}
                />
              </div>

              <div id="music-school-teacher-form-box-22" className="music-school-teacher-form__box-22">
                <span id="music-school-teacher-form-text-5" className="music-school-teacher-form__text-5 block text-xs lg:text-sm font-normal text-[#9a9cae]">
                  รูปแบบการสอน
                </span>
                <MultiSelectPills
                  idPrefix="music-school-teacher-formats"
                  options={CLASS_FORMAT_OPTIONS}
                  selected={selectedFormats}
                  onChange={setSelectedFormats}
                  disabled={busy}
                />
              </div>
            </div>

            <div id="music-school-teacher-form-box-23" className="music-school-teacher-form__box-23 grid gap-4 sm:grid-cols-2">
              <div id="music-school-teacher-form-box-24" className="music-school-teacher-form__box-24">
                <Label id="music-school-teacher-form-label-15" className="music-school-teacher-form__label-15 block text-[#9a9cae]">
                  การศึกษา
                </Label>
                <Textarea
                  id="music-school-teacher-form-textarea"
                  name="education"
                  rows={3}
                  maxLength={2000}
                  defaultValue={profile?.education}
                  placeholder="วุฒิการศึกษา / สถาบัน..."
                  className="music-school-teacher-form__textarea mt-1.5 min-h-0"
                />
              </div>

              <div id="music-school-teacher-form-box-25" className="music-school-teacher-form__box-25">
                <Label id="music-school-teacher-form-label-16" className="music-school-teacher-form__label-16 block text-[#9a9cae]">
                  ประสบการณ์สอน
                </Label>
                <Textarea
                  id="music-school-teacher-form-textarea-2"
                  name="experience"
                  rows={3}
                  maxLength={2000}
                  defaultValue={profile?.experience}
                  placeholder="ประสบการณ์การสอนและการแสดง..."
                  className="music-school-teacher-form__textarea-2 mt-1.5 min-h-0"
                />
              </div>
            </div>

            {/* Certificate Image Upload + Preview */}
            <div id="music-school-teacher-form-box-26" className="music-school-teacher-form__box-26 rounded-xl border border-[#1e2028] bg-[#16181f] p-4">
              <div id="music-school-teacher-form-box-27" className="music-school-teacher-form__box-27 flex flex-wrap items-center justify-between gap-2">
                <div id="music-school-teacher-form-box-28" className="music-school-teacher-form__box-28">
                  <p id="music-school-teacher-form-desc" className="music-school-teacher-form__desc text-xs lg:text-sm font-normal text-[#f5f5f5]">
                    รูปภาพใบรับรอง / เกียรติบัตร ({certificateImages.length}/20)
                  </p>
                  <p id="music-school-teacher-form-desc-2" className="music-school-teacher-form__desc-2 text-[11px] text-[#9a9cae]">
                    รองรับ JPG, PNG, WebP (ระบบแปลงและบีบอัดเป็น WebP ~50KB อัตโนมัติ)
                  </p>
                </div>

                <label
                  htmlFor="music-school-teacher-cert-upload"
                  id="music-school-teacher-form-label-17" className="music-school-teacher-form__label-17 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#1b84ff] px-3 py-1.5 text-xs lg:text-sm font-normal text-white transition hover:bg-[#156fd6]"
                >
                  <i id="music-school-teacher-form-icon-2" className="music-school-teacher-form__icon-2 ri-upload-2-line text-xs lg:text-sm" aria-hidden="true" />
                  {uploadingCert ? "กำลังอัปโหลด..." : "อัปโหลดรูปใบรับรอง"}
                  <input
                    id="music-school-teacher-cert-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploadingCert || busy}
                    onChange={handleCertificateUpload}
                    className="music-school-teacher-form__input-12 hidden"
                  />
                </label>
              </div>

              {certificateImages.length > 0 && (
                <div
                  id="music-school-teacher-cert-grid"
                  className="music-school-teacher-form__box-29 mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4"
                >
                  {certificateImages.map((relPath, idx) => {
                    const fullUrl = `${getApiBaseUrl()}/uploads/${relPath}`;
                    return (
                      <div
                        key={`${relPath}-${idx}`}
                        id={`music-school-teacher-form-box-30-${idx}`} className="music-school-teacher-form__box-30 group relative overflow-hidden rounded-lg border border-[#1e2028] bg-[#111217]"
                      >
                        <button
                          type="button"
                          onClick={() => setPreviewImgUrl(fullUrl)}
                          id={`music-school-teacher-form-btn-${idx}`} className="music-school-teacher-form__btn block aspect-[4/3] w-full overflow-hidden"
                          aria-label={`ดูรูปใบรับรองที่ ${idx + 1}`}
                        >
                          <img
                            src={fullUrl}
                            alt={`ใบรับรอง ${idx + 1}`}
                            id={`music-school-teacher-form-img-${idx}`} className="music-school-teacher-form__img h-full w-full object-cover transition group-hover:scale-105"
                          />
                        </button>
                        <Button
                          id={`music-school-teacher-form-btn-2-${idx}`}
                          type="button"
                          variant="destructive"
                          size="icon"
                          onClick={() =>
                            setCertificateImages((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          aria-label="ลบรูปใบรับรอง"
                          className="music-school-teacher-form__btn-2 absolute right-1.5 top-1.5 h-6 w-6 rounded-full shadow"
                        >
                          <i id={`music-school-teacher-form-icon-3-${idx}`} className="music-school-teacher-form__icon-3 ri-close-line" aria-hidden="true" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div id="music-school-teacher-form-box-31" className="music-school-teacher-form__box-31 mt-3">
                <Label id="music-school-teacher-form-label-18" className="music-school-teacher-form__label-18 block text-[#9a9cae]">
                  รายละเอียดใบรับรอง / ผลงานเพิ่มเติม
                </Label>
                <Textarea
                  id="music-school-teacher-form-textarea-3"
                  name="certifications"
                  rows={2}
                  maxLength={2000}
                  defaultValue={profile?.certifications}
                  placeholder="เช่น ABRSM Grade 8 Piano, รางวัลชนะเลิศ..."
                  className="music-school-teacher-form__textarea-3 mt-1.5 min-h-0"
                />
              </div>
            </div>

            <div id="music-school-teacher-form-box-32" className="music-school-teacher-form__box-32">
              <Label id="music-school-teacher-form-label-19" className="music-school-teacher-form__label-19 block text-[#9a9cae]">
                ประวัติแนะนำตัว (Bio)
              </Label>
              <Textarea
                id="music-school-teacher-form-textarea-4"
                name="bio"
                rows={3}
                maxLength={2000}
                defaultValue={profile?.bio}
                className="music-school-teacher-form__textarea-4 mt-1.5 min-h-0"
              />
            </div>
          </fieldset>
        </section>

        {/* 7. Employment & Internal Info */}
        <section id="music-school-teacher-form-section-7" className="music-school-teacher-form__section-7 rounded-xl border border-[#1e2028] bg-[#111217] p-5 sm:p-6">
          <h2 id="music-school-teacher-form-heading-7" className="music-school-teacher-form__heading-7 text-base font-normal text-[#f5f5f5]">
            7. เวลารับสอนและข้อมูลภายใน
          </h2>
          <fieldset
            disabled={busy}
            id="music-school-teacher-form-fieldset-6" className="music-school-teacher-form__fieldset-6 mt-4 grid gap-4 sm:grid-cols-2"
          >
            <div id="music-school-teacher-form-box-33" className="music-school-teacher-form__box-33">
              <Label
                id="music-school-teacher-form-label-20"
                htmlFor="music-school-teacher-employment-type"
                className="music-school-teacher-form__label-20 block text-[#9a9cae]"
              >
                ประเภทการจ้าง
              </Label>
              <select
                id="music-school-teacher-employment-type"
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value)}
                className={`music-school-teacher-form__select-2 ${INPUT_CLASS}`}
              >
                <option id="music-school-teacher-form-option-4" className="music-school-teacher-form__option-4" value="">เลือกประเภทการจ้าง</option>
                {employmentType &&
                  !(EMPLOYMENT_TYPE_OPTIONS as readonly string[]).includes(
                    employmentType
                  ) && (
                    <option id="music-school-teacher-form-option-5" className="music-school-teacher-form__option-5" value={employmentType}>{employmentType}</option>
                  )}
                {EMPLOYMENT_TYPE_OPTIONS.map((opt, _idx) => (
                  <option id={`music-school-teacher-form-option-6-${_idx}`} className="music-school-teacher-form__option-6" key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div id="music-school-teacher-form-box-34" className="music-school-teacher-form__box-34">
              <Label id="music-school-teacher-form-label-21" className="music-school-teacher-form__label-21 block text-[#9a9cae]">
                ผู้ประสานงาน
              </Label>
              <Input
                id="music-school-teacher-form-input-13"
                name="coordinator"
                type="text"
                defaultValue={profile?.coordinator}
                className="music-school-teacher-form__input-13 mt-1.5"
              />
            </div>

            <div id="music-school-teacher-form-box-35" className="music-school-teacher-form__box-35 sm:col-span-2">
              <Label id="music-school-teacher-form-label-22" className="music-school-teacher-form__label-22 block text-[#9a9cae]">
                วันและเวลาที่รับสอน
              </Label>
              <Textarea
                id="music-school-teacher-form-textarea-5"
                name="availability"
                rows={2}
                maxLength={2000}
                defaultValue={profile?.availability}
                placeholder="เช่น อังคาร–ศุกร์ 13:00–20:00, เสาร์–อาทิตย์ 09:00–18:00"
                className="music-school-teacher-form__textarea-5 mt-1.5 min-h-0"
              />
            </div>

            <div id="music-school-teacher-form-box-36" className="music-school-teacher-form__box-36 sm:col-span-2">
              <Label id="music-school-teacher-form-label-23" className="music-school-teacher-form__label-23 block text-[#9a9cae]">
                หมายเหตุภายใน
              </Label>
              <Textarea
                id="music-school-teacher-form-textarea-6"
                name="notes"
                rows={2}
                maxLength={2000}
                defaultValue={profile?.notes}
                className="music-school-teacher-form__textarea-6 mt-1.5 min-h-0"
              />
            </div>
          </fieldset>
        </section>

        {error && (
          <p
            role="alert"
            id="music-school-teacher-form-desc-3" className="music-school-teacher-form__desc-3 rounded-lg bg-[#f8285a]/15 px-4 py-3 text-xs lg:text-sm text-[#f8285a]"
          >
            {error}{" "}
            {loginRequired && (
              <Link href="/login" id="music-school-teacher-form-link-5" className="music-school-teacher-form__link-5 text-[#1b84ff] underline">
                เข้าสู่ระบบ
              </Link>
            )}
          </p>
        )}

        <div id="music-school-teacher-form-box-37" className="music-school-teacher-form__box-37 flex justify-end gap-2.5 pb-6">
          <Button
            id="music-school-teacher-cancel-wrap"
            variant="destructive"
            asChild
            className="music-school-teacher-form__cancel-wrap"
          >
            <Link
              id="music-school-teacher-cancel-btn"
              href={back}
              className="music-school-teacher-form__link-6"
            >
              ยกเลิก
            </Link>
          </Button>
          <Button
            id="music-school-teacher-submit-btn"
            type="submit"
            disabled={busy || uploadingCert}
            className="music-school-teacher-form__btn-3 gap-1.5 px-5"
          >
            <i id="music-school-teacher-form-icon-4" className="music-school-teacher-form__icon-4 ri-check-line" aria-hidden="true" />
            {busy ? "กำลังบันทึก…" : "บันทึกข้อมูล"}
          </Button>
        </div>
      </form>

      <Modal
        open={Boolean(previewImgUrl)}
        title="ตัวอย่างรูปใบรับรอง"
        maxWidthClass="max-w-3xl"
        onClose={() => setPreviewImgUrl(null)}
      >
        {previewImgUrl && (
          <div id="music-school-teacher-form-box-38" className="music-school-teacher-form__box-38 space-y-3">
            <img
              src={previewImgUrl}
              alt="ใบรับรองครูผู้สอน"
              id="music-school-teacher-form-img-2" className="music-school-teacher-form__img-2 max-h-[75vh] w-full rounded-lg object-contain"
            />
          </div>
        )}
      </Modal>
    </section>
  );
}
