"use client";

import { useState, type ChangeEvent } from "react";
import { uploadLessonImage } from "@/lib/api";

interface ImageUploaderProps {
  value?: string;
  onChange: (payload: { url: string; relativePath: string; sizeBytes?: number }) => void;
}

export default function ImageUploader({ value, onChange }: ImageUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(value ?? null);

  const handleSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const preview = URL.createObjectURL(file);
    setLocalPreview(preview);
    setNotice(null);
    setUploading(true);

    try {
      const res = await uploadLessonImage(file);
      if (res.data) {
        setLocalPreview(res.data.url);
        setNotice(
          `อัปโหลดและแปลงเป็น .webp แล้ว (${(res.data.size_bytes / 1024).toFixed(1)} KB)`
        );
        onChange({
          url: res.data.url,
          relativePath: res.data.relative_path,
          sizeBytes: res.data.size_bytes,
        });
      }
    } catch {
      // Fallback to local mock preview when Go backend isn't running
      setNotice("Backend ยังไม่เปิด — ใช้รูปตัวอย่างในเบราว์เซอร์แทนชั่วคราว");
      onChange({
        url: preview,
        relativePath: `mock/${file.name}`,
        sizeBytes: file.size,
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      id="music-school-image-uploader"
      className="music-school-image-uploader space-y-2.5"
    >
      <input
        id="music-school-image-uploader-input"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleSelect}
        disabled={uploading}
        className="music-school-image-uploader__input block w-full cursor-pointer rounded-lg bg-[#16181f] text-xs lg:text-sm text-[#9a9cae] file:mr-3 file:cursor-pointer file:border-0 file:bg-[#1b84ff] file:px-3 file:py-2 file:text-xs file:font-normal file:text-white hover:file:bg-[#156fd6] focus:outline-none focus:ring-1 focus:ring-[#1b84ff] disabled:opacity-50"
      />
      {uploading && (
        <p
          id="music-school-image-uploader-status"
          className="music-school-image-uploader__status flex items-center gap-1.5 text-xs lg:text-sm text-[#1b84ff]"
        >
          <i id="music-school-image-uploader-status-icon" className="music-school-image-uploader__status-icon ri-upload-cloud-2-line" />
          กำลังแปลงเป็น .webp...
        </p>
      )}
      {notice && (
        <p
          id="music-school-image-uploader-notice"
          className="music-school-image-uploader__notice text-xs lg:text-sm text-[#9a9cae]"
        >
          {notice}
        </p>
      )}
      {localPreview && (
        <div
          id="music-school-image-uploader-preview"
          className="music-school-image-uploader__preview rounded-lg bg-[#16181f] p-2"
        >
          <img
            id="music-school-image-uploader-img"
            src={localPreview}
            alt="Lesson attachment preview"
            className="music-school-image-uploader__img max-h-44 rounded-md object-contain"
          />
        </div>
      )}
    </div>
  );
}
