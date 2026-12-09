"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import PageSkeleton from "@/components/PageSkeleton";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  ApiRequestError,
  createPosition,
  deletePosition,
  fetchPositions,
  updatePosition,
} from "@/lib/api";
import type { Position } from "@/types/models";

export default function PositionsSection() {
  const { confirm } = useConfirm();
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Position | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadPositions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchPositions({ include_inactive: true });
      setPositions(
        [...items].sort((a, b) => a.name.localeCompare(b.name, "th"))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถโหลดรายการตำแหน่งได้"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPositions();
  }, [loadPositions]);

  const openCreateModal = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setIsActive(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (position: Position) => {
    setEditing(position);
    setName(position.name);
    setDescription(position.description ?? "");
    setIsActive(position.is_active);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!name.trim()) {
      setFormError("กรุณาระบุชื่อตำแหน่ง");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    const payload = {
      name: name.trim(),
      description: description.trim() || undefined,
      is_active: isActive,
    };
    try {
      if (editing) {
        await updatePosition(editing.id, payload);
      } else {
        await createPosition(payload);
      }
      setModalOpen(false);
      setEditing(null);
      await loadPositions();
    } catch (err) {
      const status = err instanceof ApiRequestError ? err.status : undefined;
      setFormError(
        status === 409
          ? "มีตำแหน่งชื่อนี้อยู่แล้ว กรุณาใช้ชื่ออื่น"
          : status === 400
            ? "กรุณาตรวจสอบชื่อและรายละเอียดตำแหน่งที่กรอก"
            : err instanceof Error
              ? err.message
              : "บันทึกตำแหน่งไม่สำเร็จ"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (position: Position) => {
    if (togglingId) return;
    const next = !position.is_active;
    setTogglingId(position.id);
    setError(null);
    setPositions((prev) =>
      prev.map((p) => (p.id === position.id ? { ...p, is_active: next } : p))
    );
    try {
      await updatePosition(position.id, {
        name: position.name,
        description: position.description || undefined,
        is_active: next,
      });
    } catch (err) {
      setPositions((prev) =>
        prev.map((p) =>
          p.id === position.id ? { ...p, is_active: position.is_active } : p
        )
      );
      const status = err instanceof ApiRequestError ? err.status : undefined;
      setError(
        status === 409
          ? "เปลี่ยนสถานะตำแหน่งไม่สำเร็จ — ตำแหน่งนี้กำลังถูกใช้งานอยู่"
          : err instanceof Error
            ? err.message
            : "เปลี่ยนสถานะตำแหน่งไม่สำเร็จ"
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (position: Position) => {
    const ok = await confirm({
      tone: "danger",
      title: "ลบตำแหน่ง",
      description: `ต้องการลบตำแหน่ง "${position.name}" ใช่หรือไม่?`,
      confirmText: "ลบ",
    });
    if (!ok || deletingId) return;
    setDeletingId(position.id);
    setError(null);
    try {
      await deletePosition(position.id);
      await loadPositions();
    } catch (err) {
      const status = err instanceof ApiRequestError ? err.status : undefined;
      setError(
        status === 409
          ? `ไม่สามารถลบตำแหน่ง "${position.name}" ได้ — มีพนักงานหรือสลิปเงินเดือนใช้อยู่ กรุณาปิดใช้งานแทน`
          : err instanceof Error
            ? err.message
            : "ลบตำแหน่งไม่สำเร็จ"
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (loading && positions.length === 0) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-payroll-position"
      className="music-school-payroll-position space-y-4"
    >
      <div
        id="music-school-payroll-position-header"
        className="music-school-payroll-position__header flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
      >
        <div
          id="music-school-payroll-position-intro"
          className="music-school-payroll-position__intro"
        >
          <div
            id="music-school-payroll-position-title-row"
            className="music-school-payroll-position__title-row flex items-center gap-2.5"
          >
            <h2
              id="music-school-payroll-position-title"
              className="music-school-payroll-position__title text-base font-normal text-[#f5f5f5]"
            >
              ตำแหน่งงาน
            </h2>
            <span
              id="music-school-payroll-position-count"
              className="music-school-payroll-position__count rounded-full border border-[#1b84ff]/25 bg-[#1b84ff]/15 px-2.5 py-0.5 text-xs font-normal text-[#1b84ff]"
            >
              {positions.length} ตำแหน่ง
            </span>
          </div>
          <p
            id="music-school-payroll-position-desc"
            className="music-school-payroll-position__desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
          >
            ตำแหน่งที่ใช้จำแนกพนักงานและอัตราเงินเดือนฐาน
          </p>
        </div>
        <Button
          id="music-school-payroll-position-add-btn"
          type="button"
          onClick={openCreateModal}
          className="music-school-payroll-position__add-btn h-9 shrink-0 gap-1.5"
        >
          <i
            id="music-school-payroll-position-add-icon"
            className="music-school-payroll-position__add-icon ri-add-line"
            aria-hidden="true"
          />
          เพิ่มตำแหน่ง
        </Button>
      </div>

      {error && (
        <p
          id="music-school-payroll-position-error"
          role="alert"
          className="music-school-payroll-position__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
        >
          {error}
        </p>
      )}

      {positions.length === 0 ? (
        <div
          id="music-school-payroll-position-empty"
          className="music-school-payroll-position__empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-12 text-center"
        >
          <i
            id="music-school-payroll-position-empty-icon"
            className="music-school-payroll-position__empty-icon ri-briefcase-4-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p
            id="music-school-payroll-position-empty-text"
            className="music-school-payroll-position__empty-text mt-2 text-xs font-normal text-[#f5f5f5] lg:text-sm"
          >
            ยังไม่มีตำแหน่งในระบบ — กดปุ่ม เพิ่มตำแหน่ง เพื่อเริ่มต้น
          </p>
        </div>
      ) : (
        <div
          id="music-school-payroll-position-table-wrap"
          className="music-school-payroll-position__table-wrap overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <Table
            id="music-school-payroll-position-table"
            className="music-school-payroll-position__table min-w-[720px] border-collapse"
          >
            <TableHeader
              id="music-school-payroll-position-thead"
              className="music-school-payroll-position__thead"
            >
              <TableRow
                id="music-school-payroll-position-head-row"
                className="music-school-payroll-position__head-row hover:bg-transparent"
              >
                <TableHead
                  id="music-school-payroll-position-th-name"
                  className="music-school-payroll-position__th py-3"
                >
                  ชื่อ
                </TableHead>
                <TableHead
                  id="music-school-payroll-position-th-desc"
                  className="music-school-payroll-position__th-2 py-3"
                >
                  รายละเอียด
                </TableHead>
                <TableHead
                  id="music-school-payroll-position-th-status"
                  className="music-school-payroll-position__th-3 py-3"
                >
                  สถานะ
                </TableHead>
                <TableHead
                  id="music-school-payroll-position-th-actions"
                  className="music-school-payroll-position__th-4 py-3 text-right"
                >
                  จัดการ
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              id="music-school-payroll-position-tbody"
              className="music-school-payroll-position__tbody"
            >
              {positions.map((position, _idx) => (
                <TableRow
                  key={position.id}
                  id={`music-school-payroll-position-row-${position.id}`}
                  className="music-school-payroll-position__row"
                >
                  <TableCell
                    id={`music-school-payroll-position-cell-name-${_idx}`}
                    className="music-school-payroll-position__cell whitespace-nowrap font-normal text-[#f5f5f5]"
                  >
                    {position.name}
                  </TableCell>
                  <TableCell
                    id={`music-school-payroll-position-cell-desc-${_idx}`}
                    className="music-school-payroll-position__cell-2 max-w-xs text-[#9a9cae]"
                  >
                    {position.description || "-"}
                  </TableCell>
                  <TableCell
                    id={`music-school-payroll-position-cell-status-${_idx}`}
                    className="music-school-payroll-position__cell-3 whitespace-nowrap"
                  >
                    <div
                      id={`music-school-payroll-position-status-row-${position.id}`}
                      className="music-school-payroll-position__status-row flex items-center gap-2"
                    >
                      <Switch
                        id={`music-school-payroll-position-toggle-${position.id}`}
                        checked={position.is_active}
                        disabled={togglingId === position.id}
                        onCheckedChange={() => void handleToggleActive(position)}
                        aria-label={
                          position.is_active
                            ? `ปิดใช้งานตำแหน่ง ${position.name}`
                            : `เปิดใช้งานตำแหน่ง ${position.name}`
                        }
                      />
                      <span
                        id={`music-school-payroll-position-status-text-${position.id}`}
                        className={`music-school-payroll-position__status-text min-w-[4.5rem] text-xs lg:text-sm ${
                          position.is_active ? "text-[#17c653]" : "text-[#6b6e7f]"
                        }`}
                      >
                        {position.is_active ? "ใช้งาน" : "ปิดใช้งาน"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell
                    id={`music-school-payroll-position-cell-actions-${_idx}`}
                    className="music-school-payroll-position__cell-4 whitespace-nowrap text-right"
                  >
                    <button
                      id={`music-school-payroll-position-edit-${position.id}`}
                      type="button"
                      onClick={() => openEditModal(position)}
                      className="music-school-payroll-position__edit-btn mr-2 rounded-md bg-[#64748b] px-2.5 py-1 text-xs font-normal text-white transition hover:bg-[#475569] lg:text-sm"
                    >
                      <i
                        id={`music-school-payroll-position-edit-icon-${position.id}`}
                        className="music-school-payroll-position__edit-icon ri-edit-line"
                        aria-hidden="true"
                      />{" "}
                      แก้ไข
                    </button>
                    <button
                      id={`music-school-payroll-position-delete-${position.id}`}
                      type="button"
                      disabled={deletingId === position.id}
                      onClick={() => void handleDelete(position)}
                      className="music-school-payroll-position__delete-btn rounded-md border border-[#f8285a]/40 px-2.5 py-1 text-xs font-normal text-[#f8285a] transition hover:bg-[#f8285a]/10 disabled:cursor-not-allowed disabled:opacity-50 lg:text-sm"
                    >
                      <i
                        id={`music-school-payroll-position-delete-icon-${position.id}`}
                        className="music-school-payroll-position__delete-icon ri-delete-bin-line"
                        aria-hidden="true"
                      />{" "}
                      {deletingId === position.id ? "กำลังลบ..." : "ลบ"}
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? "แก้ไขตำแหน่ง" : "เพิ่มตำแหน่งใหม่"}
        onClose={() => {
          if (!submitting) setModalOpen(false);
        }}
      >
        <form
          id="music-school-payroll-position-form"
          onSubmit={handleSubmit}
          className="music-school-payroll-position__form space-y-4"
        >
          <div
            id="music-school-payroll-position-form-name"
            className="music-school-payroll-position__form-field"
          >
            <Label
              id="music-school-payroll-position-form-name-label"
              htmlFor="music-school-payroll-position-form-name-input"
              className="music-school-payroll-position__form-label block text-[#9a9cae]"
            >
              ชื่อตำแหน่ง
            </Label>
            <Input
              id="music-school-payroll-position-form-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น พนักงานธุรการ, หัวหน้าฝ่ายดนตรี"
              className="music-school-payroll-position__form-input mt-1.5 border-[#1e2028] bg-[#16181f]"
            />
          </div>

          <div
            id="music-school-payroll-position-form-desc"
            className="music-school-payroll-position__form-field-2"
          >
            <Label
              id="music-school-payroll-position-form-desc-label"
              htmlFor="music-school-payroll-position-form-desc-textarea"
              className="music-school-payroll-position__form-label-2 block text-[#9a9cae]"
            >
              รายละเอียด (ไม่บังคับ)
            </Label>
            <Textarea
              id="music-school-payroll-position-form-desc-textarea"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="เช่น รับผิดชอบงานเอกสารหน้าสาขา และการนัดหมายคลาส"
              className="music-school-payroll-position__form-textarea mt-1.5 min-h-0 border-[#1e2028] bg-[#16181f]"
            />
          </div>

          <label
            id="music-school-payroll-position-form-active-label"
            htmlFor="music-school-payroll-position-form-active-input"
            className="music-school-payroll-position__form-active inline-flex items-center gap-2 text-xs text-[#f5f5f5] lg:text-sm"
          >
            <input
              id="music-school-payroll-position-form-active-input"
              name="is_active"
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="music-school-payroll-position__form-checkbox h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
            />
            เปิดใช้งานตำแหน่งนี้
          </label>

          {formError && (
            <p
              id="music-school-payroll-position-form-error"
              className="music-school-payroll-position__form-error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
            >
              {formError}
            </p>
          )}

          <div
            id="music-school-payroll-position-form-actions"
            className="music-school-payroll-position__form-actions flex justify-end gap-2 border-t border-[#1e2028] pt-4"
          >
            <Button
              id="music-school-payroll-position-form-cancel-btn"
              type="button"
              variant="destructive"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
              className="music-school-payroll-position__form-btn"
            >
              ยกเลิก
            </Button>
            <Button
              id="music-school-payroll-position-form-submit-btn"
              type="submit"
              disabled={submitting}
              className="music-school-payroll-position__form-btn-2 gap-1.5"
            >
              <i
                id="music-school-payroll-position-form-submit-icon"
                className="music-school-payroll-position__form-icon ri-check-line"
                aria-hidden="true"
              />
              {submitting ? "กำลังบันทึก..." : "บันทึก"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
