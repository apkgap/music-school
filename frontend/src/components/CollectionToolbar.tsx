"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import SearchableSelect from "@/components/ui/SearchableSelect";

export type ViewMode = "grid" | "list";
export type GridColumnCount = 2 | 3 | 4;

export const GRID_COLS_CLASS: Record<GridColumnCount, string> = {
  2: "grid gap-4 grid-cols-1 md:grid-cols-2",
  3: "grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
};

export interface FilterConfig {
  id: string;
  value: string;
  allLabel: string;
  options: { value: string; label: string; sublabel?: string }[];
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
  onChange: (value: string) => void;
}

interface CollectionToolbarProps {
  idPrefix: string;
  searchQuery: string;
  searchPlaceholder: string;
  onSearchChange: (value: string) => void;
  filters?: FilterConfig[];
  sortValue?: string;
  sortOptions?: { value: string; label: string }[];
  onSortChange?: (value: string) => void;
  selectedCount?: number;
  onClearSelection?: () => void;
  onBulkDelete?: () => void;
  bulkDeleting?: boolean;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  gridColumns: GridColumnCount;
  onGridColumnsChange: (cols: GridColumnCount) => void;
}

const COLUMN_OPTIONS: GridColumnCount[] = [2, 3, 4];

export default function CollectionToolbar({
  idPrefix,
  searchQuery,
  searchPlaceholder,
  onSearchChange,
  filters = [],
  sortValue,
  sortOptions,
  onSortChange,
  selectedCount = 0,
  onClearSelection,
  onBulkDelete,
  bulkDeleting = false,
  hasActiveFilters,
  onResetFilters,
  viewMode,
  onViewModeChange,
  gridColumns,
  onGridColumnsChange,
}: CollectionToolbarProps) {
  return (
    <div
      id={`${idPrefix}-toolbar`}
      className="music-school-toolbar flex flex-col gap-3 rounded-xl border border-[#1e2028] bg-[#111217] p-3.5 xl:flex-row xl:items-center xl:justify-between"
    >
      <div id="music-school-collection-toolbar-box" className="music-school-toolbar__filters flex flex-1 flex-wrap items-center gap-2.5">
        <div id="music-school-collection-toolbar-box-2" className="music-school-toolbar__search relative w-full basis-full sm:w-auto sm:basis-auto sm:min-w-[220px] sm:flex-1 sm:max-w-xs">
          <i
            id="music-school-collection-toolbar-icon" className="music-school-collection-toolbar__icon ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs lg:text-sm text-[#6b6e7f]"
            aria-hidden="true"
          />
          <Input
            id={`${idPrefix}-search`}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="music-school-toolbar__search-input h-9 border-[#1e2028] bg-[#16181f] py-2 pl-9 pr-8 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f]"
          />
          {searchQuery && (
            <button
              id={`${idPrefix}-search-clear`}
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="ล้างคำค้นหา"
              className="music-school-collection-toolbar__btn absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6b6e7f] hover:text-[#f5f5f5]"
            >
              <i id="music-school-collection-toolbar-icon-2" className="music-school-collection-toolbar__icon-2 ri-close-line text-xs lg:text-sm" aria-hidden="true" />
            </button>
          )}
        </div>

        {filters.map((filter, _idx) =>
          filter.searchable ? (
            <SearchableSelect
              key={filter.id}
              id={`${idPrefix}-filter-${filter.id}`}
              value={filter.value}
              allValue="all"
              placeholder={filter.allLabel}
              searchPlaceholder={filter.searchPlaceholder}
              emptyText={filter.emptyText}
              options={filter.options}
              onChange={filter.onChange}
              className="min-w-[calc(50%-0.375rem)] flex-1 sm:min-w-0 sm:flex-none"
              triggerClassName="h-9 w-full sm:w-auto sm:min-w-[170px]"
            />
          ) : (
            <select
              key={filter.id}
              id={`${idPrefix}-filter-${filter.id}`}
              value={filter.value}
              onChange={(e) => filter.onChange(e.target.value)}
              className="music-school-toolbar__select h-9 min-w-[calc(50%-0.375rem)] flex-1 rounded-lg border border-[#1e2028] bg-[#16181f] px-3 text-xs lg:text-sm text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none sm:min-w-0 sm:flex-none"
            >
              <option id={`music-school-collection-toolbar-option-${_idx}`} className="music-school-collection-toolbar__option" value="all">{filter.allLabel}</option>
              {filter.options.map((opt, _idx1) => (
                <option id={`music-school-collection-toolbar-option-2-${_idx}-${_idx1}`} className="music-school-collection-toolbar__option-2" key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )
        )}

        {sortOptions && sortOptions.length > 0 && onSortChange && (
          <select
            id={`${idPrefix}-sort`}
            value={sortValue}
            onChange={(e) => onSortChange(e.target.value)}
            aria-label="เรียงลำดับ"
            className="music-school-toolbar__select h-9 min-w-[calc(50%-0.375rem)] flex-1 rounded-lg border border-[#1e2028] bg-[#16181f] px-3 text-xs lg:text-sm text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none sm:min-w-0 sm:flex-none"
          >
            {sortOptions.map((opt, _idx) => (
              <option id={`music-school-collection-toolbar-option-3-${_idx}`} className="music-school-collection-toolbar__option-3" key={opt.value} value={opt.value}>
                เรียง: {opt.label}
              </option>
            ))}
          </select>
        )}

        {selectedCount > 0 && onBulkDelete && (
          <div
            id={`${idPrefix}-bulk-actions`}
            className="music-school-collection-toolbar__box-3 inline-flex items-center gap-1.5 rounded-lg border border-[#f8285a]/30 bg-[#f8285a]/10 px-2.5 py-1"
          >
            <span id="music-school-collection-toolbar-text" className="music-school-collection-toolbar__text text-xs lg:text-sm font-normal text-[#f8285a]">
              เลือก {selectedCount} รายการ
            </span>
            <Button
              id={`${idPrefix}-bulk-delete-btn`}
              type="button"
              variant="destructive"
              size="sm"
              disabled={bulkDeleting}
              onClick={onBulkDelete}
              className="music-school-collection-toolbar__btn-2 h-7 px-2.5 text-xs lg:text-sm"
            >
              <i id="music-school-collection-toolbar-icon-3" className="music-school-collection-toolbar__icon-3 ri-delete-bin-line text-xs lg:text-sm" aria-hidden="true" />
              {bulkDeleting ? "กำลังลบ..." : "ลบที่เลือก"}
            </Button>
            {onClearSelection && (
              <button
                id={`${idPrefix}-bulk-clear-btn`}
                type="button"
                disabled={bulkDeleting}
                onClick={onClearSelection}
                className="music-school-collection-toolbar__btn-3 rounded-md px-1.5 py-1 text-xs lg:text-sm text-[#9a9cae] hover:text-[#f5f5f5]"
              >
                ล้าง
              </button>
            )}
          </div>
        )}

        {hasActiveFilters && (
          <Button
            id={`${idPrefix}-filter-reset`}
            type="button"
            variant="ghost"
            size="sm"
            onClick={onResetFilters}
            className="music-school-toolbar__reset-btn h-8 px-2.5 text-xs lg:text-sm text-[#9a9cae]"
          >
            <i id="music-school-collection-toolbar-icon-4" className="music-school-collection-toolbar__icon-4 ri-refresh-line text-xs lg:text-sm" aria-hidden="true" />
            รีเซ็ต
          </Button>
        )}
      </div>

      <div id="music-school-collection-toolbar-box-4" className="music-school-toolbar__layout-controls flex w-full flex-wrap items-center justify-between gap-2 border-t border-[#1e2028] pt-2.5 sm:w-auto sm:justify-end sm:border-t-0 sm:pt-0">
        {viewMode === "grid" && (
          <div
            id={`${idPrefix}-grid-columns`}
            className="music-school-toolbar__cols hidden items-center gap-0.5 rounded-lg bg-[#16181f] p-0.5 sm:inline-flex"
            title="จำนวนคอลัมน์ Grid"
          >
            <span id="music-school-collection-toolbar-text-2" className="music-school-collection-toolbar__text-2 px-2 text-xs lg:text-sm font-normal text-[#6b6e7f]">
              Cols
            </span>
            {COLUMN_OPTIONS.map((cols) => (
              <button
                key={cols}
                id={`${idPrefix}-cols-${cols}`}
                type="button"
                onClick={() => onGridColumnsChange(cols)}
                aria-pressed={gridColumns === cols}
                className={`music-school-toolbar__col-btn inline-flex h-7 min-w-7 items-center justify-center rounded-md px-2 text-xs lg:text-sm font-normal transition ${
                  gridColumns === cols
                    ? "bg-[#1b84ff] text-white"
                    : "text-[#9a9cae] hover:text-[#f5f5f5]"
                }`}
              >
                {cols}
              </button>
            ))}
          </div>
        )}

        <div
          id={`${idPrefix}-view-toggle`}
          className="music-school-toolbar__view-toggle grid w-full grid-cols-2 rounded-lg bg-[#16181f] p-0.5 sm:inline-flex sm:w-auto"
        >
          <button
            id={`${idPrefix}-view-grid`}
            type="button"
            onClick={() => onViewModeChange("grid")}
            aria-pressed={viewMode === "grid"}
            className={`music-school-toolbar__view-btn inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs lg:text-sm font-normal transition ${
              viewMode === "grid"
                ? "bg-[#1b84ff] text-white"
                : "text-[#9a9cae] hover:text-[#f5f5f5]"
            }`}
          >
            <i id="music-school-collection-toolbar-icon-5" className="music-school-collection-toolbar__icon-5 ri-layout-grid-line text-xs lg:text-sm" aria-hidden="true" />
            Grid
          </button>
          <button
            id={`${idPrefix}-view-list`}
            type="button"
            onClick={() => onViewModeChange("list")}
            aria-pressed={viewMode === "list"}
            className={`music-school-toolbar__view-btn inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs lg:text-sm font-normal transition ${
              viewMode === "list"
                ? "bg-[#1b84ff] text-white"
                : "text-[#9a9cae] hover:text-[#f5f5f5]"
            }`}
          >
            <i id="music-school-collection-toolbar-icon-6" className="music-school-collection-toolbar__icon-6 ri-list-check text-xs lg:text-sm" aria-hidden="true" />
            Row
          </button>
        </div>
      </div>
    </div>
  );
}
