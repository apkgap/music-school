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
import { Card } from "@/components/ui/card";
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
import { useBulkSelection } from "@/hooks/useBulkSelection";
import { useCollectionPreferences } from "@/hooks/useCollectionPreferences";
import { createRoom, deleteRoom, fetchRooms, updateRoom } from "@/lib/api";
import type { Room } from "@/types/models";

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Room | null>(null);

  const [name, setName] = useState("");
  const [instrument, setInstrument] = useState("Piano");
  const [capacity, setCapacity] = useState(2);
  const [description, setDescription] = useState("");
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
  } = useCollectionPreferences("rooms", {
    viewMode: "grid",
    gridColumns: 3,
    pageSize: 12,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [instrumentFilter, setInstrumentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name_asc");
  const [currentPage, setCurrentPage] = useState(1);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    try {
      const items = await fetchRooms();
      setRooms(items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  const instruments = useMemo(
    () =>
      Array.from(
        new Set(rooms.map((r) => r.instrument).filter(Boolean) as string[])
      ),
    [rooms]
  );

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = rooms.filter((r) => {
      if (instrumentFilter !== "all" && r.instrument !== instrumentFilter) {
        return false;
      }
      if (statusFilter === "active" && !r.is_active) return false;
      if (statusFilter === "inactive" && r.is_active) return false;
      if (q) {
        const hay = `${r.name} ${r.instrument ?? ""} ${
          r.description ?? ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "name_desc") return b.name.localeCompare(a.name, "th");
      if (sortBy === "cap_desc") return b.capacity - a.capacity;
      if (sortBy === "cap_asc") return a.capacity - b.capacity;
      return a.name.localeCompare(b.name, "th");
    });
  }, [rooms, searchQuery, instrumentFilter, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredRooms.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRooms = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRooms.slice(start, start + pageSize);
  }, [filteredRooms, safePage, pageSize]);

  const bulk = useBulkSelection(paginatedRooms.map((r) => r.id));

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    instrumentFilter !== "all" ||
    statusFilter !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setInstrumentFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  const openCreateModal = () => {
    setEditing(null);
    setName("");
    setInstrument("Piano");
    setCapacity(2);
    setDescription("");
    setIsActive(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (rm: Room) => {
    setEditing(rm);
    setName(rm.name);
    setInstrument(rm.instrument ?? "");
    setCapacity(rm.capacity);
    setDescription(rm.description ?? "");
    setIsActive(rm.is_active);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setFormError(null);
    try {
      if (editing) {
        await updateRoom(editing.id, {
          name: name.trim(),
          instrument: instrument.trim() || undefined,
          capacity: Math.max(1, Number(capacity) || 2),
          description: description.trim() || undefined,
          is_active: isActive,
        });
      } else {
        await createRoom({
          name: name.trim(),
          instrument: instrument.trim() || undefined,
          capacity: Math.max(1, Number(capacity) || 2),
          description: description.trim() || undefined,
        });
        setCurrentPage(1);
      }
      setModalOpen(false);
      setEditing(null);
      await loadRooms();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "ไม่สามารถบันทึกห้องเรียนได้"
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && rooms.length === 0) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-rooms"
      className="music-school-rooms mx-auto max-w-7xl space-y-5"
    >
      <div
        id="music-school-rooms-header"
        className="music-school-rooms__header flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div id="music-school-rooms-header-info" className="music-school-rooms__header-info">
          <div id="music-school-rooms-box" className="music-school-rooms__box flex items-center gap-2.5">
            <h2
              id="music-school-rooms-title"
              className="music-school-rooms__title text-2xl font-normal text-[#f5f5f5]"
            >
              ห้องเรียน
            </h2>
            <span
              id="music-school-rooms-count"
              className="music-school-rooms__text inline-flex items-center gap-1 rounded-full border border-[#17c653]/25 bg-[#17c653]/15 px-2.5 py-0.5 text-xs lg:text-sm font-normal text-[#17c653]"
            >
              {filteredRooms.length} ห้อง
            </span>
          </div>
          <p id="music-school-rooms-desc" className="music-school-rooms__desc mt-1 text-xs lg:text-sm text-[#9a9cae]">
            จัดการห้องซ้อม ห้องเรียนเดี่ยว และห้องโถงสำหรับจัดตารางเรียน
          </p>
        </div>

        <Button
          id="music-school-rooms-add-btn"
          type="button"
          onClick={openCreateModal}
          className="music-school-rooms__btn"
        >
          <i id="music-school-rooms-icon" className="music-school-rooms__icon ri-add-line text-base" aria-hidden="true" />
          เพิ่มห้องเรียน
        </Button>
      </div>

      <CollectionToolbar
        idPrefix="music-school-rooms"
        searchQuery={searchQuery}
        searchPlaceholder="ค้นหาชื่อห้อง, เครื่องดนตรี, รายละเอียด..."
        onSearchChange={(val) => {
          setSearchQuery(val);
          setCurrentPage(1);
        }}
        filters={[
          {
            id: "instrument",
            value: instrumentFilter,
            allLabel: "ทุกประเภท",
            options: instruments.map((inst) => ({ value: inst, label: inst })),
            onChange: (val) => {
              setInstrumentFilter(val);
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
          { value: "name_asc", label: "ชื่อห้อง ก-ฮ" },
          { value: "name_desc", label: "ชื่อห้อง ฮ-ก" },
          { value: "cap_desc", label: "ความจุมาก-น้อย" },
          { value: "cap_asc", label: "ความจุน้อย-มาก" },
        ]}
        onSortChange={(val) => {
          setSortBy(val);
          setCurrentPage(1);
        }}
        selectedCount={bulk.selectedCount}
        onClearSelection={bulk.clearSelection}
        onBulkDelete={() => bulk.runBulkDelete(deleteRoom, loadRooms)}
        bulkDeleting={bulk.bulkDeleting}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        gridColumns={gridColumns}
        onGridColumnsChange={setGridColumns}
      />

      {paginatedRooms.length === 0 ? (
        <div
          id="music-school-rooms-empty"
          className="music-school-rooms__box-2 flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-14 text-center"
        >
          <i
            id="music-school-rooms-icon-2" className="music-school-rooms__icon-2 ri-door-open-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p id="music-school-rooms-desc-2" className="music-school-rooms__desc-2 mt-2 text-xs lg:text-sm font-normal text-[#f5f5f5]">
            ไม่พบห้องเรียนที่ตรงกับเงื่อนไข
          </p>
          {hasActiveFilters && (
            <Button
              id="music-school-rooms-btn-2"
              type="button"
              variant="secondary"
              size="sm"
              onClick={resetFilters}
              className="music-school-rooms__btn-2 mt-3 text-[#1b84ff]"
            >
              ล้างตัวกรองทั้งหมด
            </Button>
          )}
        </div>
      ) : viewMode === "grid" ? (
        <div
          id="music-school-rooms-grid"
          className={`music-school-rooms__box-3 ${GRID_COLS_CLASS[gridColumns]}`}
        >
          {paginatedRooms.map((rm, _idx) => (
            <Card
              key={rm.id}
              id={`music-school-room-card-${rm.id}`}
              className="music-school-rooms__box-4 flex flex-col justify-between p-5"
            >
              <div id={`music-school-rooms-box-5-${_idx}`} className="music-school-rooms__box-5">
                <div id={`music-school-rooms-box-6-${_idx}`} className="music-school-rooms__box-6 flex items-start justify-between gap-2">
                  <div id={`music-school-rooms-box-7-${_idx}`} className="music-school-rooms__box-7 flex items-center gap-3">
                    <input
                      type="checkbox"
                      aria-label={`เลือก ${rm.name}`}
                      checked={bulk.selectedSet.has(rm.id)}
                      onChange={() => bulk.toggleOne(rm.id)}
                      id={`music-school-rooms-input-${_idx}`} className="music-school-rooms__input h-4 w-4 shrink-0 rounded border-[#1e2028] accent-[#1b84ff]"
                    />
                    <span id={`music-school-rooms-text-2-${_idx}`} className="music-school-rooms__text-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1b84ff]/10 text-[#1b84ff]">
                      <i id={`music-school-rooms-icon-3-${_idx}`} className="music-school-rooms__icon-3 ri-door-open-line text-lg" />
                    </span>
                    <div id={`music-school-rooms-box-8-${_idx}`} className="music-school-rooms__box-8 min-w-0">
                      <h3 id={`music-school-rooms-subheading-${_idx}`} className="music-school-rooms__subheading truncate text-xs lg:text-sm font-normal text-[#f5f5f5]">
                        {rm.name}
                      </h3>
                      <p id={`music-school-rooms-desc-3-${_idx}`} className="music-school-rooms__desc-3 text-xs lg:text-sm text-[#9a9cae]">
                        {rm.instrument || "ทั่วไป"} • รองรับ {rm.capacity} ที่นั่ง
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    id={`music-school-room-card-status-${rm.id}`}
                    value={rm.is_active ? "active" : "inactive"}
                  />
                </div>

                <p id={`music-school-rooms-desc-4-${_idx}`} className="music-school-rooms__desc-4 mt-3 rounded-lg bg-[#16181f] p-3 text-xs lg:text-sm text-[#9a9cae]">
                  {rm.description || "ไม่มีรายละเอียดเพิ่มเติม"}
                </p>
              </div>

              <div id={`music-school-rooms-box-9-${_idx}`} className="music-school-rooms__box-9 mt-4 flex justify-end border-t border-[#1e2028] pt-3">
                <Button
                  id={`music-school-room-card-edit-${rm.id}`}
                  type="button"
                  size="sm"
                  onClick={() => openEditModal(rm)}
                  className="music-school-rooms__btn-3 h-auto gap-1 rounded-md bg-[#64748b] px-2.5 py-1 text-white hover:bg-[#475569]"
                >
                  <i id={`music-school-rooms-icon-4-${_idx}`} className="music-school-rooms__icon-4 ri-edit-line" />
                  แก้ไข
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div
          id="music-school-rooms-table-wrap"
          className="music-school-rooms__box-10 overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <Table id="music-school-rooms-table" className="music-school-rooms__table min-w-[680px] border-collapse">
            <TableHeader id="music-school-rooms-thead" className="music-school-rooms__thead">
              <TableRow id="music-school-rooms-row" className="music-school-rooms__row">
                <TableHead id="music-school-rooms-th" className="music-school-rooms__th w-10 py-3">
                  <input
                    id="music-school-rooms-input-2"
                    type="checkbox"
                    aria-label="เลือกทั้งหมดในหน้านี้"
                    checked={bulk.allVisibleSelected}
                    onChange={bulk.toggleAllVisible}
                    className="music-school-rooms__input-2 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                  />
                </TableHead>
                <TableHead id="music-school-rooms-th-2" className="music-school-rooms__th-2 py-3">ชื่อห้องเรียน</TableHead>
                <TableHead id="music-school-rooms-th-3" className="music-school-rooms__th-3 py-3">ประเภท / เครื่องดนตรี</TableHead>
                <TableHead id="music-school-rooms-th-4" className="music-school-rooms__th-4 py-3">ความจุ</TableHead>
                <TableHead id="music-school-rooms-th-5" className="music-school-rooms__th-5 py-3">รายละเอียด</TableHead>
                <TableHead id="music-school-rooms-th-6" className="music-school-rooms__th-6 py-3">สถานะ</TableHead>
                <TableHead id="music-school-rooms-th-7" className="music-school-rooms__th-7 py-3 text-right">จัดการ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody id="music-school-rooms-tbody" className="music-school-rooms__tbody">
              {paginatedRooms.map((rm, _idx) => (
                <TableRow
                  key={rm.id}
                  id={`music-school-room-row-${rm.id}`}
                  className="music-school-rooms__row-2"
                >
                  <TableCell id={`music-school-rooms-cell-${_idx}`} className="music-school-rooms__cell">
                    <input
                      id={`music-school-rooms-input-3-${_idx}`}
                      type="checkbox"
                      aria-label={`เลือก ${rm.name}`}
                      checked={bulk.selectedSet.has(rm.id)}
                      onChange={() => bulk.toggleOne(rm.id)}
                      className="music-school-rooms__input-3 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
                    />
                  </TableCell>
                  <TableCell id={`music-school-rooms-cell-2-${_idx}`} className="music-school-rooms__cell-2 font-normal text-[#f5f5f5]">
                    {rm.name}
                  </TableCell>
                  <TableCell id={`music-school-rooms-cell-3-${_idx}`} className="music-school-rooms__cell-3 text-[#9a9cae]">
                    {rm.instrument || "-"}
                  </TableCell>
                  <TableCell id={`music-school-rooms-cell-4-${_idx}`} className="music-school-rooms__cell-4 text-[#f5f5f5]">
                    {rm.capacity} ที่นั่ง
                  </TableCell>
                  <TableCell id={`music-school-rooms-cell-5-${_idx}`} className="music-school-rooms__cell-5 max-w-xs truncate text-xs lg:text-sm text-[#9a9cae]">
                    {rm.description || "-"}
                  </TableCell>
                  <TableCell id={`music-school-rooms-cell-6-${_idx}`} className="music-school-rooms__cell-6">
                    <StatusBadge
                      id={`music-school-room-row-status-${rm.id}`}
                      value={rm.is_active ? "active" : "inactive"}
                    />
                  </TableCell>
                  <TableCell id={`music-school-rooms-cell-7-${_idx}`} className="music-school-rooms__cell-7 text-right">
                    <Button
                      id={`music-school-room-row-edit-${rm.id}`}
                      type="button"
                      size="sm"
                      onClick={() => openEditModal(rm)}
                      className="music-school-rooms__btn-4 h-auto gap-1 rounded-md bg-[#64748b] px-2.5 py-1 text-white hover:bg-[#475569]"
                    >
                      <i id={`music-school-rooms-icon-5-${_idx}`} className="music-school-rooms__icon-5 ri-edit-line" />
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
        idPrefix="music-school-rooms"
        currentPage={safePage}
        totalItems={filteredRooms.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setCurrentPage(1);
        }}
      />

      <Modal
        open={modalOpen}
        title={editing ? "แก้ไขข้อมูลห้องเรียน" : "เพิ่มห้องเรียนใหม่"}
        onClose={() => {
          if (!submitting) setModalOpen(false);
        }}
      >
        <form
          id="music-school-room-form"
          onSubmit={handleSubmit}
          className="music-school-rooms__form space-y-4"
        >
          <div id="music-school-rooms-box-11" className="music-school-rooms__box-11">
            <Label
              id="music-school-rooms-label"
              htmlFor="music-school-room-name-input"
              className="music-school-rooms__label block text-[#9a9cae]"
            >
              ชื่อห้องเรียน
            </Label>
            <Input
              id="music-school-room-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น Piano Room C"
              className="music-school-rooms__input-4 mt-1.5"
            />
          </div>

          <div id="music-school-rooms-box-12" className="music-school-rooms__box-12 grid gap-3 sm:grid-cols-2">
            <div id="music-school-rooms-box-13" className="music-school-rooms__box-13">
              <Label
                id="music-school-rooms-label-2"
                htmlFor="music-school-room-instrument-input"
                className="music-school-rooms__label-2 block text-[#9a9cae]"
              >
                เครื่องดนตรี / ประเภท
              </Label>
              <Input
                id="music-school-room-instrument-input"
                type="text"
                value={instrument}
                onChange={(e) => setInstrument(e.target.value)}
                placeholder="เช่น Piano, Guitar, Vocal"
                className="music-school-rooms__input-5 mt-1.5"
              />
            </div>
            <div id="music-school-rooms-box-14" className="music-school-rooms__box-14">
              <Label
                id="music-school-rooms-label-3"
                htmlFor="music-school-room-capacity-input"
                className="music-school-rooms__label-3 block text-[#9a9cae]"
              >
                ความจุ (ที่นั่ง)
              </Label>
              <Input
                id="music-school-room-capacity-input"
                type="number"
                min={1}
                max={200}
                required
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="music-school-rooms__input-6 mt-1.5"
              />
            </div>
          </div>

          <div id="music-school-rooms-box-15" className="music-school-rooms__box-15">
            <Label
              id="music-school-rooms-label-4"
              htmlFor="music-school-room-desc-input"
              className="music-school-rooms__label-4 block text-[#9a9cae]"
            >
              รายละเอียด / อุปกรณ์ในห้อง
            </Label>
            <Textarea
              id="music-school-room-desc-input"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="รายละเอียดเพิ่มเติม..."
              className="music-school-rooms__textarea mt-1.5 min-h-0"
            />
          </div>

          {editing && (
            <label id="music-school-rooms-label-5" className="music-school-rooms__label-5 inline-flex items-center gap-2 text-xs lg:text-sm text-[#f5f5f5]">
              <input
                id="music-school-room-active-checkbox"
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="music-school-rooms__input-7 h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
              />
              เปิดใช้งานห้องเรียนนี้
            </label>
          )}

          {formError && (
            <p id="music-school-rooms-desc-5" className="music-school-rooms__desc-5 rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]">
              {formError}
            </p>
          )}

          <div id="music-school-rooms-box-16" className="music-school-rooms__box-16 flex justify-end gap-2 border-t border-[#1e2028] pt-4">
            <Button
              id="music-school-room-cancel-btn"
              type="button"
              variant="destructive"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
              className="music-school-rooms__btn-5"
            >
              ยกเลิก
            </Button>
            <Button
              id="music-school-room-submit-btn"
              type="submit"
              disabled={submitting}
              className="music-school-rooms__btn-6 gap-1.5"
            >
              <i id="music-school-rooms-icon-6" className="music-school-rooms__icon-6 ri-check-line" />
              {submitting ? "กำลังบันทึก..." : "บันทึก"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
