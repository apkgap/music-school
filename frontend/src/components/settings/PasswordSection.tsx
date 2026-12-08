"use client";

import { useState, type FormEvent } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword } from "@/lib/api";

export default function PasswordSection() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSuccess(null);

    if (!currentPassword) {
      setError("กรุณากรอกรหัสผ่านปัจจุบัน");
      return;
    }
    if (newPassword.length < 8) {
      setError("รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร");
      return;
    }
    if (newPassword === currentPassword) {
      setError("รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess("เปลี่ยนรหัสผ่านสำเร็จ");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "เปลี่ยนรหัสผ่านไม่สำเร็จ"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="music-school-settings-password"
      className="music-school-settings-password mx-auto max-w-xl space-y-4"
    >
      <Card
        id="music-school-settings-password-card"
        className="music-school-settings-password__card p-5"
      >
        <div
          id="music-school-settings-password-heading"
          className="music-school-settings-password__heading"
        >
          <h2
            id="music-school-settings-password-title"
            className="music-school-settings-password__title text-base font-normal text-[#f5f5f5]"
          >
            เปลี่ยนรหัสผ่านของฉัน
          </h2>
          <p
            id="music-school-settings-password-desc"
            className="music-school-settings-password__desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
          >
            รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร
          </p>
        </div>

        <form
          id="music-school-settings-password-form"
          onSubmit={handleSubmit}
          className="music-school-settings-password__form mt-4 space-y-4"
        >
          <div
            id="music-school-settings-password-current-field"
            className="music-school-settings-password__field"
          >
            <Label
              id="music-school-settings-password-current-label"
              htmlFor="music-school-settings-password-current-input"
              className="music-school-settings-password__label block text-[#9a9cae]"
            >
              รหัสผ่านปัจจุบัน
            </Label>
            <Input
              id="music-school-settings-password-current-input"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="music-school-settings-password__input mt-1.5 border-[#1e2028] bg-[#16181f]"
            />
          </div>

          <div
            id="music-school-settings-password-new-field"
            className="music-school-settings-password__field"
          >
            <Label
              id="music-school-settings-password-new-label"
              htmlFor="music-school-settings-password-new-input"
              className="music-school-settings-password__label-2 block text-[#9a9cae]"
            >
              รหัสผ่านใหม่
            </Label>
            <Input
              id="music-school-settings-password-new-input"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="อย่างน้อย 8 ตัวอักษร"
              className="music-school-settings-password__input-2 mt-1.5 border-[#1e2028] bg-[#16181f]"
            />
          </div>

          <div
            id="music-school-settings-password-confirm-field"
            className="music-school-settings-password__field"
          >
            <Label
              id="music-school-settings-password-confirm-label"
              htmlFor="music-school-settings-password-confirm-input"
              className="music-school-settings-password__label-3 block text-[#9a9cae]"
            >
              ยืนยันรหัสผ่านใหม่
            </Label>
            <Input
              id="music-school-settings-password-confirm-input"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="พิมพ์รหัสผ่านใหม่อีกครั้ง"
              className="music-school-settings-password__input-3 mt-1.5 border-[#1e2028] bg-[#16181f]"
            />
          </div>

          {error && (
            <p
              id="music-school-settings-password-error"
              role="alert"
              className="music-school-settings-password__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
            >
              {error}
            </p>
          )}
          {success && !error && (
            <p
              id="music-school-settings-password-success"
              role="status"
              className="music-school-settings-password__success rounded-lg bg-[#17c653]/15 px-3 py-2 text-xs lg:text-sm text-[#17c653]"
            >
              {success}
            </p>
          )}

          <div
            id="music-school-settings-password-actions"
            className="music-school-settings-password__actions flex justify-end border-t border-[#1e2028] pt-4"
          >
            <Button
              id="music-school-settings-password-submit-btn"
              type="submit"
              disabled={submitting}
              className="music-school-settings-password__submit-btn gap-1.5"
            >
              <i
                id="music-school-settings-password-submit-icon"
                className="music-school-settings-password__submit-icon ri-shield-check-line"
                aria-hidden="true"
              />
              {submitting ? "กำลังเปลี่ยนรหัสผ่าน..." : "เปลี่ยนรหัสผ่าน"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
