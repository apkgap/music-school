"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiRequestError, fetchAuthUser, loginWithPassword } from "@/lib/api";
import { getLoginDestination } from "@/lib/auth";

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await loginWithPassword(identifier.trim(), password);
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

  return (
    <div
      id="music-school-login"
      className="music-school-login mx-auto max-w-md space-y-6 pt-8"
    >
      <Card id="music-school-login-box" className="music-school-login__box p-6">
        <h2 id="music-school-login-heading" className="music-school-login__heading text-xl font-normal text-[#f5f5f5]">เข้าสู่ระบบ</h2>
        <p id="music-school-login-desc" className="music-school-login__desc mt-1 text-xs lg:text-sm text-[#9a9cae]">
          เข้าสู่ระบบด้วยอีเมลหรือชื่อผู้ใช้ และรหัสผ่าน
        </p>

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

          {error && (
            <p role="alert" id="music-school-login-desc-2" className="music-school-login__desc-2 rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]">
              {error}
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
        </form>
      </Card>

    </div>
  );
}
