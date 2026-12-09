"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/Modal";
import { fetchSalaryHistory } from "@/lib/api";
import type { EmployeeProfile, SalaryChange } from "@/types/models";

const thaiDate = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

const thaiDateTime = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Bangkok",
});

const formatThaiDate = (dateText: string): string => {
  const parsed = new Date(`${dateText}T00:00:00+07:00`);
  return Number.isNaN(parsed.getTime()) ? dateText : thaiDate.format(parsed);
};

const formatThaiDateTime = (isoText: string): string => {
  const parsed = new Date(isoText);
  return Number.isNaN(parsed.getTime()) ? isoText : thaiDateTime.format(parsed);
};

const amountLabel = (amount: number): string =>
  `฿${amount.toLocaleString("th-TH")}`;

interface SalaryHistoryModalProps {
  open: boolean;
  employee: EmployeeProfile | null;
  onClose: () => void;
}

export default function SalaryHistoryModal({
  open,
  employee,
  onClose,
}: SalaryHistoryModalProps) {
  const [items, setItems] = useState<SalaryChange[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !employee) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setItems([]);
    fetchSalaryHistory(employee.user_id)
      .then((list) => {
        if (cancelled) return;
        setItems(
          [...list].sort((a, b) =>
            b.effective_from.localeCompare(a.effective_from)
          )
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "ไม่สามารถโหลดประวัติเงินเดือนได้"
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, employee]);

  return (
    <Modal
      open={open}
      title={`ประวัติเงินเดือน — ${employee?.full_name ?? ""}`}
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      <div
        id="music-school-salary-history"
        className="music-school-salary-history space-y-4"
      >
        <p
          id="music-school-salary-history-note"
          className="music-school-salary-history__note rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#9a9cae]"
        >
          แต่ละสลิปใช้เงินเดือนตามวันที่มีผลใน period นั้น
        </p>

        {loading && (
          <div
            id="music-school-salary-history-loading"
            className="music-school-salary-history__loading flex items-center justify-center gap-2 py-10 text-xs lg:text-sm text-[#9a9cae]"
          >
            <i
              id="music-school-salary-history-loading-icon"
              className="music-school-salary-history__loading-icon ri-loader-4-line animate-spin text-[#1b84ff]"
              aria-hidden="true"
            />
            กำลังโหลดประวัติเงินเดือน...
          </div>
        )}

        {!loading && error && (
          <p
            id="music-school-salary-history-error"
            role="alert"
            className="music-school-salary-history__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
          >
            {error}
          </p>
        )}

        {!loading && !error && items.length === 0 && (
          <div
            id="music-school-salary-history-empty"
            className="music-school-salary-history__empty flex flex-col items-center justify-center py-10 text-center"
          >
            <i
              id="music-school-salary-history-empty-icon"
              className="music-school-salary-history__empty-icon ri-history-line text-3xl text-[#6b6e7f]"
              aria-hidden="true"
            />
            <p
              id="music-school-salary-history-empty-text"
              className="music-school-salary-history__empty-text mt-2 text-xs lg:text-sm text-[#9a9cae]"
            >
              ยังไม่มีประวัติการเปลี่ยนแปลงเงินเดือน
            </p>
          </div>
        )}

        {!loading && !error && items.length > 0 && (
          <ul
            id="music-school-salary-history-list"
            className="music-school-salary-history__list space-y-0"
          >
            {items.map((item) => (
              <li
                key={item.id}
                id={`music-school-salary-history-item-${item.id}`}
                className="music-school-salary-history__item relative border-l border-[#1e2028] pb-5 pl-5 last:pb-0"
              >
                <span
                  id={`music-school-salary-history-dot-${item.id}`}
                  className="music-school-salary-history__dot absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#1b84ff]"
                />
                <div
                  id={`music-school-salary-history-head-${item.id}`}
                  className="music-school-salary-history__head flex items-baseline justify-between gap-3"
                >
                  <p
                    id={`music-school-salary-history-date-${item.id}`}
                    className="music-school-salary-history__date text-xs lg:text-sm text-[#f5f5f5]"
                  >
                    มีผลตั้งแต่ {formatThaiDate(item.effective_from)}
                  </p>
                  <p
                    id={`music-school-salary-history-amount-${item.id}`}
                    className="music-school-salary-history__amount whitespace-nowrap text-sm font-normal tabular-nums text-[#17c653]"
                  >
                    {amountLabel(item.base_salary)}
                  </p>
                </div>
                {item.reason && (
                  <p
                    id={`music-school-salary-history-reason-${item.id}`}
                    className="music-school-salary-history__reason mt-1 text-xs lg:text-sm text-[#9a9cae]"
                  >
                    {item.reason}
                  </p>
                )}
                <p
                  id={`music-school-salary-history-meta-${item.id}`}
                  className="music-school-salary-history__meta mt-1 text-[11px] lg:text-xs text-[#6b6e7f]"
                >
                  บันทึกโดย {item.changed_by_name ?? "ไม่ทราบผู้ใช้"} เมื่อ{" "}
                  {formatThaiDateTime(item.created_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
