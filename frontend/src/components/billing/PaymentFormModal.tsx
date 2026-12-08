"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import DatePicker from "@/components/ui/DatePicker";
import SearchableSelect from "@/components/ui/SearchableSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fetchPackages, type CreatePaymentPayload } from "@/lib/api";
import type { Course, PaymentMethod, StudentPackage, User } from "@/types/models";

interface PaymentFormModalProps {
  open: boolean;
  students: User[];
  courses: Course[];
  onClose: () => void;
  onSubmit: (data: CreatePaymentPayload) => void | Promise<void>;
}

const METHOD_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "เงินสด" },
  { value: "transfer", label: "โอนธนาคาร" },
  { value: "card", label: "บัตรเครดิต / เดบิต" },
  { value: "other", label: "อื่น ๆ" },
];

const FIELD_SELECT_CLASS =
  "mt-1.5 w-full rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none";

export default function PaymentFormModal({
  open,
  students,
  courses,
  onClose,
  onSubmit,
}: PaymentFormModalProps) {
  const [studentId, setStudentId] = useState("");
  const [packageId, setPackageId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [description, setDescription] = useState("");
  const [paidAt, setPaidAt] = useState("");
  const [packages, setPackages] = useState<StudentPackage[]>([]);
  const [packagesLoading, setPackagesLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const packagesRequestRef = useRef(0);

  useEffect(() => {
    if (!open) return;
    setStudentId("");
    setPackageId("");
    setAmount("");
    setMethod("cash");
    setDescription("");
    setPaidAt("");
    setPackages([]);
    setSubmitting(false);
    setSubmitError(null);
  }, [open]);

  useEffect(() => {
    if (!open || !studentId) return;
    const request = ++packagesRequestRef.current;
    setPackagesLoading(true);
    fetchPackages({ student_id: studentId })
      .then((items) => {
        if (request !== packagesRequestRef.current) return;
        // Defensive filter: the backend may not honour student_id yet.
        setPackages(items.filter((pkg) => pkg.student_id === studentId));
      })
      .catch(() => {
        if (request === packagesRequestRef.current) setPackages([]);
      })
      .finally(() => {
        if (request === packagesRequestRef.current) setPackagesLoading(false);
      });
  }, [open, studentId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const numericAmount = Number(amount);
    if (!studentId) {
      setSubmitError("กรุณาเลือกนักเรียนที่ชำระเงิน");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setSubmitError("กรุณาระบุจำนวนเงินมากกว่า 0");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onSubmit({
        student_id: studentId,
        package_id: packageId || undefined,
        amount: numericAmount,
        method,
        description: description.trim() || undefined,
        paid_at: paidAt || undefined,
      });
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "บันทึกการชำระเงินไม่สำเร็จ"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} title="บันทึกการชำระเงิน" onClose={onClose}>
      <form
        id="music-school-payment-form"
        onSubmit={handleSubmit}
        className="music-school-payment-form space-y-4"
      >
        {submitError && (
          <div
            id="music-school-payment-form-error"
            className="music-school-payment-form__error rounded-lg bg-[#f8285a]/10 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
          >
            {submitError}
          </div>
        )}

        <div
          id="music-school-payment-form-student-field"
          className="music-school-payment-form__field"
        >
          <Label
            id="music-school-payment-form-student-label"
            className="music-school-payment-form__label block text-[#9a9cae]"
          >
            นักเรียนที่ชำระเงิน
          </Label>
          <div id="music-school-payment-form-student-wrap" className="music-school-payment-form__field mt-1.5">
            <SearchableSelect
              id="music-school-payment-form-student-select"
              value={studentId}
              options={students.map((st) => ({
                value: st.id,
                label: st.full_name,
                sublabel: st.email,
              }))}
              placeholder="เลือกนักเรียน"
              searchPlaceholder="ค้นหาชื่อนักเรียน..."
              emptyText="ไม่พบนักเรียนที่ตรงกับคำค้นหา"
              allValue=""
              allowClear={false}
              onChange={(val) => {
                setStudentId(val);
                setPackageId("");
              }}
              className="w-full"
              triggerClassName="w-full"
            />
          </div>
        </div>

        <div
          id="music-school-payment-form-package-field"
          className="music-school-payment-form__field"
        >
          <Label
            id="music-school-payment-form-package-label"
            htmlFor="music-school-payment-form-package-select"
            className="music-school-payment-form__label block text-[#9a9cae]"
          >
            แพ็กเกจที่เกี่ยวข้อง
            <span
              id="music-school-payment-form-package-optional"
              className="music-school-payment-form__text ml-1.5 text-[#6b6e7f]"
            >
              (ไม่บังคับ)
            </span>
          </Label>
          <select
            id="music-school-payment-form-package-select"
            className={`music-school-payment-form__select ${FIELD_SELECT_CLASS}`}
            value={packageId}
            onChange={(e) => setPackageId(e.target.value)}
            disabled={!studentId || packagesLoading}
          >
            <option
              id="music-school-payment-form-package-option-none"
              className="music-school-payment-form__option"
              value=""
            >
              {studentId
                ? packagesLoading
                  ? "กำลังโหลดแพ็กเกจ..."
                  : "ไม่ผูกกับแพ็กเกจ"
                : "เลือกนักเรียนก่อน"}
            </option>
            {packages.map((pkg) => {
              const course = courses.find((c) => c.id === pkg.course_id);
              const label = course?.title ?? "แพ็กเกจไม่ทราบคอร์ส";
              const suffix =
                pkg.status === "active"
                  ? `เหลือ ${pkg.remaining_sessions} ครั้ง`
                  : pkg.status;
              return (
                <option
                  key={pkg.id}
                  id={`music-school-payment-form-package-option-${pkg.id}`}
                  className="music-school-payment-form__option-2"
                  value={pkg.id}
                >
                  {label} ({course?.instrument ?? "ทั่วไป"}) — {suffix}
                </option>
              );
            })}
          </select>
        </div>

        <div
          id="music-school-payment-form-amount-row"
          className="music-school-payment-form__row grid gap-3 sm:grid-cols-2"
        >
          <div
            id="music-school-payment-form-amount-field"
            className="music-school-payment-form__field"
          >
            <Label
              id="music-school-payment-form-amount-label"
              htmlFor="music-school-payment-form-amount-input"
              className="music-school-payment-form__label block text-[#9a9cae]"
            >
              จำนวนเงิน (บาท)
            </Label>
            <Input
              id="music-school-payment-form-amount-input"
              type="number"
              min={1}
              step={1}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="เช่น 1,500"
              className="music-school-payment-form__input mt-1.5 border-[#1e2028] bg-[#16181f]"
            />
          </div>
          <div
            id="music-school-payment-form-method-field"
            className="music-school-payment-form__field"
          >
            <Label
              id="music-school-payment-form-method-label"
              htmlFor="music-school-payment-form-method-select"
              className="music-school-payment-form__label block text-[#9a9cae]"
            >
              วิธีชำระเงิน
            </Label>
            <select
              id="music-school-payment-form-method-select"
              className={`music-school-payment-form__select-2 ${FIELD_SELECT_CLASS}`}
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            >
              {METHOD_OPTIONS.map((opt, _idx) => (
                <option
                  key={opt.value}
                  id={`music-school-payment-form-method-option-${_idx}`}
                  className="music-school-payment-form__option-3"
                  value={opt.value}
                >
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          id="music-school-payment-form-date-field"
          className="music-school-payment-form__field"
        >
          <Label
            id="music-school-payment-form-date-label"
            className="music-school-payment-form__label block text-[#9a9cae]"
          >
            วันที่ชำระเงิน
            <span
              id="music-school-payment-form-date-optional"
              className="music-school-payment-form__text-2 ml-1.5 text-[#6b6e7f]"
            >
              (เว้นว่าง = วันนี้)
            </span>
          </Label>
          <DatePicker
            id="music-school-payment-form-date-picker"
            value={paidAt}
            onChange={setPaidAt}
            allowClear
            placeholder="เลือกวันที่ชำระเงิน"
            className="music-school-payment-form__datepicker mt-1.5 w-full"
          />
        </div>

        <div
          id="music-school-payment-form-desc-field"
          className="music-school-payment-form__field"
        >
          <Label
            id="music-school-payment-form-desc-label"
            htmlFor="music-school-payment-form-desc-textarea"
            className="music-school-payment-form__label block text-[#9a9cae]"
          >
            หมายเหตุ
          </Label>
          <Textarea
            id="music-school-payment-form-desc-textarea"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="เช่น ค่าเรียนเดือนพฤศจิกายน, ชำระผ่านบัญชีครูแอมป์"
            className="music-school-payment-form__textarea mt-1.5 min-h-0 border-[#1e2028] bg-[#16181f]"
          />
        </div>

        <div
          id="music-school-payment-form-actions"
          className="music-school-payment-form__actions flex justify-end gap-2 border-t border-[#1e2028] pt-4"
        >
          <Button
            id="music-school-payment-form-cancel-btn"
            type="button"
            variant="destructive"
            disabled={submitting}
            onClick={onClose}
            className="music-school-payment-form__btn"
          >
            ยกเลิก
          </Button>
          <Button
            id="music-school-payment-form-submit-btn"
            type="submit"
            disabled={submitting}
            className="music-school-payment-form__btn-2 gap-1.5"
          >
            <i
              id="music-school-payment-form-submit-icon"
              className="music-school-payment-form__icon ri-check-line"
              aria-hidden="true"
            />
            {submitting ? "กำลังบันทึก..." : "บันทึกการชำระเงิน"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
