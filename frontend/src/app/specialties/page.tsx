"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import CollectionToolbar, {
  GRID_COLS_CLASS,
} from "@/components/CollectionToolbar";
import Modal from "@/components/Modal";
import PageSkeleton from "@/components/PageSkeleton";
import Pagination from "@/components/Pagination";
import StatusBadge from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { useBulkSelection } from "@/hooks/useBulkSelection";
import { useCollectionPreferences } from "@/hooks/useCollectionPreferences";
import {
  createSpecialty,
  deleteSpecialty,
  fetchSpecialties,
  updateSpecialty,
} from "@/lib/api";
import { SPECIALTY_CATEGORY_OPTIONS } from "@/lib/form-options";
import type { SpecialtyItem } from "@/types/models";

const INPUT_CLASS =
  "mt-1.5 w-full rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] transition focus:border-[#1b84ff] focus:outline-none";

export default function SpecialtiesPage() {
  const [items, setItems] = useState<SpecialtyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SpecialtyItem | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(
    SPECIALTY_CATEGORY_OPTIONS[0]
  );
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    viewMode,
    gridColumns,
    pageSize,
    setViewMode,
    setGridColumns,
    setPageSize,
  } = useCollectionPreferences("specialties", {
    viewMode: "grid",
    gridColumns: 3,
    pageSize: 12,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("category_asc");
  const [currentPage, setCurrentPage] = useState(1);

  const loadSpecialties = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchSpecialties();
      setItems(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSpecialties();
  }, [loadSpecialties]);

  const categories = useMemo(
    () =>
      Array.from(
        new Set([
          ...SPECIALTY_CATEGORY_OPTIONS,
          ...items.map((sp) => sp.category),
        ])
      ),
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((sp) => {
      if (categoryFilter !== "all" && sp.category !== categoryFilter) {
        return false;
      }
      if (statusFilter === "active" && !sp.is_active) return false;
      if (statusFilter === "inactive" && sp.is_active) return false;
      if (q) {
        const hay = `${sp.name} ${sp.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "name_asc") return a.name.localeCompare(b.name, "th");
      if (sortBy === "name_desc") return b.name.localeCompare(a.name, "th");
      return (
        a.category.localeCompare(b.category, "th") ||
        a.name.localeCompare(b.name, "th")
      );
    });
  }, [items, searchQuery, categoryFilter, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, safePage, pageSize]);

  const bulk = useBulkSelection(paginatedItems.map((sp) => sp.id));

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    categoryFilter !== "all" ||
    statusFilter !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  const openCreateModal = () => {
    setEditing(null);
    setName("");
    setCategory(SPECIALTY_CATEGORY_OPTIONS[0]);
    setIsActive(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (sp: SpecialtyItem) => {
    setEditing(sp);
    setName(sp.name);
    setCategory(sp.category);
    setIsActive(sp.is_active);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const payload = {
        name: name.trim(),
        category: category.trim() || "ทั่วไป",
        is_active: isActive,
      };
      if (editing) {
        await updateSpecialty(editing.id, payload);
      } else {
        await createSpecialty(payload);
        setCurrentPage(1);
      }
      setModalOpen(false);
      setEditing(null);
      await loadSpecialties();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "ไม่สามารถบันทึกความถนัดได้"
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && items.length === 0) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-specialties"
      className="music-school-specialties mx-auto max-w-7xl space-y-5"
    >
      <div
        id="music-school-specialties-header"
        className="music-school-specialties__box flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div id="music-school-specialties-box-2" className="music-school-specialties__box-2">
          <div id="music-school-specialties-box-3" className="music-school-specialties__box-3 flex items-center gap-2.5">
            <h2
              id="music-school-specialties-title"
              className="music-school-specialties__heading text-2xl font-normal text-[#f5f5f5]"
            >
              ความถนัดดนตรี
            </h2>
            <span
              id="music-school-specialties-count"
              className="music-school-specialties__text inline-flex items-center gap-1 rounded-full border border-[#17c653]/25 bg-[#17c653]/15 px-2.5 py-0.5 text-xs lg:text-sm font-normal text-[#17c653]"
            >
              {filteredItems.length} วิชา
            </span>
          </div>
          <p id="music-school-specialties-desc" className="music-school-specialties__desc mt-1 text-xs lg:text-sm text-[#9a9cae]">
            จัดการรายชื่อเครื่องดนตรีและวิชาความถนัดสำหรับให้ครูเลือกตอนสร้างโปรไฟล์
          </p>
        </div>

        <Button
          id="music-school-specialties-add-btn"
          type="button"
          onClick={openCreateModal}
          className="music-school-specialties__btn"
        >
          <i id="music-school-specialties-icon" className="music-school-specialties__icon ri-add-line text-base" aria-hidden="true" />
          เพิ่มความถนัด
        </Button>
      </div>

      <CollectionToolbar
        idPrefix="music-school-specialties"
        searchQuery={searchQuery}
        searchPlaceholder="ค้นหาชื่อเครื่องดนตรี, วิชา, หมวดหมู่..."
        onSearchChange={(val) => {
          setSearchQuery(val);
          setCurrentPage(1);
        }}
        filters={[
          {
            id: "category",
            value: categoryFilter,
            allLabel: "ทุกหมวดหมู่",
            options: categories.map((c) => ({ value: c, label: c })),
            onChange: (val) => {
              setCategoryFilter(val);
              setCurrentPage(1);
            },
          },
          {
            id: "status",
            value: statusFilter,
            allLabel: "ทุกสถานะ",
            options: [
              { value: "active", label: "ใช้งานอยู่" },
              { value: "inactive", label: "ปิดใช้งาน" },
            ],
            onChange: (val) => {
              setStatusFilter(val);
              setCurrentPage(1);
            },
          },
        ]}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetFilters}
        sortValue={sortBy}
        sortOptions={[
          { value: "category_asc", label: "ตามหมวดหมู่" },
          { value: "name_asc", label: "ชื่อวิชา A-Z / ก-ฮ" },
          { value: "name_desc", label: "ชื่อวิชา Z-A / ฮ-ก" },
        ]}
        onSortChange={(val) => {
          setSortBy(val);
          setCurrentPage(1);
        }}
        selectedCount={bulk.selectedCount}
        onClearSelection={bulk.clearSelection}
        onBulkDelete={() =>
          bulk.runBulkDelete(deleteSpecialty, loadSpecialties)
        }
        bulkDeleting={bulk.bulkDeleting}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        gridColumns={gridColumns}
        onGridColumnsChange={setGridColumns}
      />

      {paginatedItems.length === 0 ? (
        <div
          id="music-school-specialties-empty"
          className="music-school-specialties__box-4 flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-specialties-icon-2" className="music-school-specialties__icon-2 ri-music-2-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p id="music-school-specialties-desc-2" className="music-school-specialties__desc-2 mt-2 text-xs lg:text-sm font-normal text-[#f5f5f5]">
            ไม่พบวิชาความถนัดที่ตรงกับเงื่อนไข
          </p>
        </div>
      ) : viewMode === "grid" ? (
        <div
          id="music-school-specialties-grid"
          className={`music-school-specialties__box-5 ${GRID_COLS_CLASS[gridColumns]}`}
        >
          {paginatedItems.map((sp, _idx) => (
            <div
              key={sp.id}
              id={`music-school-specialty-card-${sp.id}`}
              className="music-school-specialties__box-6 flex flex-col justify-between rounded-xl border border-[#1e2028] bg-[#111217] p-5"
            >
              <div id={`music-school-specialties-box-7-${_idx}`} className="music-school-specialties__box-7 flex items-start justify-between gap-2">
                <div id={`music-school-specialties-box-8-${_idx}`} className="music-school-specialties__box-8 flex items-center gap-3">
                  <input
                    type="checkbox"
                    aria-label={`เลือก ${sp.name}`}
                    checked={bulk.selectedSet.has(sp.id)}
                    onChange={() => bulk.toggleOne(sp.id)}
                    id={`music-school-specialties-input-${_idx}`} className="music-school-specialties__input h-4 w-4 shrink-0 rounded border-[#1e2028] accent-[#1b84ff]"
                  />
                  <span id={`music-school-specialties-text-2-${_idx}`} className="music-school-specialties__text-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1b84ff]/10 text-[#1b84ff]">
                    <i id={`music-school-specialties-icon-3-${_idx}`} className="music-school-specialties__icon-3 ri-music-2-line text-lg" />
                  </span>
                  <div id={`music-school-specialties-box-9-${_idx}`} className="music-school-specialties__box-9 min-w-0">
                    <h3 id={`music-school-specialties-subheading-${_idx}`} className="music-school-specialties__subheading truncate text-xs lg:text-sm font-normal text-[#f5f5f5]">
                      {sp.name}
                    </h3>
                    <p id={`music-school-specialties-desc-3-${_idx}`} className="music-school-specialties__desc-3 text-xs lg:text-sm text-[#9a9cae]">{sp.category}</p>
                  </div>
                </div>
                <StatusBadge
                  id={`music-school-specialty-card-status-${sp.id}`}
                  value={sp.is_active ? "active" : "inactive"}
                />
              </div>

              <div id={`music-school-specialties-box-10-${_idx}`} className="music-school-specialties__box-10 mt-4 flex justify-end border-t border-[#1e2028] pt-3">
                <button
                  id={`music-school-specialty-card-edit-${sp.id}`}
                  type="button"
                  onClick={() => openEditModal(sp)}
                  className="music-school-specialties__btn-2 inline-flex items-center gap-1 rounded-md bg-[#64748b] px-2.5 py-1 text-xs lg:text-sm font-normal text-white transition hover:bg-[#475569]"
                >
                  <i id={`music-school-specialties-icon-4-${_idx}`} className="music-school-specialties__icon-4 ri-edit-line" />
                  แก้ไข
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div
          id="music-school-specialties-table-wrap"
          className="music-school-specialties__box-11 overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <table id="music-school-specialties-table" className="music-school-specialties__table w-full min-w-[600px] border-collapse text-left text-xs lg:text-sm">
            <thead id="music-school-specialties-thead" className="music-school-specialties__thead border-b border-[#1e2028] bg-[#16181f] text-xs lg:text-sm font-normal uppercase tracking-wide text-[#9a9cae]">
              <tr id="music-school-specialties-row" className="music-school-specialties__row">
                <th id="music-school-specialties-th" className="music-school-specialties__th w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="เลือกทั้งหมดในหน้านี้"
                    checked={bulk.allVisibleSelected}
                    onChange={bulk.toggleAllVisible}
                    id="music-school-specialties-input-2" className="music-school-specialties__input-2 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                  />
                </th>
                <th id="music-school-specialties-th-2" className="music-school-specialties__th-2 px-4 py-3">ชื่อเครื่องดนตรี / วิชาความถนัด</th>
                <th id="music-school-specialties-th-3" className="music-school-specialties__th-3 px-4 py-3">หมวดหมู่</th>
                <th id="music-school-specialties-th-4" className="music-school-specialties__th-4 px-4 py-3">สถานะ</th>
                <th id="music-school-specialties-th-5" className="music-school-specialties__th-5 px-4 py-3 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody id="music-school-specialties-tbody" className="music-school-specialties__tbody divide-y divide-[#1e2028]">
              {paginatedItems.map((sp, _idx) => (
                <tr
                  key={sp.id}
                  id={`music-school-specialty-row-${sp.id}`}
                  className="music-school-specialties__row-2 transition hover:bg-[#16181f]/50"
                >
                  <td id={`music-school-specialties-cell-${_idx}`} className="music-school-specialties__cell px-4 py-3.5">
                    <input
                      type="checkbox"
                      aria-label={`เลือก ${sp.name}`}
                      checked={bulk.selectedSet.has(sp.id)}
                      onChange={() => bulk.toggleOne(sp.id)}
                      id={`music-school-specialties-input-3-${_idx}`} className="music-school-specialties__input-3 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                    />
                  </td>
                  <td id={`music-school-specialties-cell-2-${_idx}`} className="music-school-specialties__cell-2 px-4 py-3.5 font-normal text-[#f5f5f5]">
                    {sp.name}
                  </td>
                  <td id={`music-school-specialties-cell-3-${_idx}`} className="music-school-specialties__cell-3 px-4 py-3.5 text-[#9a9cae]">{sp.category}</td>
                  <td id={`music-school-specialties-cell-4-${_idx}`} className="music-school-specialties__cell-4 px-4 py-3.5">
                    <StatusBadge
                      id={`music-school-specialty-row-status-${sp.id}`}
                      value={sp.is_active ? "active" : "inactive"}
                    />
                  </td>
                  <td id={`music-school-specialties-cell-5-${_idx}`} className="music-school-specialties__cell-5 px-4 py-3.5 text-right">
                    <Button
                      id={`music-school-specialty-row-edit-${sp.id}`}
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => openEditModal(sp)}
                      className="music-school-specialties__btn-3 h-7 bg-[#64748b] px-2.5 text-white hover:bg-[#475569]"
                    >
                      <i id={`music-school-specialties-icon-5-${_idx}`} className="music-school-specialties__icon-5 ri-edit-line" />
                      แก้ไข
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination
        idPrefix="music-school-specialties"
        currentPage={safePage}
        totalItems={filteredItems.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setCurrentPage(1);
        }}
      />

      <Modal
        open={modalOpen}
        title={editing ? "แก้ไขวิชาความถนัด" : "เพิ่มวิชาความถนัดใหม่"}
        onClose={() => {
          if (!submitting) setModalOpen(false);
        }}
      >
        <form
          id="music-school-specialty-form"
          onSubmit={handleSubmit}
          className="music-school-specialties__form space-y-4"
        >
          <div id="music-school-specialties-box-12" className="music-school-specialties__box-12">
            <label
              htmlFor="music-school-specialty-name-input"
              id="music-school-specialties-label" className="music-school-specialties__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              ชื่อเครื่องดนตรี / วิชาความถนัด *
            </label>
            <input
              id="music-school-specialty-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น Harp, Guzheng, DJ & Electronic"
              className={`music-school-specialties__input-4 ${INPUT_CLASS}`}
            />
          </div>

          <div id="music-school-specialties-box-13" className="music-school-specialties__box-13">
            <label
              htmlFor="music-school-specialty-category-select"
              id="music-school-specialties-label-2" className="music-school-specialties__label-2 block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              หมวดหมู่
            </label>
            <select
              id="music-school-specialty-category-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={`music-school-specialties__select ${INPUT_CLASS}`}
            >
              {categories.map((cat, _idx) => (
                <option id={`music-school-specialties-option-${_idx}`} className="music-school-specialties__option" key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <label id="music-school-specialties-label-3" className="music-school-specialties__label-3 inline-flex items-center gap-2 text-xs lg:text-sm text-[#f5f5f5]">
            <input
              id="music-school-specialty-active-checkbox"
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="music-school-specialties__input-5 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
            />
            เปิดใช้งานวิชานี้
          </label>

          {formError && (
            <p id="music-school-specialties-desc-4" className="music-school-specialties__desc-4 rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]">
              {formError}
            </p>
          )}

          <div id="music-school-specialties-box-14" className="music-school-specialties__box-14 flex justify-end gap-2 border-t border-[#1e2028] pt-4">
            <button
              id="music-school-specialty-cancel-btn"
              type="button"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
              className="music-school-specialties__btn-4 rounded-lg bg-[#f8285a] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#e11d48] disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              id="music-school-specialty-submit-btn"
              type="submit"
              disabled={submitting}
              className="music-school-specialties__btn-5 inline-flex items-center gap-1.5 rounded-lg bg-[#1b84ff] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#156fd6] disabled:opacity-50"
            >
              <i id="music-school-specialties-icon-6" className="music-school-specialties__icon-6 ri-check-line" />
              {submitting ? "กำลังบันทึก..." : "บันทึก"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
