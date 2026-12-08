"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ApiRequestError,
  completePasswordReset,
  fetchAuthUser,
  loginWithPassword,
  requestPasswordReset,
} from "@/lib/api";
import { getLoginDestination } from "@/lib/auth";

type AuthMode = "login" | "forgot" | "reset";

export default function LoginPage() {
  const [mode, setMode] = useState<AuthMode>("login");

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await loginWithPassword(identifier.trim(), password, remember);
      try {
        await fetchAuthUser();
      } catch (err) {
        if (err instanceof ApiRequestError && err.status === 401) {
          throw new Error("เบราว์เซอร์ไม่สามารถใช้คุกกี้เข้าสู่ระบบได้ กรุณาตรวจการตั้งค่าคุกกี้แล้วลองอีกครั้ง");
        }
        throw err;
      }
      window.location.replace(getLoginDestination());
    } catch (err) {
      setError(err instanceof ApiRequestError && err.status === 401
        ? err.message
        : err instanceof TypeError ? "เชื่อมต่อระบบเข้าสู่ระบบไม่สำเร็จ"
        : err instanceof Error ? err.message : "เข้าสู่ระบบไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const result = await requestPasswordReset(resetEmail.trim());
      if (result.reset_token) {
        setResetToken(result.reset_token);
        setMode("reset");
        setNotice("ระบบออกโทเคนรีเซ็ตรหัสผ่านให้แล้ว (โหมดพัฒนา) ตั้งรหัสผ่านใหม่ได้เลย");
      } else {
        setMode("reset");
        setNotice("หากพบบัญชีนี้ในระบบ ระบบได้ส่งช่องทางตั้งรหัสผ่านใหม่แล้ว กรุณากรอกรหัสโทเคนที่ได้รับ");
      }
    } catch (err) {
      setError(err instanceof TypeError ? "เชื่อมต่อระบบไม่สำเร็จ" : err instanceof Error ? err.message : "ขอรีเซ็ตรหัสผ่านไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setNotice(null);
    if (newPassword.length < 8) {
      setError("รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("รหัสผ่านใหม่และการยืนยันไม่ตรงกัน");
      return;
    }
    setSubmitting(true);
    try {
      await completePasswordReset(resetToken.trim(), newPassword);
      setMode("login");
      setPassword("");
      setResetToken("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice("ตั้งรหัสผ่านใหม่สำเร็จแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่");
    } catch (err) {
      setError(err instanceof TypeError ? "เชื่อมต่อระบบไม่สำเร็จ" : err instanceof Error ? err.message : "รีเซ็ตรหัสผ่านไม่สำเร็จ โทเคนอาจหมดอายุ");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="music-school-login"
      className="music-school-login mx-auto max-w-md space-y-6 pt-8"
    >
      <Card id="music-school-login-box" className="music-school-login__box p-6">
        <h2 id="music-school-login-heading" className="music-school-login__heading text-xl font-normal text-[#f5f5f5]">
          {mode === "login" ? "เข้าสู่ระบบ" : mode === "forgot" ? "ลืมรหัสผ่าน" : "ตั้งรหัสผ่านใหม่"}
        </h2>
        <p id="music-school-login-desc" className="music-school-login__desc mt-1 text-xs lg:text-sm text-[#9a9cae]">
          {mode === "login"
            ? "เข้าสู่ระบบด้วยอีเมลหรือชื่อผู้ใช้ และรหัสผ่าน"
            : mode === "forgot"
              ? "กรอกอีเมลของคุณเพื่อขอรหัสตั้งใหม่ (โทเคนมีอายุ 1 ชั่วโมง)"
              : "กรอกรหัสโทเคนที่ได้รับ แล้วตั้งรหัสผ่านใหม่ของคุณ"}
        </p>

        {mode === "login" && (
          <form onSubmit={handleSubmit} id="music-school-login-form" className="music-school-login__form mt-5 space-y-4">
            <div id="music-school-login-box-2" className="music-school-login__box-2">
              <Label
                htmlFor="music-school-login-identifier"
                id="music-school-login-label" className="music-school-login__label block text-[#9a9cae]"
              >
                อีเมลหรือชื่อผู้ใช้
              </Label>
              <Input
                id="music-school-login-identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                className="music-school-login__input mt-1.5 border-[#1e2028] bg-[#16181f]"
              />
            </div>

            <div id="music-school-login-box-3" className="music-school-login__box-3">
              <Label
                htmlFor="music-school-login-password"
                id="music-school-login-label-2" className="music-school-login__label-2 block text-[#9a9cae]"
              >
                รหัสผ่าน
              </Label>
              <Input
                id="music-school-login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="music-school-login__input-2 mt-1.5 border-[#1e2028] bg-[#16181f]"
              />
            </div>

            <label
              id="music-school-login-remember-label"
              htmlFor="music-school-login-remember"
              className="music-school-login__remember-label flex cursor-pointer items-center gap-2 text-xs text-[#9a9cae] lg:text-sm"
            >
              <input
                id="music-school-login-remember"
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="music-school-login__remember h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
              />
              จดจำบัญชีไว้ (ไม่ต้องล็อกอินใหม่ภายใน 30 วัน)
            </label>

            {error && (
              <p role="alert" id="music-school-login-desc-2" className="music-school-login__desc-2 rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]">
                {error}
              </p>
            )}
            {notice && (
              <p id="music-school-login-desc-3" className="music-school-login__desc-3 rounded-lg bg-[#22c55e]/15 px-3 py-2 text-xs lg:text-sm text-[#22c55e]">
                {notice}
              </p>
            )}

            <Button
              id="music-school-login-submit"
              type="submit"
              disabled={submitting}
              className="music-school-login__btn w-full py-2.5"
            >
              {submitting ? "กำลังตรวจสอบ..." : "เข้าสู่ระบบ"}
            </Button>

            <button
              type="button"
              id="music-school-login-forgot-toggle"
              onClick={() => {
                setMode("forgot");
                setResetEmail(identifier.includes("@") ? identifier : "");
                setError(null);
                setNotice(null);
              }}
              className="music-school-login__forgot-toggle block w-full text-center text-xs text-[#9a9cae] underline-offset-4 hover:text-[#1b84ff] hover:underline lg:text-sm"
            >
              ลืมรหัสผ่าน?
            </button>
          </form>
        )}

        {mode === "forgot" && (
          <form onSubmit={handleForgot} id="music-school-login-forgot-form" className="music-school-login__forgot-form mt-5 space-y-4">
            <div id="music-school-login-box-4" className="music-school-login__box-4">
              <Label
                htmlFor="music-school-login-forgot-email"
                id="music-school-login-label-3" className="music-school-login__label-3 block text-[#9a9cae]"
              >
                อีเมลของบัญชีคุณ
              </Label>
              <Input
                id="music-school-login-forgot-email"
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                autoComplete="email"
                className="music-school-login__input-3 mt-1.5 border-[#1e2028] bg-[#16181f]"
              />
            </div>

            {error && (
              <p role="alert" id="music-school-login-desc-4" className="music-school-login__desc-4 rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]">
                {error}
              </p>
            )}

            <Button
              id="music-school-login-forgot-submit"
              type="submit"
              disabled={submitting}
              className="music-school-login__btn-2 w-full py-2.5"
            >
              {submitting ? "กำลังส่งคำขอ..." : "ขอรหัสตั้งใหม่"}
            </Button>

            <button
              type="button"
              id="music-school-login-back-button"
              onClick={() => {
                setMode("login");
                setError(null);
                setNotice(null);
              }}
              className="music-school-login__back-button block w-full text-center text-xs text-[#9a9cae] underline-offset-4 hover:text-[#1b84ff] hover:underline lg:text-sm"
            >
              กลับไปเข้าสู่ระบบ
            </button>
          </form>
        )}

        {mode === "reset" && (
          <form onSubmit={handleReset} id="music-school-login-reset-form" className="music-school-login__reset-form mt-5 space-y-4">
            <div id="music-school-login-box-5" className="music-school-login__box-5">
              <Label
                htmlFor="music-school-login-reset-token"
                id="music-school-login-label-4" className="music-school-login__label-4 block text-[#9a9cae]"
              >
                รหัสโทเคนตั้งใหม่
              </Label>
              <Input
                id="music-school-login-reset-token"
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="รับจากอีเมลหรือระบบแจ้งเตือน"
                className="music-school-login__input-4 mt-1.5 border-[#1e2028] bg-[#16181f]"
              />
            </div>

            <div id="music-school-login-box-6" className="music-school-login__box-6">
              <Label
                htmlFor="music-school-login-reset-password"
                id="music-school-login-label-5" className="music-school-login__label-5 block text-[#9a9cae]"
              >
                รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)
              </Label>
              <Input
                id="music-school-login-reset-password"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                className="music-school-login__input-5 mt-1.5 border-[#1e2028] bg-[#16181f]"
              />
            </div>

            <div id="music-school-login-box-7" className="music-school-login__box-7">
              <Label
                htmlFor="music-school-login-reset-confirm"
                id="music-school-login-label-6" className="music-school-login__label-6 block text-[#9a9cae]"
              >
                ยืนยันรหัสผ่านใหม่
              </Label>
              <Input
                id="music-school-login-reset-confirm"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                className="music-school-login__input-6 mt-1.5 border-[#1e2028] bg-[#16181f]"
              />
            </div>

            {error && (
              <p role="alert" id="music-school-login-desc-5" className="music-school-login__desc-5 rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]">
                {error}
              </p>
            )}
            {notice && (
              <p id="music-school-login-desc-6" className="music-school-login__desc-6 rounded-lg bg-[#22c55e]/15 px-3 py-2 text-xs lg:text-sm text-[#22c55e]">
                {notice}
              </p>
            )}

            <Button
              id="music-school-login-reset-submit"
              type="submit"
              disabled={submitting}
              className="music-school-login__btn-3 w-full py-2.5"
            >
              {submitting ? "กำลังบันทึก..." : "ตั้งรหัสผ่านใหม่"}
            </Button>

            <button
              type="button"
              id="music-school-login-back-button-2"
              onClick={() => {
                setMode("login");
                setError(null);
                setNotice(null);
              }}
              className="music-school-login__back-button-2 block w-full text-center text-xs text-[#9a9cae] underline-offset-4 hover:text-[#1b84ff] hover:underline lg:text-sm"
            >
              กลับไปเข้าสู่ระบบ
            </button>
          </form>
        )}
      </Card>

    </div>
  );
}
