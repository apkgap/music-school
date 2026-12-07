"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { uploadLessonImage } from "@/lib/api";
import type { UploadResult } from "@/types/api";

export default function TestUploadPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
    setError(null);
    setResult(null);

    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedFile) {
      setError("กรุณาเลือกไฟล์รูปภาพก่อนอัปโหลด");
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const response = await uploadLessonImage(selectedFile);
      if (response.data) {
        setResult(response.data);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดระหว่างอัปโหลด"
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      id="music-school-test-upload"
      className="music-school-test-upload mx-auto max-w-3xl space-y-6"
    >
      <div
        id="music-school-test-upload-header"
        className="music-school-test-upload__header"
      >
        <h2
          id="music-school-test-upload-title"
          className="music-school-test-upload__title text-2xl font-normal text-[#f5f5f5]"
        >
          ทดสอบอัปโหลดรูปภาพ (.webp ~50KB)
        </h2>
        <p
          id="music-school-test-upload-subtitle"
          className="music-school-test-upload__subtitle mt-1 text-xs lg:text-sm text-[#9a9cae]"
        >
          ส่งไฟล์ไปยัง{" "}
          <code id="music-school-test-upload-endpoint" className="music-school-test-upload__endpoint rounded bg-[#16181f] px-1.5 py-0.5 text-xs lg:text-sm text-[#1b84ff]">
            POST /api/upload
          </code>{" "}
          ของ Go Backend เพื่อแปลงและบีบอัดเป็นไฟล์ .webp
        </p>
      </div>

      <form
        id="music-school-test-upload-form"
        onSubmit={handleSubmit}
        className="music-school-test-upload__form space-y-4 rounded-xl border border-[#1e2028] bg-[#111217] p-6"
      >
        <div id="music-school-test-upload-field" className="music-school-test-upload__field">
          <label
            id="music-school-test-upload-label"
            htmlFor="image-input"
            className="music-school-test-upload__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            เลือกรูปภาพ (JPEG, PNG, WebP)
          </label>
          <input
            id="image-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="music-school-test-upload__file-input mt-2 block w-full cursor-pointer rounded-lg bg-[#16181f] text-xs lg:text-sm text-[#9a9cae] transition hover:bg-[#1b1d26] focus:outline-none focus:ring-1 focus:ring-[#1b84ff] file:mr-4 file:cursor-pointer file:border-0 file:bg-[#1b84ff] file:px-4 file:py-2.5 file:text-sm file:font-normal file:text-white hover:file:bg-[#156fd6]"
          />
          {selectedFile && (
            <p
              id="music-school-test-upload-file-info"
              className="music-school-test-upload__file-info mt-2 text-xs lg:text-sm text-[#9a9cae]"
            >
              ไฟล์ต้นฉบับ:{" "}
              <span id="music-school-test-upload-file-name" className="music-school-test-upload__file-name text-[#f5f5f5]">
                {selectedFile.name}
              </span>{" "}
              ({(selectedFile.size / 1024).toFixed(2)} KB)
            </p>
          )}
        </div>

        {previewUrl && !result && (
          <div
            id="music-school-test-upload-preview"
            className="music-school-test-upload__preview rounded-lg bg-[#16181f] p-3"
          >
            <p id="music-school-test-upload-preview-label" className="music-school-test-upload__preview-label mb-2 text-xs lg:text-sm font-normal text-[#9a9cae]">
              ตัวอย่างก่อนอัปโหลด:
            </p>
            <img
              id="music-school-test-upload-preview-image"
              src={previewUrl}
              alt="Preview before upload"
              className="music-school-test-upload__preview-image max-h-64 rounded-md object-contain"
            />
          </div>
        )}

        {error && (
          <div
            id="music-school-test-upload-error"
            className="music-school-test-upload__error rounded-lg bg-[#f8285a]/10 px-4 py-3 text-xs lg:text-sm text-[#f8285a]"
          >
            {error}
          </div>
        )}

        <button
          id="music-school-test-upload-submit"
          type="submit"
          disabled={uploading || !selectedFile}
          className="music-school-test-upload__submit inline-flex items-center gap-2 rounded-lg bg-[#1b84ff] px-5 py-2.5 text-xs lg:text-sm font-normal text-white transition hover:bg-[#156fd6] disabled:cursor-not-allowed disabled:bg-[#26272f] disabled:text-[#6b6e7f]"
        >
          <i id="music-school-test-upload-submit-icon" className="music-school-test-upload__submit-icon ri-upload-cloud-2-line text-base" />
          {uploading ? "กำลังอัปโหลดและแปลงเป็น WebP..." : "อัปโหลดรูปภาพ"}
        </button>
      </form>

      {result && (
        <div
          id="music-school-test-upload-result"
          className="music-school-test-upload__result space-y-4 rounded-xl border border-[#1e2028] bg-[#111217] p-6"
        >
          <div id="music-school-test-upload-result-header" className="music-school-test-upload__result-header flex items-center justify-between">
            <h3
              id="music-school-test-upload-result-title"
              className="music-school-test-upload__result-title flex items-center gap-2 text-base font-normal text-[#1b84ff]"
            >
              <i id="music-school-test-upload-result-icon" className="music-school-test-upload__result-icon ri-checkbox-circle-line text-lg" />
              อัปโหลดและแปลงไฟล์สำเร็จ
            </h3>
            <span
              id="music-school-test-upload-result-size"
              className="music-school-test-upload__result-size rounded-full bg-[#1b84ff]/10 px-3 py-1 text-xs lg:text-sm font-normal text-[#1b84ff]"
            >
              {(result.size_bytes / 1024).toFixed(2)} KB
            </span>
          </div>

          <dl
            id="music-school-test-upload-meta"
            className="music-school-test-upload__meta grid gap-3 text-xs lg:text-sm sm:grid-cols-2"
          >
            <div id="music-school-test-upload-meta-item" className="music-school-test-upload__meta-item rounded-lg bg-[#16181f] p-3">
              <dt id="music-school-test-upload-meta-label" className="music-school-test-upload__meta-label text-xs lg:text-sm text-[#9a9cae]">
                Filename
              </dt>
              <dd
                id="music-school-test-upload-filename"
                className="music-school-test-upload__meta-value mt-1 font-mono text-xs lg:text-sm text-[#f5f5f5]"
              >
                {result.filename}
              </dd>
            </div>
            <div id="music-school-test-upload-meta-item-2" className="music-school-test-upload__meta-item rounded-lg bg-[#16181f] p-3">
              <dt id="music-school-test-upload-meta-label-2" className="music-school-test-upload__meta-label text-xs lg:text-sm text-[#9a9cae]">
                Relative Path
              </dt>
              <dd
                id="music-school-test-upload-relative-path"
                className="music-school-test-upload__meta-value mt-1 font-mono text-xs lg:text-sm text-[#f5f5f5]"
              >
                {result.relative_path}
              </dd>
            </div>
            <div id="music-school-test-upload-meta-item-3" className="music-school-test-upload__meta-item music-school-test-upload__meta-item--full rounded-lg bg-[#16181f] p-3 sm:col-span-2">
              <dt id="music-school-test-upload-meta-label-3" className="music-school-test-upload__meta-label text-xs lg:text-sm text-[#9a9cae]">
                Public URL
              </dt>
              <dd
                id="music-school-test-upload-url"
                className="music-school-test-upload__meta-value mt-1 break-all font-mono text-xs lg:text-sm text-[#1b84ff]"
              >
                <a
                  id="music-school-test-upload-url-link"
                  href={result.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="music-school-test-upload__url-link underline"
                >
                  {result.url}
                </a>
              </dd>
            </div>
          </dl>

          <div
            id="music-school-test-upload-output"
            className="music-school-test-upload__output rounded-lg bg-[#16181f] p-3"
          >
            <p id="music-school-test-upload-output-label" className="music-school-test-upload__output-label mb-2 text-xs lg:text-sm font-normal text-[#9a9cae]">
              รูปภาพ .webp ที่โหลดจาก Go Static Server:
            </p>
            <img
              id="music-school-test-upload-output-image"
              src={result.url}
              alt="Compressed WebP result"
              className="music-school-test-upload__output-image max-h-80 rounded-md object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
