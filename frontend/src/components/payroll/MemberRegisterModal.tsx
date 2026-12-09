"use client";

import { useEffect, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import DatePicker from "@/components/ui/DatePicker";
import SearchableSelect from "@/components/ui/SearchableSelect";
import ThaiAddressFields, {
  type ThaiAddressValue,
} from "@/components/ui/ThaiAddressFields";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiRequestError, registerMember } from "@/lib/api";
import type {
  EmploymentType,
  MemberRegistrationPayload,
} from "@/types/models";

const ROLE_LABELS: Record<"staff" | "teacher" | "admin", string> = {
  staff: "พนักงาน",
  teacher: "ครู",
  admin: "ผู้ดูแลระบบ",
};

const GENDER_OPTIONS: {
  value: "" | "male" | "female" | "other";
  label: string;
}[] = [
  { value: "", label: "ไม่ระบุ" },
  { value: "male", label: "ชาย" },
  { value: "female", label: "หญิง" },
  { value: "other", label: "อื่น ๆ" },
];

const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
  full_time: "พนักงานประจำ",
  part_time: "พาร์ทไทม์",
  contract: "สัญญาจ้าง",
};

const INPUT_CLASS = "mt-1.5 border-[#1e2028] bg-[#16181f]";
const SELECT_CLASS =
  "mt-1.5 h-10 w-full rounded-lg border border-[#1e2028] bg-[#16181f] px-2.5 text-xs text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none lg:text-sm";
const LABEL_CLASS = "block text-[#9a9cae]";
const HINT_CLASS = "mt-1 text-[11px] lg:text-xs text-[#6b6e7f]";
const BOX_CLASS =
  "space-y-4 rounded-xl border border-[#1e2028] bg-[#111217] p-4";

type MemberRole = "staff" | "teacher" | "admin";
type MemberGender = "" | "male" | "female" | "other";

interface RegisterFormState {
  fullName: string;
  email: string;
  username: string;
  password: string;
  phone: string;
  role: MemberRole;
  nationalId: string;
  birthDate: string;
  gender: MemberGender;
  address: ThaiAddressValue;
  emergencyName: string;
  emergencyPhone: string;
  emergencyRelationship: string;
  positionId: string;
  hireDate: string;
  employmentType: EmploymentType;
  baseSalary: string;
  pvdRate: string;
  insured: boolean;
  bankName: string;
  bankAccount: string;
  notes: string;
  depSpouse: string;
  depChildren: string;
  depParents: string;
  allowHousing: string;
  allowInsurance: string;
  allowEducation: string;
  allowOther: string;
}

const emptyForm = (): RegisterFormState => ({
  fullName: "",
  email: "",
  username: "",
  password: "",
  phone: "",
  role: "staff",
  nationalId: "",
  birthDate: "",
  gender: "",
  address: {
    address: "",
    subdistrict: "",
    district: "",
    province: "",
    postalCode: "",
  },
  emergencyName: "",
  emergencyPhone: "",
  emergencyRelationship: "",
  positionId: "",
  hireDate: "",
  employmentType: "full_time",
  baseSalary: "",
  pvdRate: "0",
  insured: true,
  bankName: "",
  bankAccount: "",
  notes: "",
  depSpouse: "0",
  depChildren: "0",
  depParents: "0",
  allowHousing: "",
  allowInsurance: "",
  allowEducation: "",
  allowOther: "",
});

const isValidAmount = (text: string): boolean => {
  const trimmed = text.trim();
  if (trimmed === "") return true;
  const value = Number(trimmed);
  return Number.isFinite(value) && value >= 0;
};

interface MemberRegisterModalProps {
  open: boolean;
  onClose: () => void;
  positions: { value: string; label: string }[];
  onCreated: () => void | Promise<void>;
}

export default function MemberRegisterModal({
  open,
  onClose,
  positions,
  onCreated,
}: MemberRegisterModalProps) {
  const { notify } = useConfirm();
  const [form, setForm] = useState<RegisterFormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(emptyForm());
      setFormError(null);
      setSubmitting(false);
    }
  }, [open]);

  const update = <K extends keyof RegisterFormState>(
    key: K,
    value: RegisterFormState[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!form.fullName.trim()) {
      setFormError("กรุณาระบุชื่อ-นามสกุล");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      setFormError("กรุณาระบุอีเมลให้ถูกต้อง");
      return;
    }
    if (form.password.length < 8) {
      setFormError("รหัสผ่านต้องมีความยาวอย่างน้อย 8 ตัวอักษร");
      return;
    }
    if (form.nationalId && form.nationalId.length !== 13) {
      setFormError("เลขประจำตัวประชาชนต้องประกอบด้วยตัวเลข 13 หลัก");
      return;
    }
    if (!form.hireDate) {
      setFormError("กรุณาเลือกวันเริ่มงาน");
      return;
    }
    const salary = Number(form.baseSalary);
    if (
      form.baseSalary.trim() === "" ||
      Number.isNaN(salary) ||
      salary < 0
    ) {
      setFormError("เงินเดือนฐานต้องเป็นตัวเลขที่ไม่ติดลบ");
      return;
    }
    const pvd = Number(form.pvdRate.trim() === "" ? "0" : form.pvdRate);
    if (Number.isNaN(pvd) || (pvd !== 0 && (pvd < 2 || pvd > 15))) {
      setFormError("อัตรา PVD ต้องเป็น 0 หรือระหว่าง 2–15%");
      return;
    }
    const allowanceTexts = [
      form.depChildren,
      form.depParents,
      form.allowHousing,
      form.allowInsurance,
      form.allowEducation,
      form.allowOther,
    ];
    if (allowanceTexts.some((text) => !isValidAmount(text))) {
      setFormError("ค่าลดหย่อนทุกช่องต้องเป็นตัวเลขที่ไม่ติดลบ");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    const toAmount = (text: string): number | undefined => {
      const trimmed = text.trim();
      return trimmed === "" ? undefined : Number(trimmed);
    };
    const payload: MemberRegistrationPayload = {
      full_name: form.fullName.trim(),
      email: form.email.trim(),
      username: form.username.trim() || undefined,
      password: form.password,
      phone: form.phone.trim() || undefined,
      role: form.role,
      national_id: form.nationalId || undefined,
      birth_date: form.birthDate || undefined,
      gender: form.gender || undefined,
      address: form.address.address.trim() || undefined,
      subdistrict: form.address.subdistrict || undefined,
      district: form.address.district || undefined,
      province: form.address.province || undefined,
      postal_code: form.address.postalCode || undefined,
      emergency_name: form.emergencyName.trim() || undefined,
      emergency_phone: form.emergencyPhone.trim() || undefined,
      emergency_relationship: form.emergencyRelationship.trim() || undefined,
      position_id: form.positionId || undefined,
      hire_date: form.hireDate,
      employment_type: form.employmentType,
      base_salary: salary,
      pvd_rate: pvd,
      insured: form.insured,
      bank_name: form.bankName.trim() || undefined,
      bank_account: form.bankAccount.trim() || undefined,
      notes: form.notes.trim() || undefined,
      dep_spouse: toAmount(form.depSpouse),
      dep_children: toAmount(form.depChildren),
      dep_parents: toAmount(form.depParents),
      allow_housing: toAmount(form.allowHousing),
      allow_insurance: toAmount(form.allowInsurance),
      allow_education: toAmount(form.allowEducation),
      allow_other: toAmount(form.allowOther),
    };
    try {
      await registerMember(payload);
      await notify({
        tone: "success",
        title: "สมัครสมาชิกสำเร็จ",
        description: "สร้างบัญชีและข้อมูลการจ้างเรียบร้อย",
      });
      setForm(emptyForm());
      onClose();
      await onCreated();
    } catch (err) {
      const status = err instanceof ApiRequestError ? err.status : undefined;
      const message =
        err instanceof Error ? err.message : "สมัครสมาชิกไม่สำเร็จ";
      setFormError(
        status === 409 || (status === 400 && /อีเมล|email/i.test(message))
          ? "อีเมลนี้ถูกใช้งานแล้ว กรุณาใช้อีเมลอื่น"
          : message
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="สมัครสมาชิกบริษัท"
      onClose={() => {
        if (!submitting) onClose();
      }}
      maxWidthClass="max-w-3xl"
    >
      <form
        id="music-school-member-register"
        onSubmit={handleSubmit}
        className="music-school-member-register space-y-5"
      >
        <div
          id="music-school-member-register-account"
          className={`music-school-member-register__account ${BOX_CLASS}`}
        >
          <h3
            id="music-school-member-register-account-heading"
            className="music-school-member-register__section-heading text-sm font-normal text-[#1b84ff]"
          >
            บัญชีผู้ใช้
          </h3>
          <div
            id="music-school-member-register-account-grid"
            className="music-school-member-register__grid grid gap-4 sm:grid-cols-2"
          >
            <div
              id="music-school-member-register-account-name"
              className="music-school-member-register__account-name"
            >
              <Label
                id="music-school-member-register-account-name-label"
                htmlFor="music-school-member-register-account-name-input"
                className={LABEL_CLASS}
              >
                ชื่อ-นามสกุล *
              </Label>
              <Input
                id="music-school-member-register-account-name-input"
                type="text"
                required
                value={form.fullName}
                onChange={(e) => update("fullName", e.target.value)}
                placeholder="เช่น สมชาย ใจดี"
                className={`music-school-member-register__account-name-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-account-email"
              className="music-school-member-register__account-email"
            >
              <Label
                id="music-school-member-register-account-email-label"
                htmlFor="music-school-member-register-account-email-input"
                className={LABEL_CLASS}
              >
                อีเมล *
              </Label>
              <Input
                id="music-school-member-register-account-email-input"
                type="email"
                required
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                placeholder="เช่น somchai@company.co.th"
                className={`music-school-member-register__account-email-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-account-username"
              className="music-school-member-register__account-username"
            >
              <Label
                id="music-school-member-register-account-username-label"
                htmlFor="music-school-member-register-account-username-input"
                className={LABEL_CLASS}
              >
                ชื่อผู้ใช้ (ไม่บังคับ)
              </Label>
              <Input
                id="music-school-member-register-account-username-input"
                type="text"
                value={form.username}
                onChange={(e) => update("username", e.target.value)}
                placeholder="ถ้าเว้นว่างจะใช้ชื่อผู้ใช้จากอีเมล"
                className={`music-school-member-register__account-username-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-account-password"
              className="music-school-member-register__account-password"
            >
              <Label
                id="music-school-member-register-account-password-label"
                htmlFor="music-school-member-register-account-password-input"
                className={LABEL_CLASS}
              >
                รหัสผ่าน * (อย่างน้อย 8 ตัวอักษร)
              </Label>
              <Input
                id="music-school-member-register-account-password-input"
                type="password"
                required
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => update("password", e.target.value)}
                placeholder="อย่างน้อย 8 ตัวอักษร"
                className={`music-school-member-register__account-password-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-account-phone"
              className="music-school-member-register__account-phone"
            >
              <Label
                id="music-school-member-register-account-phone-label"
                htmlFor="music-school-member-register-account-phone-input"
                className={LABEL_CLASS}
              >
                เบอร์โทร (ไม่บังคับ)
              </Label>
              <Input
                id="music-school-member-register-account-phone-input"
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={(e) => update("phone", e.target.value)}
                placeholder="เช่น 081-234-5678"
                className={`music-school-member-register__account-phone-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-account-role"
              className="music-school-member-register__account-role"
            >
              <Label
                id="music-school-member-register-account-role-label"
                htmlFor="music-school-member-register-account-role-select"
                className={LABEL_CLASS}
              >
                สิทธิ์บทบาท
              </Label>
              <select
                id="music-school-member-register-account-role-select"
                value={form.role}
                onChange={(e) => update("role", e.target.value as MemberRole)}
                className={`music-school-member-register__account-role-select ${SELECT_CLASS}`}
              >
                {(Object.keys(ROLE_LABELS) as MemberRole[]).map((role) => (
                  <option
                    key={role}
                    id={`music-school-member-register-account-role-option-${role}`}
                    className="music-school-member-register__account-role-option"
                    value={role}
                  >
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
              <p
                id="music-school-member-register-account-role-hint"
                className={`music-school-member-register__account-role-hint ${HINT_CLASS}`}
              >
                พนักงานใช้ข้อมูลทั่วไป ครูใช้จัดการตารางสอนและนักเรียนของตนเอง
                ผู้ดูแลระบบใช้งานได้ทุกส่วนของระบบ
              </p>
            </div>
          </div>
        </div>

        <div
          id="music-school-member-register-personal"
          className={`music-school-member-register__personal ${BOX_CLASS}`}
        >
          <h3
            id="music-school-member-register-personal-heading"
            className="music-school-member-register__section-heading text-sm font-normal text-[#1b84ff]"
          >
            ข้อมูลส่วนตัว
          </h3>
          <div
            id="music-school-member-register-personal-grid"
            className="music-school-member-register__grid grid gap-4 sm:grid-cols-2"
          >
            <div
              id="music-school-member-register-personal-national-id"
              className="music-school-member-register__personal-national-id"
            >
              <Label
                id="music-school-member-register-personal-national-id-label"
                htmlFor="music-school-member-register-personal-national-id-input"
                className={LABEL_CLASS}
              >
                เลขประจำตัวประชาชน (13 หลัก)
              </Label>
              <Input
                id="music-school-member-register-personal-national-id-input"
                type="text"
                inputMode="numeric"
                maxLength={13}
                value={form.nationalId}
                onChange={(e) =>
                  update(
                    "nationalId",
                    e.target.value.replace(/[^0-9]/g, "").slice(0, 13)
                  )
                }
                placeholder="เช่น 1234567890123"
                className={`music-school-member-register__personal-national-id-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-personal-birth"
              className="music-school-member-register__personal-birth"
            >
              <Label
                id="music-school-member-register-personal-birth-label"
                className={LABEL_CLASS}
              >
                วันเกิด
              </Label>
              <DatePicker
                id="music-school-member-register-personal-birth-picker"
                value={form.birthDate}
                onChange={(val) => update("birthDate", val)}
                allowClear
                placeholder="เลือกวันเกิด"
                className="music-school-member-register__personal-birth-picker mt-1.5 w-full"
              />
            </div>
            <div
              id="music-school-member-register-personal-gender"
              className="music-school-member-register__personal-gender"
            >
              <Label
                id="music-school-member-register-personal-gender-label"
                htmlFor="music-school-member-register-personal-gender-select"
                className={LABEL_CLASS}
              >
                เพศ
              </Label>
              <select
                id="music-school-member-register-personal-gender-select"
                value={form.gender}
                onChange={(e) =>
                  update("gender", e.target.value as MemberGender)
                }
                className={`music-school-member-register__personal-gender-select ${SELECT_CLASS}`}
              >
                {GENDER_OPTIONS.map((option) => (
                  <option
                    key={option.value || "unset"}
                    id={`music-school-member-register-personal-gender-option-${
                      option.value || "unset"
                    }`}
                    className="music-school-member-register__personal-gender-option"
                    value={option.value}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <ThaiAddressFields
            idPrefix="music-school-member-register-personal-addr"
            value={form.address}
            onChange={(patch) =>
              setForm((prev) => ({
                ...prev,
                address: { ...prev.address, ...patch },
              }))
            }
          />
        </div>

        <div
          id="music-school-member-register-emergency"
          className={`music-school-member-register__emergency ${BOX_CLASS}`}
        >
          <h3
            id="music-school-member-register-emergency-heading"
            className="music-school-member-register__section-heading text-sm font-normal text-[#1b84ff]"
          >
            ผู้ติดต่อฉุกเฉิน
          </h3>
          <div
            id="music-school-member-register-emergency-grid"
            className="music-school-member-register__emergency-grid grid gap-4 sm:grid-cols-3"
          >
            <div
              id="music-school-member-register-emergency-name"
              className="music-school-member-register__emergency-name"
            >
              <Label
                id="music-school-member-register-emergency-name-label"
                htmlFor="music-school-member-register-emergency-name-input"
                className={LABEL_CLASS}
              >
                ชื่อผู้ติดต่อ
              </Label>
              <Input
                id="music-school-member-register-emergency-name-input"
                type="text"
                value={form.emergencyName}
                onChange={(e) => update("emergencyName", e.target.value)}
                placeholder="เช่น สมหญิง ใจดี"
                className={`music-school-member-register__emergency-name-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-emergency-phone"
              className="music-school-member-register__emergency-phone"
            >
              <Label
                id="music-school-member-register-emergency-phone-label"
                htmlFor="music-school-member-register-emergency-phone-input"
                className={LABEL_CLASS}
              >
                เบอร์โทร
              </Label>
              <Input
                id="music-school-member-register-emergency-phone-input"
                type="tel"
                inputMode="tel"
                value={form.emergencyPhone}
                onChange={(e) => update("emergencyPhone", e.target.value)}
                placeholder="เช่น 089-876-5432"
                className={`music-school-member-register__emergency-phone-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-emergency-relationship"
              className="music-school-member-register__emergency-relationship"
            >
              <Label
                id="music-school-member-register-emergency-relationship-label"
                htmlFor="music-school-member-register-emergency-relationship-input"
                className={LABEL_CLASS}
              >
                ความสัมพันธ์
              </Label>
              <Input
                id="music-school-member-register-emergency-relationship-input"
                type="text"
                value={form.emergencyRelationship}
                onChange={(e) =>
                  update("emergencyRelationship", e.target.value)
                }
                placeholder="เช่น ภรรยา, มารดา"
                className={`music-school-member-register__emergency-relationship-input ${INPUT_CLASS}`}
              />
            </div>
          </div>
        </div>

        <div
          id="music-school-member-register-employment"
          className={`music-school-member-register__employment ${BOX_CLASS}`}
        >
          <h3
            id="music-school-member-register-employment-heading"
            className="music-school-member-register__section-heading text-sm font-normal text-[#1b84ff]"
          >
            การจ้างงาน
          </h3>
          <div
            id="music-school-member-register-employment-position"
            className="music-school-member-register__employment-position"
          >
            <Label
              id="music-school-member-register-employment-position-label"
              className={LABEL_CLASS}
            >
              ตำแหน่ง (ไม่บังคับ)
            </Label>
            <SearchableSelect
              id="music-school-member-register-employment-position-select"
              value={form.positionId}
              options={positions}
              placeholder="ไม่ระบุตำแหน่ง"
              searchPlaceholder="ค้นหาตำแหน่ง..."
              emptyText="ไม่พบตำแหน่งที่ใช้งานอยู่"
              onChange={(val) => update("positionId", val)}
              triggerClassName="mt-1.5 w-full py-2 text-xs lg:text-sm"
            />
          </div>
          <div
            id="music-school-member-register-employment-grid"
            className="music-school-member-register__grid grid gap-4 sm:grid-cols-2"
          >
            <div
              id="music-school-member-register-employment-hire"
              className="music-school-member-register__employment-hire"
            >
              <Label
                id="music-school-member-register-employment-hire-label"
                className={LABEL_CLASS}
              >
                วันเริ่มงาน *
              </Label>
              <DatePicker
                id="music-school-member-register-employment-hire-picker"
                value={form.hireDate}
                onChange={(val) => update("hireDate", val)}
                placeholder="เลือกวันเริ่มงาน"
                className="music-school-member-register__employment-hire-picker mt-1.5 w-full"
              />
            </div>
            <div
              id="music-school-member-register-employment-type"
              className="music-school-member-register__employment-type"
            >
              <Label
                id="music-school-member-register-employment-type-label"
                htmlFor="music-school-member-register-employment-type-select"
                className={LABEL_CLASS}
              >
                ประเภทการจ้างงาน
              </Label>
              <select
                id="music-school-member-register-employment-type-select"
                value={form.employmentType}
                onChange={(e) =>
                  update("employmentType", e.target.value as EmploymentType)
                }
                className={`music-school-member-register__employment-type-select ${SELECT_CLASS}`}
              >
                {(Object.keys(EMPLOYMENT_LABELS) as EmploymentType[]).map(
                  (type) => (
                    <option
                      key={type}
                      id={`music-school-member-register-employment-type-option-${type}`}
                      className="music-school-member-register__employment-type-option"
                      value={type}
                    >
                      {EMPLOYMENT_LABELS[type]}
                    </option>
                  )
                )}
              </select>
            </div>
            <div
              id="music-school-member-register-employment-salary"
              className="music-school-member-register__employment-salary"
            >
              <Label
                id="music-school-member-register-employment-salary-label"
                htmlFor="music-school-member-register-employment-salary-input"
                className={LABEL_CLASS}
              >
                เงินเดือนฐาน * (บาท/เดือน)
              </Label>
              <Input
                id="music-school-member-register-employment-salary-input"
                type="number"
                min={0}
                step={100}
                required
                value={form.baseSalary}
                onChange={(e) => update("baseSalary", e.target.value)}
                placeholder="เช่น 18000"
                className={`music-school-member-register__employment-salary-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-employment-pvd"
              className="music-school-member-register__employment-pvd"
            >
              <Label
                id="music-school-member-register-employment-pvd-label"
                htmlFor="music-school-member-register-employment-pvd-input"
                className={LABEL_CLASS}
              >
                อัตรา PVD (%)
              </Label>
              <Input
                id="music-school-member-register-employment-pvd-input"
                type="number"
                min={0}
                max={15}
                step={1}
                value={form.pvdRate}
                onChange={(e) => update("pvdRate", e.target.value)}
                placeholder="0 หรือ 2–15"
                className={`music-school-member-register__employment-pvd-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-employment-bank-name"
              className="music-school-member-register__employment-bank-name"
            >
              <Label
                id="music-school-member-register-employment-bank-name-label"
                htmlFor="music-school-member-register-employment-bank-name-input"
                className={LABEL_CLASS}
              >
                ชื่อธนาคาร
              </Label>
              <Input
                id="music-school-member-register-employment-bank-name-input"
                type="text"
                value={form.bankName}
                onChange={(e) => update("bankName", e.target.value)}
                placeholder="เช่น กสิกรไทย"
                className={`music-school-member-register__employment-bank-name-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-employment-bank-account"
              className="music-school-member-register__employment-bank-account"
            >
              <Label
                id="music-school-member-register-employment-bank-account-label"
                htmlFor="music-school-member-register-employment-bank-account-input"
                className={LABEL_CLASS}
              >
                เลขบัญชีธนาคาร
              </Label>
              <Input
                id="music-school-member-register-employment-bank-account-input"
                type="text"
                inputMode="numeric"
                value={form.bankAccount}
                onChange={(e) => update("bankAccount", e.target.value)}
                placeholder="เช่น 123-4-56789-0"
                className={`music-school-member-register__employment-bank-account-input ${INPUT_CLASS}`}
              />
            </div>
          </div>
          <div
            id="music-school-member-register-employment-insured"
            className="music-school-member-register__employment-insured flex items-center gap-2.5"
          >
            <Switch
              id="music-school-member-register-employment-insured-switch"
              checked={form.insured}
              onCheckedChange={(checked) => update("insured", checked)}
              className="music-school-member-register__employment-insured-switch"
            />
            <span
              id="music-school-member-register-employment-insured-text"
              className="music-school-member-register__employment-insured-text text-xs text-[#f5f5f5] lg:text-sm"
            >
              ขึ้นทะเบียนประกันสังคม
            </span>
          </div>
          <div
            id="music-school-member-register-employment-notes"
            className="music-school-member-register__employment-notes"
          >
            <Label
              id="music-school-member-register-employment-notes-label"
              htmlFor="music-school-member-register-employment-notes-input"
              className={LABEL_CLASS}
            >
              หมายเหตุ (ไม่บังคับ)
            </Label>
            <Input
              id="music-school-member-register-employment-notes-input"
              type="text"
              value={form.notes}
              onChange={(e) => update("notes", e.target.value)}
              placeholder="เช่น เงื่อนไขการจ้างเพิ่มเติม"
              className={`music-school-member-register__employment-notes-input ${INPUT_CLASS}`}
            />
          </div>
        </div>

        <div
          id="music-school-member-register-allowance"
          className={`music-school-member-register__allowance ${BOX_CLASS}`}
        >
          <h3
            id="music-school-member-register-allowance-heading"
            className="music-school-member-register__section-heading text-sm font-normal text-[#1b84ff]"
          >
            ค่าลดหย่อน (แบบ ล.ย.01)
          </h3>
          <p
            id="music-school-member-register-allowance-helper"
            className={`music-school-member-register__allowance-helper ${HINT_CLASS}`}
          >
            ตัวเลขหักลดหย่อนต่อปี เป็นบาท/ปี (บุตรและบุพการีนับเป็นจำนวนคน)
          </p>
          <div
            id="music-school-member-register-allowance-grid"
            className="music-school-member-register__allowance-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div
              id="music-school-member-register-allowance-spouse"
              className="music-school-member-register__allowance-spouse"
            >
              <Label
                id="music-school-member-register-allowance-spouse-label"
                htmlFor="music-school-member-register-allowance-spouse-select"
                className={LABEL_CLASS}
              >
                คู่สมรส
              </Label>
              <select
                id="music-school-member-register-allowance-spouse-select"
                value={form.depSpouse}
                onChange={(e) => update("depSpouse", e.target.value)}
                className={`music-school-member-register__allowance-spouse-select ${SELECT_CLASS}`}
              >
                <option
                  id="music-school-member-register-allowance-spouse-option-0"
                  className="music-school-member-register__allowance-spouse-option"
                  value="0"
                >
                  0 — ไม่มี
                </option>
                <option
                  id="music-school-member-register-allowance-spouse-option-1"
                  className="music-school-member-register__allowance-spouse-option-2"
                  value="1"
                >
                  1 — มี
                </option>
              </select>
            </div>
            <div
              id="music-school-member-register-allowance-children"
              className="music-school-member-register__allowance-children"
            >
              <Label
                id="music-school-member-register-allowance-children-label"
                htmlFor="music-school-member-register-allowance-children-input"
                className={LABEL_CLASS}
              >
                บุตร (คน)
              </Label>
              <Input
                id="music-school-member-register-allowance-children-input"
                type="number"
                min={0}
                step={1}
                value={form.depChildren}
                onChange={(e) => update("depChildren", e.target.value)}
                placeholder="0"
                className={`music-school-member-register__allowance-children-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-allowance-parents"
              className="music-school-member-register__allowance-parents"
            >
              <Label
                id="music-school-member-register-allowance-parents-label"
                htmlFor="music-school-member-register-allowance-parents-input"
                className={LABEL_CLASS}
              >
                บุพการี (คน)
              </Label>
              <Input
                id="music-school-member-register-allowance-parents-input"
                type="number"
                min={0}
                step={1}
                value={form.depParents}
                onChange={(e) => update("depParents", e.target.value)}
                placeholder="0"
                className={`music-school-member-register__allowance-parents-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-allowance-housing"
              className="music-school-member-register__allowance-housing"
            >
              <Label
                id="music-school-member-register-allowance-housing-label"
                htmlFor="music-school-member-register-allowance-housing-input"
                className={LABEL_CLASS}
              >
                ดอกเบี้ยบ้าน (บาท/ปี)
              </Label>
              <Input
                id="music-school-member-register-allowance-housing-input"
                type="number"
                min={0}
                step={1000}
                value={form.allowHousing}
                onChange={(e) => update("allowHousing", e.target.value)}
                placeholder="0"
                className={`music-school-member-register__allowance-housing-input ${INPUT_CLASS}`}
              />
              <p
                id="music-school-member-register-allowance-housing-hint"
                className={`music-school-member-register__allowance-housing-hint ${HINT_CLASS}`}
              >
                หักได้ไม่เกิน ฿100,000/ปี
              </p>
            </div>
            <div
              id="music-school-member-register-allowance-insurance"
              className="music-school-member-register__allowance-insurance"
            >
              <Label
                id="music-school-member-register-allowance-insurance-label"
                htmlFor="music-school-member-register-allowance-insurance-input"
                className={LABEL_CLASS}
              >
                เบี้ยประกัน (บาท/ปี)
              </Label>
              <Input
                id="music-school-member-register-allowance-insurance-input"
                type="number"
                min={0}
                step={1000}
                value={form.allowInsurance}
                onChange={(e) => update("allowInsurance", e.target.value)}
                placeholder="0"
                className={`music-school-member-register__allowance-insurance-input ${INPUT_CLASS}`}
              />
              <p
                id="music-school-member-register-allowance-insurance-hint"
                className={`music-school-member-register__allowance-insurance-hint ${HINT_CLASS}`}
              >
                หักได้ไม่เกิน ฿100,000/ปี
              </p>
            </div>
            <div
              id="music-school-member-register-allowance-education"
              className="music-school-member-register__allowance-education"
            >
              <Label
                id="music-school-member-register-allowance-education-label"
                htmlFor="music-school-member-register-allowance-education-input"
                className={LABEL_CLASS}
              >
                ค่าการศึกษา (บาท/ปี)
              </Label>
              <Input
                id="music-school-member-register-allowance-education-input"
                type="number"
                min={0}
                step={1000}
                value={form.allowEducation}
                onChange={(e) => update("allowEducation", e.target.value)}
                placeholder="0"
                className={`music-school-member-register__allowance-education-input ${INPUT_CLASS}`}
              />
            </div>
            <div
              id="music-school-member-register-allowance-other"
              className="music-school-member-register__allowance-other"
            >
              <Label
                id="music-school-member-register-allowance-other-label"
                htmlFor="music-school-member-register-allowance-other-input"
                className={LABEL_CLASS}
              >
                อื่น ๆ (บาท/ปี)
              </Label>
              <Input
                id="music-school-member-register-allowance-other-input"
                type="number"
                min={0}
                step={1000}
                value={form.allowOther}
                onChange={(e) => update("allowOther", e.target.value)}
                placeholder="0"
                className={`music-school-member-register__allowance-other-input ${INPUT_CLASS}`}
              />
            </div>
          </div>
        </div>

        {formError && (
          <p
            id="music-school-member-register-form-error"
            role="alert"
            className="music-school-member-register__form-error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
          >
            {formError}
          </p>
        )}

        <div
          id="music-school-member-register-actions"
          className="music-school-member-register__actions flex justify-end gap-2 border-t border-[#1e2028] pt-4"
        >
          <Button
            id="music-school-member-register-cancel-btn"
            type="button"
            variant="destructive"
            disabled={submitting}
            onClick={onClose}
            className="music-school-member-register__cancel-btn"
          >
            ยกเลิก
          </Button>
          <Button
            id="music-school-member-register-submit-btn"
            type="submit"
            disabled={submitting}
            className="music-school-member-register__submit-btn gap-1.5"
          >
            <i
              id="music-school-member-register-submit-icon"
              className="music-school-member-register__submit-icon ri-user-add-line"
              aria-hidden="true"
            />
            {submitting ? "กำลังสมัครสมาชิก..." : "สมัครสมาชิก"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
