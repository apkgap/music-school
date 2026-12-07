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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import ThaiAddressFields, {
  type ThaiAddressValue,
} from "@/components/ui/ThaiAddressFields";
import { useBulkSelection } from "@/hooks/useBulkSelection";
import { useCollectionPreferences } from "@/hooks/useCollectionPreferences";
import {
  createBranch,
  deleteBranch,
  fetchBranches,
  updateBranch,
} from "@/lib/api";
import type { Branch } from "@/types/models";

const INPUT_CLASS =
  "mt-1.5 w-full rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] transition focus:border-[#1b84ff] focus:outline-none";

const EMPTY_ADDR: ThaiAddressValue = {
  address: "",
  subdistrict: "",
  district: "",
  province: "",
  postalCode: "",
};

export default function BranchesPage() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [addr, setAddr] = useState<ThaiAddressValue>(EMPTY_ADDR);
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
  } = useCollectionPreferences("branches", {
    viewMode: "grid",
    gridColumns: 3,
    pageSize: 12,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [provinceFilter, setProvinceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name_asc");
  const [currentPage, setCurrentPage] = useState(1);

  const loadBranches = useCallback(async () => {
    setLoading(true);
    try {
      const items = await fetchBranches();
      setBranches(items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBranches();
  }, [loadBranches]);

  const provinces = useMemo(
    () =>
      Array.from(
        new Set(branches.map((b) => b.province).filter(Boolean) as string[])
      ).sort((a, b) => a.localeCompare(b, "th")),
    [branches]
  );

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = branches.filter((b) => {
      if (provinceFilter !== "all" && b.province !== provinceFilter) {
        return false;
      }
      if (statusFilter === "active" && !b.is_active) return false;
      if (statusFilter === "inactive" && b.is_active) return false;
      if (q) {
        const hay = `${b.name} ${b.code ?? ""} ${b.phone ?? ""} ${
          b.address ?? ""
        } ${b.subdistrict ?? ""} ${b.district ?? ""} ${b.province ?? ""} ${
          b.postal_code ?? ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "name_desc") return b.name.localeCompare(a.name, "th");
      if (sortBy === "newest") return b.created_at.localeCompare(a.created_at);
      return a.name.localeCompare(b.name, "th");
    });
  }, [branches, searchQuery, provinceFilter, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredBranches.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedBranches = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredBranches.slice(start, start + pageSize);
  }, [filteredBranches, safePage, pageSize]);

  const bulk = useBulkSelection(paginatedBranches.map((b) => b.id));

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    provinceFilter !== "all" ||
    statusFilter !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setProvinceFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  const openCreateModal = () => {
    setEditing(null);
    setName("");
    setCode("");
    setPhone("");
    setAddr(EMPTY_ADDR);
    setIsActive(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (b: Branch) => {
    setEditing(b);
    setName(b.name);
    setCode(b.code ?? "");
    setPhone(b.phone ?? "");
    setAddr({
      address: b.address ?? "",
      subdistrict: b.subdistrict ?? "",
      district: b.district ?? "",
      province: b.province ?? "",
      postalCode: b.postal_code ?? "",
    });
    setIsActive(b.is_active);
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
        code: code.trim() || undefined,
        phone: phone.trim() || undefined,
        address: addr.address.trim() || undefined,
        subdistrict: addr.subdistrict.trim() || undefined,
        district: addr.district.trim() || undefined,
        province: addr.province.trim() || undefined,
        postal_code: addr.postalCode.trim() || undefined,
        is_active: isActive,
      };
      if (editing) {
        await updateBranch(editing.id, payload);
      } else {
        await createBranch(payload);
        setCurrentPage(1);
      }
      setModalOpen(false);
      setEditing(null);
      await loadBranches();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "ไม่สามารถบันทึกสาขาได้"
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && branches.length === 0) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-branches"
      className="music-school-branches mx-auto max-w-7xl space-y-5"
    >
      <div
        id="music-school-branches-header"
        className="music-school-branches__box flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div id="music-school-branches-box-2" className="music-school-branches__box-2">
          <div id="music-school-branches-box-3" className="music-school-branches__box-3 flex items-center gap-2.5">
            <h2
              id="music-school-branches-title"
              className="music-school-branches__heading text-2xl font-normal text-[#f5f5f5]"
            >
              สาขาประจำ
            </h2>
            <span
              id="music-school-branches-count"
              className="music-school-branches__text inline-flex items-center gap-1 rounded-full border border-[#17c653]/25 bg-[#17c653]/15 px-2.5 py-0.5 text-xs lg:text-sm font-normal text-[#17c653]"
            >
              {filteredBranches.length} สาขา
            </span>
          </div>
          <p id="music-school-branches-desc" className="music-school-branches__desc mt-1 text-xs lg:text-sm text-[#9a9cae]">
            จัดการสาขาของโรงเรียนสอนดนตรี สำหรับผูกเป็นสาขาประจำของครูและคลาสเรียน
          </p>
        </div>

        <Button
          id="music-school-branches-add-btn"
          type="button"
          onClick={openCreateModal}
          className="music-school-branches__btn"
        >
          <i id="music-school-branches-icon" className="music-school-branches__icon ri-add-line text-base" aria-hidden="true" />
          เพิ่มสาขา
        </Button>
      </div>

      <CollectionToolbar
        idPrefix="music-school-branches"
        searchQuery={searchQuery}
        searchPlaceholder="ค้นหาชื่อสาขา, รหัสสาขา, เบอร์โทร, ที่อยู่..."
        onSearchChange={(val) => {
          setSearchQuery(val);
          setCurrentPage(1);
        }}
        filters={[
          {
            id: "province",
            value: provinceFilter,
            allLabel: "ทุกจังหวัด",
            options: provinces.map((p) => ({ value: p, label: p })),
            onChange: (val) => {
              setProvinceFilter(val);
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
          { value: "name_asc", label: "ชื่อสาขา ก-ฮ" },
          { value: "name_desc", label: "ชื่อสาขา ฮ-ก" },
          { value: "newest", label: "ล่าสุด" },
        ]}
        onSortChange={(val) => {
          setSortBy(val);
          setCurrentPage(1);
        }}
        selectedCount={bulk.selectedCount}
        onClearSelection={bulk.clearSelection}
        onBulkDelete={() => bulk.runBulkDelete(deleteBranch, loadBranches)}
        bulkDeleting={bulk.bulkDeleting}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        gridColumns={gridColumns}
        onGridColumnsChange={setGridColumns}
      />

      {paginatedBranches.length === 0 ? (
        <div
          id="music-school-branches-empty"
          className="music-school-branches__box-4 flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-branches-icon-2" className="music-school-branches__icon-2 ri-building-2-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p id="music-school-branches-desc-2" className="music-school-branches__desc-2 mt-2 text-xs lg:text-sm font-normal text-[#f5f5f5]">
            ไม่พบสาขาที่ตรงกับเงื่อนไข
          </p>
        </div>
      ) : viewMode === "grid" ? (
        <div
          id="music-school-branches-grid"
          className={`music-school-branches__box-5 ${GRID_COLS_CLASS[gridColumns]}`}
        >
          {paginatedBranches.map((b, _idx) => {
            const fullAddr = [
              b.address,
              b.subdistrict,
              b.district,
              b.province,
              b.postal_code,
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <div
                key={b.id}
                id={`music-school-branch-card-${b.id}`}
                className="music-school-branches__box-6 flex flex-col justify-between rounded-xl border border-[#1e2028] bg-[#111217] p-5"
              >
                <div id={`music-school-branches-box-7-${_idx}`} className="music-school-branches__box-7">
                  <div id={`music-school-branches-box-8-${_idx}`} className="music-school-branches__box-8 flex items-start justify-between gap-2">
                    <div id={`music-school-branches-box-9-${_idx}`} className="music-school-branches__box-9 flex items-center gap-3">
                      <input
                        type="checkbox"
                        aria-label={`เลือก ${b.name}`}
                        checked={bulk.selectedSet.has(b.id)}
                        onChange={() => bulk.toggleOne(b.id)}
                        id={`music-school-branches-input-${_idx}`} className="music-school-branches__input h-4 w-4 shrink-0 rounded border-[#1e2028] accent-[#1b84ff]"
                      />
                      <span id={`music-school-branches-text-2-${_idx}`} className="music-school-branches__text-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1b84ff]/10 text-[#1b84ff]">
                        <i id={`music-school-branches-icon-3-${_idx}`} className="music-school-branches__icon-3 ri-building-2-line text-lg" />
                      </span>
                      <div id={`music-school-branches-box-10-${_idx}`} className="music-school-branches__box-10 min-w-0">
                        <h3 id={`music-school-branches-subheading-${_idx}`} className="music-school-branches__subheading truncate text-xs lg:text-sm font-normal text-[#f5f5f5]">
                          {b.name}
                        </h3>
                        <p id={`music-school-branches-desc-3-${_idx}`} className="music-school-branches__desc-3 text-xs lg:text-sm text-[#9a9cae]">
                          {b.code || "ไม่มีรหัส"} • {b.phone || "-"}
                        </p>
                      </div>
                    </div>
                    <StatusBadge
                      id={`music-school-branch-card-status-${b.id}`}
                      value={b.is_active ? "active" : "inactive"}
                    />
                  </div>

                  <p id={`music-school-branches-desc-4-${_idx}`} className="music-school-branches__desc-4 mt-3 rounded-lg bg-[#16181f] p-3 text-xs lg:text-sm text-[#9a9cae]">
                    {fullAddr || "ยังไม่ระบุที่อยู่สาขา"}
                  </p>
                </div>

                <div id={`music-school-branches-box-11-${_idx}`} className="music-school-branches__box-11 mt-4 flex justify-end border-t border-[#1e2028] pt-3">
                  <button
                    id={`music-school-branch-card-edit-${b.id}`}
                    type="button"
                    onClick={() => openEditModal(b)}
                    className="music-school-branches__btn-2 inline-flex items-center gap-1 rounded-md bg-[#64748b] px-2.5 py-1 text-xs lg:text-sm font-normal text-white transition hover:bg-[#475569]"
                  >
                    <i id={`music-school-branches-icon-4-${_idx}`} className="music-school-branches__icon-4 ri-edit-line" />
                    แก้ไข
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div
          id="music-school-branches-table-wrap"
          className="music-school-branches__box-12 overflow-hidden rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <Table id="music-school-branches-table" className="music-school-branches__table min-w-[700px]">
            <TableHeader id="music-school-branches-thead" className="music-school-branches__thead">
              <TableRow id="music-school-branches-row" className="music-school-branches__row hover:bg-transparent">
                <TableHead id="music-school-branches-th" className="music-school-branches__th w-10">
                  <input
                    id="music-school-branches-input-2"
                    type="checkbox"
                    aria-label="เลือกทั้งหมดในหน้านี้"
                    checked={bulk.allVisibleSelected}
                    onChange={bulk.toggleAllVisible}
                    className="music-school-branches__input-2 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                  />
                </TableHead>
                <TableHead id="music-school-branches-th-2" className="music-school-branches__th-2">ชื่อสาขา</TableHead>
                <TableHead id="music-school-branches-th-3" className="music-school-branches__th-3">รหัสสาขา</TableHead>
                <TableHead id="music-school-branches-th-4" className="music-school-branches__th-4">เบอร์โทร</TableHead>
                <TableHead id="music-school-branches-th-5" className="music-school-branches__th-5">จังหวัด / เขต</TableHead>
                <TableHead id="music-school-branches-th-6" className="music-school-branches__th-6">สถานะ</TableHead>
                <TableHead id="music-school-branches-th-7" className="music-school-branches__th-7 text-right">จัดการ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody id="music-school-branches-tbody" className="music-school-branches__tbody">
              {paginatedBranches.map((b, _idx) => (
                <TableRow
                  key={b.id}
                  id={`music-school-branch-row-${b.id}`}
                  className="music-school-branches__row-2"
                >
                  <TableCell id={`music-school-branches-cell-${_idx}`} className="music-school-branches__cell">
                    <input
                      id={`music-school-branches-input-3-${_idx}`}
                      type="checkbox"
                      aria-label={`เลือก ${b.name}`}
                      checked={bulk.selectedSet.has(b.id)}
                      onChange={() => bulk.toggleOne(b.id)}
                      className="music-school-branches__input-3 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                    />
                  </TableCell>
                  <TableCell id={`music-school-branches-cell-2-${_idx}`} className="music-school-branches__cell-2 font-normal text-[#f5f5f5]">
                    {b.name}
                  </TableCell>
                  <TableCell id={`music-school-branches-cell-3-${_idx}`} className="music-school-branches__cell-3 font-mono text-xs lg:text-sm text-[#9a9cae]">
                    {b.code || "-"}
                  </TableCell>
                  <TableCell id={`music-school-branches-cell-4-${_idx}`} className="music-school-branches__cell-4 text-[#9a9cae]">
                    {b.phone || "-"}
                  </TableCell>
                  <TableCell id={`music-school-branches-cell-5-${_idx}`} className="music-school-branches__cell-5 text-xs lg:text-sm text-[#9a9cae]">
                    {[b.district, b.province, b.postal_code]
                      .filter(Boolean)
                      .join(" · ") || "-"}
                  </TableCell>
                  <TableCell id={`music-school-branches-cell-6-${_idx}`} className="music-school-branches__cell-6">
                    <StatusBadge
                      id={`music-school-branch-row-status-${b.id}`}
                      value={b.is_active ? "active" : "inactive"}
                    />
                  </TableCell>
                  <TableCell id={`music-school-branches-cell-7-${_idx}`} className="music-school-branches__cell-7 text-right">
                    <Button
                      id={`music-school-branch-row-edit-${b.id}`}
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => openEditModal(b)}
                      className="music-school-branches__btn-3 h-7 bg-[#64748b] px-2.5 text-white hover:bg-[#475569]"
                    >
                      <i id={`music-school-branches-icon-5-${_idx}`} className="music-school-branches__icon-5 ri-edit-line" />
                      แก้ไข
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination
        idPrefix="music-school-branches"
        currentPage={safePage}
        totalItems={filteredBranches.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setCurrentPage(1);
        }}
      />

      <Modal
        open={modalOpen}
        title={editing ? "แก้ไขข้อมูลสาขา" : "เพิ่มสาขาใหม่"}
        maxWidthClass="max-w-2xl"
        onClose={() => {
          if (!submitting) setModalOpen(false);
        }}
      >
        <form
          id="music-school-branch-form"
          onSubmit={handleSubmit}
          className="music-school-branches__form space-y-4"
        >
          <div id="music-school-branches-box-13" className="music-school-branches__box-13 grid gap-3 sm:grid-cols-3">
            <div id="music-school-branches-box-14" className="music-school-branches__box-14 sm:col-span-2">
              <label
                htmlFor="music-school-branch-name-input"
                id="music-school-branches-label" className="music-school-branches__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                ชื่อสาขา *
              </label>
              <input
                id="music-school-branch-name-input"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น สาขาพระราม 9"
                className={`music-school-branches__input-4 ${INPUT_CLASS}`}
              />
            </div>
            <div id="music-school-branches-box-15" className="music-school-branches__box-15">
              <label
                htmlFor="music-school-branch-code-input"
                id="music-school-branches-label-2" className="music-school-branches__label-2 block text-xs lg:text-sm font-normal text-[#9a9cae]"
              >
                รหัสสาขา
              </label>
              <input
                id="music-school-branch-code-input"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="เช่น BKK-RM9"
                className={`music-school-branches__input-5 ${INPUT_CLASS}`}
              />
            </div>
          </div>

          <div id="music-school-branches-box-16" className="music-school-branches__box-16">
            <label
              htmlFor="music-school-branch-phone-input"
              id="music-school-branches-label-3" className="music-school-branches__label-3 block text-xs lg:text-sm font-normal text-[#9a9cae]"
            >
              เบอร์โทรศัพท์สาขา
            </label>
            <input
              id="music-school-branch-phone-input"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="02-xxx-xxxx"
              className={`music-school-branches__input-6 ${INPUT_CLASS}`}
            />
          </div>

          <ThaiAddressFields
            idPrefix="music-school-branch"
            value={addr}
            onChange={(patch) => setAddr((prev) => ({ ...prev, ...patch }))}
            disabled={submitting}
          />

          <label id="music-school-branches-label-4" className="music-school-branches__label-4 inline-flex items-center gap-2 text-xs lg:text-sm text-[#f5f5f5]">
            <input
              id="music-school-branch-active-checkbox"
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="music-school-branches__input-7 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
            />
            เปิดใช้งานสาขานี้
          </label>

          {formError && (
            <p id="music-school-branches-desc-5" className="music-school-branches__desc-5 rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]">
              {formError}
            </p>
          )}

          <div id="music-school-branches-box-17" className="music-school-branches__box-17 flex justify-end gap-2 border-t border-[#1e2028] pt-4">
            <button
              id="music-school-branch-cancel-btn"
              type="button"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
              className="music-school-branches__btn-4 rounded-lg bg-[#f8285a] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#e11d48] disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              id="music-school-branch-submit-btn"
              type="submit"
              disabled={submitting}
              className="music-school-branches__btn-5 inline-flex items-center gap-1.5 rounded-lg bg-[#1b84ff] px-4 py-2 text-xs lg:text-sm font-normal text-white transition hover:bg-[#156fd6] disabled:opacity-50"
            >
              <i id="music-school-branches-icon-6" className="music-school-branches__icon-6 ri-check-line" />
              {submitting ? "กำลังบันทึก..." : "บันทึก"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
