"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import PageSkeleton from "@/components/PageSkeleton";
import DatePicker from "@/components/ui/DatePicker";
import { useConfirm } from "@/components/ui/ConfirmDialog";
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
  createHoliday,
  deleteHoliday,
  fetchHolidays,
  updateHoliday,
} from "@/lib/api";
import type { Holiday } from "@/types/models";

interface HolidaysSectionProps {
  isAdmin: boolean;
}

const thaiDate = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

const formatHolidayDate = (dateText: string): string => {
  const parsed = new Date(`${dateText}T00:00:00+07:00`);
  return Number.isNaN(parsed.getTime()) ? dateText : thaiDate.format(parsed);
};

export default function HolidaysSection({ isAdmin }: HolidaysSectionProps) {
  const { confirm } = useConfirm();
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Holiday | null>(null);
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadHolidays = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchHolidays();
      setHolidays(
        [...items].sort((a, b) => a.holiday_date.localeCompare(b.holiday_date))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถโหลดรายการวันหยุดได้"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHolidays();
  }, [loadHolidays]);

  const openCreateModal = () => {
    setEditing(null);
    setDate("");
    setName("");
    setNote("");
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (holiday: Holiday) => {
    setEditing(holiday);
    setDate(holiday.holiday_date);
    setName(holiday.name);
    setNote(holiday.note ?? "");
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!date) {
      setFormError("กรุณาเลือกวันที่วันหยุด");
      return;
    }
    if (!name.trim()) {
      setFormError("กรุณาระบุชื่อวันหยุด");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    const payload = {
      holiday_date: date,
      name: name.trim(),
      note: note.trim() || undefined,
    };
    try {
      if (editing) {
        await updateHoliday(editing.id, payload);
      } else {
        await createHoliday(payload);
      }
      setModalOpen(false);
      setEditing(null);
      await loadHolidays();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "บันทึกวันหยุดไม่สำเร็จ"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (holiday: Holiday) => {
    const ok = await confirm({
      tone: "danger",
      title: "ลบวันหยุด",
      description: `ต้องการลบวันหยุด "${holiday.name}" (วันที่ ${formatHolidayDate(
        holiday.holiday_date
      )}) ใช่หรือไม่?`,
      confirmText: "ลบ",
    });
    if (!ok || deletingId) return;
    setDeletingId(holiday.id);
    try {
      await deleteHoliday(holiday.id);
      await loadHolidays();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ลบวันหยุดไม่สำเร็จ"
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (loading && holidays.length === 0) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-settings-holidays"
      className="music-school-settings-holidays space-y-4"
    >
      <div
        id="music-school-settings-holidays-header"
        className="music-school-settings-holidays__header flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
      >
        <div
          id="music-school-settings-holidays-intro"
          className="music-school-settings-holidays__intro"
        >
          <h2
            id="music-school-settings-holidays-title"
            className="music-school-settings-holidays__title text-base font-normal text-[#f5f5f5]"
          >
            วันหยุดของโรงเรียน
          </h2>
          <p
            id="music-school-settings-holidays-desc"
            className="music-school-settings-holidays__desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
          >
            รายการวันหยุดที่ใช้ยกเว้นการจัดตารางเรียน
            {isAdmin ? "" : " (ดูได้อย่างเดียว — เฉพาะผู้ดูแลระบบเท่านั้นที่แก้ไขได้)"}
          </p>
        </div>
        {isAdmin && (
          <Button
            id="music-school-settings-holidays-add-btn"
            type="button"
            onClick={openCreateModal}
            className="music-school-settings-holidays__add-btn h-9 gap-1.5"
          >
            <i
              id="music-school-settings-holidays-add-icon"
              className="music-school-settings-holidays__add-icon ri-add-line"
              aria-hidden="true"
            />
            เพิ่มวันหยุด
          </Button>
        )}
      </div>

      {error && (
        <p
          id="music-school-settings-holidays-error"
          role="alert"
          className="music-school-settings-holidays__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
        >
          {error}
        </p>
      )}

      {holidays.length === 0 ? (
        <div
          id="music-school-settings-holidays-empty"
          className="music-school-settings-holidays__empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-12 text-center"
        >
          <i
            id="music-school-settings-holidays-empty-icon"
            className="music-school-settings-holidays__empty-icon ri-calendar-event-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p
            id="music-school-settings-holidays-empty-text"
            className="music-school-settings-holidays__empty-text mt-2 text-xs font-normal text-[#f5f5f5] lg:text-sm"
          >
            ยังไม่มีวันหยุดในระบบ
          </p>
        </div>
      ) : (
        <div
          id="music-school-settings-holidays-table-wrap"
          className="music-school-settings-holidays__table-wrap overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <Table
            id="music-school-settings-holidays-table"
            className="music-school-settings-holidays__table min-w-[640px] border-collapse"
          >
            <TableHeader
              id="music-school-settings-holidays-thead"
              className="music-school-settings-holidays__thead"
            >
              <TableRow
                id="music-school-settings-holidays-head-row"
                className="music-school-settings-holidays__head-row hover:bg-transparent"
              >
                <TableHead
                  id="music-school-settings-holidays-th-date"
                  className="music-school-settings-holidays__th py-3"
                >
                  วันที่
                </TableHead>
                <TableHead
                  id="music-school-settings-holidays-th-name"
                  className="music-school-settings-holidays__th-2 py-3"
                >
                  ชื่อวันหยุด
                </TableHead>
                <TableHead
                  id="music-school-settings-holidays-th-note"
                  className="music-school-settings-holidays__th-3 py-3"
                >
                  บันทึกย่อ
                </TableHead>
                {isAdmin && (
                  <TableHead
                    id="music-school-settings-holidays-th-actions"
                    className="music-school-settings-holidays__th-4 py-3 text-right"
                  >
                    จัดการ
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody
              id="music-school-settings-holidays-tbody"
              className="music-school-settings-holidays__tbody"
            >
              {holidays.map((holiday, _idx) => (
                <TableRow
                  key={holiday.id}
                  id={`music-school-settings-holidays-row-${holiday.id}`}
                  className="music-school-settings-holidays__row"
                >
                  <TableCell
                    id={`music-school-settings-holidays-cell-date-${_idx}`}
                    className="music-school-settings-holidays__cell whitespace-nowrap text-[#f5f5f5]"
                  >
                    {formatHolidayDate(holiday.holiday_date)}
                  </TableCell>
                  <TableCell
                    id={`music-school-settings-holidays-cell-name-${_idx}`}
                    className="music-school-settings-holidays__cell-2 font-normal text-[#f5f5f5]"
                  >
                    {holiday.name}
                  </TableCell>
                  <TableCell
                    id={`music-school-settings-holidays-cell-note-${_idx}`}
                    className="music-school-settings-holidays__cell-3 max-w-xs text-[#9a9cae]"
                  >
                    {holiday.note || "-"}
                  </TableCell>
                  {isAdmin && (
                    <TableCell
                      id={`music-school-settings-holidays-cell-actions-${_idx}`}
                      className="music-school-settings-holidays__cell-4 whitespace-nowrap text-right"
                    >
                      <button
                        id={`music-school-settings-holidays-edit-${holiday.id}`}
                        type="button"
                        onClick={() => openEditModal(holiday)}
                        className="music-school-settings-holidays__edit-btn mr-2 rounded-md bg-[#64748b] px-2.5 py-1 text-xs font-normal text-white transition hover:bg-[#475569] lg:text-sm"
                      >
                        <i
                          id={`music-school-settings-holidays-edit-icon-${_idx}`}
                          className="music-school-settings-holidays__edit-icon ri-edit-line"
                          aria-hidden="true"
                        />{" "}
                        แก้ไข
                      </button>
                      <button
                        id={`music-school-settings-holidays-delete-${holiday.id}`}
                        type="button"
                        disabled={deletingId === holiday.id}
                        onClick={() => handleDelete(holiday)}
                        className="music-school-settings-holidays__delete-btn rounded-md border border-[#f8285a]/40 px-2.5 py-1 text-xs font-normal text-[#f8285a] transition hover:bg-[#f8285a]/10 disabled:cursor-not-allowed disabled:opacity-50 lg:text-sm"
                      >
                        <i
                          id={`music-school-settings-holidays-delete-icon-${_idx}`}
                          className="music-school-settings-holidays__delete-icon ri-delete-bin-line"
                          aria-hidden="true"
                        />{" "}
                        {deletingId === holiday.id ? "กำลังลบ..." : "ลบ"}
                      </button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? "แก้ไขวันหยุด" : "เพิ่มวันหยุดใหม่"}
        onClose={() => {
          if (!submitting) setModalOpen(false);
        }}
      >
        <form
          id="music-school-settings-holidays-form"
          onSubmit={handleSubmit}
          className="music-school-settings-holidays__form space-y-4"
        >
          <div
            id="music-school-settings-holidays-form-date"
            className="music-school-settings-holidays__form-field"
          >
            <Label
              id="music-school-settings-holidays-form-date-label"
              className="music-school-settings-holidays__form-label block text-[#9a9cae]"
            >
              วันที่หยุด
            </Label>
            <DatePicker
              id="music-school-settings-holidays-form-date-picker"
              value={date}
              onChange={setDate}
              allowClear
              placeholder="เลือกวันที่หยุด"
              className="music-school-settings-holidays__form-datepicker mt-1.5 w-full"
            />
          </div>

          <div
            id="music-school-settings-holidays-form-name"
            className="music-school-settings-holidays__form-field"
          >
            <Label
              id="music-school-settings-holidays-form-name-label"
              htmlFor="music-school-settings-holidays-form-name-input"
              className="music-school-settings-holidays__form-label-2 block text-[#9a9cae]"
            >
              ชื่อวันหยุด
            </Label>
            <Input
              id="music-school-settings-holidays-form-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น วันฉัตรมงคล, ปิดเทอมกลางปี"
              className="music-school-settings-holidays__form-input mt-1.5 border-[#1e2028] bg-[#16181f]"
            />
          </div>

          <div
            id="music-school-settings-holidays-form-note"
            className="music-school-settings-holidays__form-field"
          >
            <Label
              id="music-school-settings-holidays-form-note-label"
              htmlFor="music-school-settings-holidays-form-note-textarea"
              className="music-school-settings-holidays__form-label-3 block text-[#9a9cae]"
            >
              บันทึกย่อ
            </Label>
            <Textarea
              id="music-school-settings-holidays-form-note-textarea"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น งดเรียนทุกคลาส ปิดทำการเฉพาะหน้าสาขา"
              className="music-school-settings-holidays__form-textarea mt-1.5 min-h-0 border-[#1e2028] bg-[#16181f]"
            />
          </div>

          {formError && (
            <p
              id="music-school-settings-holidays-form-error"
              className="music-school-settings-holidays__form-error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
            >
              {formError}
            </p>
          )}

          <div
            id="music-school-settings-holidays-form-actions"
            className="music-school-settings-holidays__form-actions flex justify-end gap-2 border-t border-[#1e2028] pt-4"
          >
            <Button
              id="music-school-settings-holidays-form-cancel-btn"
              type="button"
              variant="destructive"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
              className="music-school-settings-holidays__form-btn"
            >
              ยกเลิก
            </Button>
            <Button
              id="music-school-settings-holidays-form-submit-btn"
              type="submit"
              disabled={submitting}
              className="music-school-settings-holidays__form-btn-2 gap-1.5"
            >
              <i
                id="music-school-settings-holidays-form-submit-icon"
                className="music-school-settings-holidays__form-icon ri-check-line"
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
