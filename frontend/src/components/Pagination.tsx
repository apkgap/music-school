"use client";

interface PaginationProps {
  idPrefix: string;
  currentPage: number;
  totalItems: number;
  pageSize: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

function getVisiblePages(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 3) {
    const end = current === 3 ? 4 : 3;
    return [
      ...Array.from({ length: end }, (_, i) => i + 1),
      "ellipsis",
      total,
    ];
  }
  if (current >= total - 2) {
    const start = current === total - 2 ? total - 3 : total - 2;
    return [
      1,
      "ellipsis",
      ...Array.from({ length: total - start + 1 }, (_, i) => start + i),
    ];
  }
  return [1, "ellipsis", current - 1, current, current + 1, "ellipsis", total];
}

export default function Pagination({
  idPrefix,
  currentPage,
  totalItems,
  pageSize,
  pageSizeOptions = [6, 12, 24],
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, totalItems);
  const visiblePages = getVisiblePages(safePage, totalPages);

  return (
    <div
      id={`${idPrefix}-pagination`}
      className="music-school-pagination flex flex-col items-center justify-between gap-3 rounded-xl border border-[#1e2028] bg-[#111217] px-4 py-3 sm:flex-row"
    >
      <div id="music-school-pagination-summary" className="music-school-pagination__summary flex flex-wrap items-center gap-3 text-xs lg:text-sm text-[#9a9cae]">
        <p id={`${idPrefix}-pagination-info`} className="music-school-pagination__desc">
          แสดง{" "}
          <span id="music-school-pagination-text" className="music-school-pagination__text font-normal text-[#f5f5f5]">
            {startIdx}–{endIdx}
          </span>{" "}
          จาก{" "}
          <span id="music-school-pagination-text-2" className="music-school-pagination__text-2 font-normal text-[#f5f5f5]">{totalItems}</span>{" "}
          รายการ
        </p>

        {onPageSizeChange && (
          <label
            htmlFor={`${idPrefix}-page-size`}
            id="music-school-pagination-size-wrap" className="music-school-pagination__size-wrap inline-flex items-center gap-1.5"
          >
            <span id="music-school-pagination-text-3" className="music-school-pagination__text-3 text-[#6b6e7f]">ต่อหน้า</span>
            <select
              id={`${idPrefix}-page-size`}
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="music-school-pagination__size-select rounded-lg border border-[#1e2028] bg-[#16181f] px-2 py-1 text-xs lg:text-sm font-normal text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none"
            >
              {pageSizeOptions.map((opt, _idx) => (
                <option id={`music-school-pagination-option-${_idx}`} className="music-school-pagination__option" key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div
        id={`${idPrefix}-pagination-controls`}
        className="music-school-pagination__controls flex flex-wrap items-center gap-1"
      >
        <button
          id={`${idPrefix}-pagination-first`}
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(1)}
          aria-label="หน้าแรก"
          className="music-school-pagination__btn inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1e2028] bg-[#16181f] text-[#9a9cae] transition hover:text-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <i id="music-school-pagination-icon" className="music-school-pagination__icon ri-skip-back-mini-line text-base" aria-hidden="true" />
        </button>

        <button
          id={`${idPrefix}-pagination-prev`}
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="หน้าก่อนหน้า"
          className="music-school-pagination__btn inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1e2028] bg-[#16181f] text-[#9a9cae] transition hover:text-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <i id="music-school-pagination-icon-2" className="music-school-pagination__icon-2 ri-arrow-left-s-line text-base" aria-hidden="true" />
        </button>

        {visiblePages.map((item, idx) =>
          item === "ellipsis" ? (
            <span
              key={`ellipsis-${idx}`}
              id={`music-school-pagination-text-4-${idx}`} className="music-school-pagination__text-4 inline-flex h-8 min-w-7 items-center justify-center text-xs lg:text-sm text-[#6b6e7f]"
            >
              ...
            </span>
          ) : (
            <button
              key={item}
              id={`${idPrefix}-pagination-page-${item}`}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === safePage ? "page" : undefined}
              className={`music-school-pagination__page inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2.5 text-xs lg:text-sm font-normal transition ${
                item === safePage
                  ? "bg-[#1b84ff] text-white"
                  : "border border-[#1e2028] bg-[#16181f] text-[#9a9cae] hover:text-[#f5f5f5]"
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          id={`${idPrefix}-pagination-next`}
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="หน้าถัดไป"
          className="music-school-pagination__btn inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1e2028] bg-[#16181f] text-[#9a9cae] transition hover:text-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <i id="music-school-pagination-icon-3" className="music-school-pagination__icon-3 ri-arrow-right-s-line text-base" aria-hidden="true" />
        </button>

        <button
          id={`${idPrefix}-pagination-last`}
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(totalPages)}
          aria-label="หน้าสุดท้าย"
          className="music-school-pagination__btn inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1e2028] bg-[#16181f] text-[#9a9cae] transition hover:text-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <i
            id="music-school-pagination-icon-4" className="music-school-pagination__icon-4 ri-skip-forward-mini-line text-base"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
