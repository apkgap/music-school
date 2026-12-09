"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import PageSkeleton from "@/components/PageSkeleton";
import Pagination from "@/components/Pagination";
import DatePicker from "@/components/ui/DatePicker";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import SearchableSelect from "@/components/ui/SearchableSelect";
import { Badge } from "@/components/ui/badge";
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
import { useCollectionPreferences } from "@/hooks/useCollectionPreferences";
import {
  deleteEmployee,
  fetchEmployees,
  fetchPositions,
  fetchUsers,
  upsertEmployee,
} from "@/lib/api";
import type { EmployeeProfile, EmploymentType, User } from "@/types/models";

const thaiDate = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

const formatThaiDate = (dateText: string): string => {
  const parsed = new Date(`${dateText}T00:00:00+07:00`);
  return Number.isNaN(parsed.getTime()) ? dateText : thaiDate.format(parsed);
};

const amountLabel = (amount: number): string =>
  `฿${amount.toLocaleString("th-TH")}`;

const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
  full_time: "พนักงานประจำ",
  part_time: "พาร์ทไทม์",
  contract: "สัญญาจ้าง",
};

const ROLE_LABELS: Record<string, string> = {
  admin: "ผู้ดูแลระบบ",
  teacher: "ครู",
  staff: "พนักงาน",
};

export default function EmployeesSection() {
  const { confirm } = useConfirm();
  const { pageSize, setPageSize } = useCollectionPreferences(
    "payroll-employees",
    {
      viewMode: "list",
      gridColumns: 3,
      pageSize: 12,
    }
  );

  const [employees, setEmployees] = useState<EmployeeProfile[]>([]);
  const [positions, setPositions] = useState<{ value: string; label: string }[]>([]);
  const [staffUsers, setStaffUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeProfile | null>(null);
  const [userId, setUserId] = useState("");
  const [positionId, setPositionId] = useState("");
  const [hireDate, setHireDate] = useState("");
  const [baseSalary, setBaseSalary] = useState("");
  const [employmentType, setEmploymentType] = useState<EmploymentType>("full_time");
  const [insured, setInsured] = useState(true);
  const [pvdRate, setPvdRate] = useState("0");
  const [bankName, setBankName] = useState("");
  const [bankAccount, setBankAccount] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [employeeItems, positionItems, userItems] = await Promise.all([
        fetchEmployees(),
        fetchPositions(),
        fetchUsers(),
      ]);
      setEmployees(employeeItems);
      setPositions(
        positionItems
          .filter((position) => position.is_active)
          .map((position) => ({ value: position.id, label: position.name }))
      );
      setStaffUsers(
        userItems.filter(
          (item) =>
            item.role === "admin" ||
            item.role === "teacher" ||
            item.role === "staff"
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถโหลดข้อมูลพนักงานได้"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = employees.filter((employee) => {
      if (!q) return true;
      const hay = `${employee.full_name} ${employee.email} ${
        employee.position_name ?? ""
      }`.toLowerCase();
      return hay.includes(q);
    });
    return [...list].sort((a, b) =>
      a.full_name.localeCompare(b.full_name, "th")
    );
  }, [employees, searchQuery]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEmployees.length / pageSize)
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginatedEmployees = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredEmployees.slice(start, start + pageSize);
  }, [filteredEmployees, safePage, pageSize]);

  const userOptions = useMemo(
    () =>
      staffUsers.map((item) => ({
        value: item.id,
        label: item.full_name,
        sublabel: `${item.email} · ${ROLE_LABELS[item.role] ?? item.role}`,
      })),
    [staffUsers]
  );

  const openCreateModal = () => {
    setEditing(null);
    setUserId("");
    setPositionId("");
    setHireDate("");
    setBaseSalary("");
    setEmploymentType("full_time");
    setInsured(true);
    setPvdRate("0");
    setBankName("");
    setBankAccount("");
    setNotes("");
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (employee: EmployeeProfile) => {
    setEditing(employee);
    setUserId(employee.user_id);
    setPositionId(employee.position_id ?? "");
    setHireDate(employee.hire_date);
    setBaseSalary(String(employee.base_salary));
    setEmploymentType(employee.employment_type);
    setInsured(employee.insured);
    setPvdRate(String(employee.pvd_rate));
    setBankName(employee.bank_name ?? "");
    setBankAccount(employee.bank_account ?? "");
    setNotes(employee.notes ?? "");
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!userId) {
      setFormError("กรุณาเลือกผู้ใช้ของพนักงาน");
      return;
    }
    const salary = Number(baseSalary);
    if (baseSalary.trim() === "" || Number.isNaN(salary) || salary < 0) {
      setFormError("เงินเดือนฐานต้องเป็นตัวเลขที่ไม่ติดลบ");
      return;
    }
    const pvd = Number(pvdRate.trim() === "" ? "0" : pvdRate);
    if (Number.isNaN(pvd) || (pvd !== 0 && (pvd < 2 || pvd > 15))) {
      setFormError("อัตรา PVD ต้องเป็น 0 หรือระหว่าง 2–15%");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    const payload = {
      user_id: userId,
      position_id: positionId || undefined,
      hire_date: hireDate || undefined,
      base_salary: salary,
      employment_type: employmentType,
      pvd_rate: pvd,
      insured,
      bank_name: bankName.trim() || undefined,
      bank_account: bankAccount.trim() || undefined,
      notes: notes.trim() || undefined,
    };
    try {
      await upsertEmployee(payload);
      setModalOpen(false);
      setEditing(null);
      await loadData();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "บันทึกข้อมูลพนักงานไม่สำเร็จ"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (employee: EmployeeProfile) => {
    const ok = await confirm({
      tone: "danger",
      title: "ลบข้อมูลพนักงาน",
      description: `ต้องการลบข้อมูลพนักงานของ "${employee.full_name}" ใช่หรือไม่? สลิปเงินเดือนจากรอบที่สร้างแล้วจะยังคงอยู่`,
      confirmText: "ลบ",
    });
    if (!ok || deletingId) return;
    setDeletingId(employee.user_id);
    setError(null);
    try {
      await deleteEmployee(employee.user_id);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ลบข้อมูลพนักงานไม่สำเร็จ"
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (loading && employees.length === 0) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div
      id="music-school-payroll-employee"
      className="music-school-payroll-employee space-y-4"
    >
      <div
        id="music-school-payroll-employee-header"
        className="music-school-payroll-employee__header flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
      >
        <div
          id="music-school-payroll-employee-intro"
          className="music-school-payroll-employee__intro"
        >
          <div
            id="music-school-payroll-employee-title-row"
            className="music-school-payroll-employee__title-row flex items-center gap-2.5"
          >
            <h2
              id="music-school-payroll-employee-title"
              className="music-school-payroll-employee__title text-base font-normal text-[#f5f5f5]"
            >
              ข้อมูลพนักงาน
            </h2>
            <span
              id="music-school-payroll-employee-count"
              className="music-school-payroll-employee__count rounded-full border border-[#1b84ff]/25 bg-[#1b84ff]/15 px-2.5 py-0.5 text-xs font-normal text-[#1b84ff]"
            >
              {filteredEmployees.length} คน
            </span>
          </div>
          <p
            id="music-school-payroll-employee-desc"
            className="music-school-payroll-employee__desc mt-0.5 text-xs text-[#9a9cae] lg:text-sm"
          >
            เงินเดือนฐาน ประกันสังคม PVD และบัญชีธนาคารสำหรับจ่ายเงินเดือน
          </p>
        </div>
        <Button
          id="music-school-payroll-employee-add-btn"
          type="button"
          onClick={openCreateModal}
          className="music-school-payroll-employee__add-btn h-9 shrink-0 gap-1.5"
        >
          <i
            id="music-school-payroll-employee-add-icon"
            className="music-school-payroll-employee__add-icon ri-user-add-line"
            aria-hidden="true"
          />
          เพิ่มพนักงาน
        </Button>
      </div>

      <div
        id="music-school-payroll-employee-toolbar"
        className="music-school-payroll-employee__toolbar rounded-xl border border-[#1e2028] bg-[#111217] p-3.5"
      >
        <Input
          id="music-school-payroll-employee-search"
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ค้นหาชื่อหรืออีเมลพนักงาน..."
          className="music-school-payroll-employee__search w-full max-w-sm border-[#1e2028] bg-[#16181f]"
        />
      </div>

      {error && (
        <p
          id="music-school-payroll-employee-error"
          role="alert"
          className="music-school-payroll-employee__error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
        >
          {error}
        </p>
      )}

      {filteredEmployees.length === 0 ? (
        <div
          id="music-school-payroll-employee-empty"
          className="music-school-payroll-employee__empty flex flex-col items-center justify-center rounded-xl border border-[#1e2028] bg-[#111217] py-12 text-center"
        >
          <i
            id="music-school-payroll-employee-empty-icon"
            className="music-school-payroll-employee__empty-icon ri-user-3-line text-3xl text-[#6b6e7f]"
            aria-hidden="true"
          />
          <p
            id="music-school-payroll-employee-empty-text"
            className="music-school-payroll-employee__empty-text mt-2 text-xs font-normal text-[#f5f5f5] lg:text-sm"
          >
            {employees.length === 0
              ? "ยังไม่มีพนักงานในระบบ — กดปุ่ม เพิ่มพนักงาน เพื่อเริ่มตั้งค่าเงินเดือน"
              : "ไม่พบพนักงานที่ตรงกับคำค้นหา"}
          </p>
        </div>
      ) : (
        <div
          id="music-school-payroll-employee-table-wrap"
          className="music-school-payroll-employee__table-wrap overflow-x-auto rounded-xl border border-[#1e2028] bg-[#111217]"
        >
          <Table
            id="music-school-payroll-employee-table"
            className="music-school-payroll-employee__table min-w-[1040px] border-collapse"
          >
            <TableHeader
              id="music-school-payroll-employee-thead"
              className="music-school-payroll-employee__thead"
            >
              <TableRow
                id="music-school-payroll-employee-head-row"
                className="music-school-payroll-employee__head-row hover:bg-transparent"
              >
                <TableHead
                  id="music-school-payroll-employee-th-name"
                  className="music-school-payroll-employee__th py-3"
                >
                  ชื่อ
                </TableHead>
                <TableHead
                  id="music-school-payroll-employee-th-position"
                  className="music-school-payroll-employee__th-2 py-3"
                >
                  ตำแหน่ง
                </TableHead>
                <TableHead
                  id="music-school-payroll-employee-th-employment"
                  className="music-school-payroll-employee__th-3 py-3"
                >
                  ประเภทจ้าง
                </TableHead>
                <TableHead
                  id="music-school-payroll-employee-th-salary"
                  className="music-school-payroll-employee__th-4 py-3"
                >
                  เงินเดือนฐาน
                </TableHead>
                <TableHead
                  id="music-school-payroll-employee-th-insured"
                  className="music-school-payroll-employee__th-5 py-3"
                >
                  ประกันสังคม
                </TableHead>
                <TableHead
                  id="music-school-payroll-employee-th-pvd"
                  className="music-school-payroll-employee__th-6 py-3"
                >
                  PVD
                </TableHead>
                <TableHead
                  id="music-school-payroll-employee-th-hire"
                  className="music-school-payroll-employee__th-7 py-3"
                >
                  วันเริ่มงาน
                </TableHead>
                <TableHead
                  id="music-school-payroll-employee-th-bank"
                  className="music-school-payroll-employee__th-8 py-3"
                >
                  บัญชีธนาคาร
                </TableHead>
                <TableHead
                  id="music-school-payroll-employee-th-actions"
                  className="music-school-payroll-employee__th-9 py-3 text-right"
                >
                  จัดการ
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              id="music-school-payroll-employee-tbody"
              className="music-school-payroll-employee__tbody"
            >
              {paginatedEmployees.map((employee, _idx) => (
                <TableRow
                  key={employee.id}
                  id={`music-school-payroll-employee-row-${employee.user_id}`}
                  className="music-school-payroll-employee__row"
                >
                  <TableCell
                    id={`music-school-payroll-employee-cell-name-${_idx}`}
                    className="music-school-payroll-employee__cell whitespace-nowrap"
                  >
                    <p
                      id={`music-school-payroll-employee-name-${employee.user_id}`}
                      className="music-school-payroll-employee__name font-normal text-[#f5f5f5]"
                    >
                      {employee.full_name}
                    </p>
                    <p
                      id={`music-school-payroll-employee-email-${employee.user_id}`}
                      className="music-school-payroll-employee__email mt-0.5 text-xs text-[#6b6e7f]"
                    >
                      {employee.email}
                    </p>
                  </TableCell>
                  <TableCell
                    id={`music-school-payroll-employee-cell-position-${_idx}`}
                    className="music-school-payroll-employee__cell-2 whitespace-nowrap text-[#9a9cae]"
                  >
                    {employee.position_name || "-"}
                  </TableCell>
                  <TableCell
                    id={`music-school-payroll-employee-cell-employment-${_idx}`}
                    className="music-school-payroll-employee__cell-3 whitespace-nowrap text-[#9a9cae]"
                  >
                    {EMPLOYMENT_LABELS[employee.employment_type]}
                  </TableCell>
                  <TableCell
                    id={`music-school-payroll-employee-cell-salary-${_idx}`}
                    className="music-school-payroll-employee__cell-4 tabular-nums whitespace-nowrap font-normal text-[#f5f5f5]"
                  >
                    {amountLabel(employee.base_salary)}
                  </TableCell>
                  <TableCell
                    id={`music-school-payroll-employee-cell-insured-${_idx}`}
                    className="music-school-payroll-employee__cell-5 whitespace-nowrap"
                  >
                    <Badge
                      id={`music-school-payroll-employee-insured-badge-${employee.user_id}`}
                      variant={employee.insured ? "success" : "secondary"}
                      className="music-school-payroll-employee__insured-badge"
                    >
                      {employee.insured ? "ใช่" : "ไม่"}
                    </Badge>
                  </TableCell>
                  <TableCell
                    id={`music-school-payroll-employee-cell-pvd-${_idx}`}
                    className="music-school-payroll-employee__cell-6 tabular-nums whitespace-nowrap text-[#9a9cae]"
                  >
                    {employee.pvd_rate > 0 ? `${employee.pvd_rate}%` : "-"}
                  </TableCell>
                  <TableCell
                    id={`music-school-payroll-employee-cell-hire-${_idx}`}
                    className="music-school-payroll-employee__cell-7 whitespace-nowrap text-xs lg:text-sm text-[#9a9cae]"
                  >
                    {employee.hire_date ? formatThaiDate(employee.hire_date) : "-"}
                  </TableCell>
                  <TableCell
                    id={`music-school-payroll-employee-cell-bank-${_idx}`}
                    className="music-school-payroll-employee__cell-8 whitespace-nowrap"
                  >
                    {employee.bank_name ? (
                      <>
                        <p
                          id={`music-school-payroll-employee-bank-name-${employee.user_id}`}
                          className="music-school-payroll-employee__bank-name text-[#f5f5f5]"
                        >
                          {employee.bank_name}
                        </p>
                        {employee.bank_account && (
                          <p
                            id={`music-school-payroll-employee-bank-account-${employee.user_id}`}
                            className="music-school-payroll-employee__bank-account mt-0.5 tabular-nums text-xs text-[#6b6e7f]"
                          >
                            {employee.bank_account}
                          </p>
                        )}
                      </>
                    ) : (
                      <span
                        id={`music-school-payroll-employee-bank-none-${_idx}`}
                        className="music-school-payroll-employee__bank-none text-[#6b6e7f]"
                      >
                        -
                      </span>
                    )}
                  </TableCell>
                  <TableCell
                    id={`music-school-payroll-employee-cell-actions-${_idx}`}
                    className="music-school-payroll-employee__cell-9 whitespace-nowrap text-right"
                  >
                    <button
                      id={`music-school-payroll-employee-edit-${employee.user_id}`}
                      type="button"
                      onClick={() => openEditModal(employee)}
                      className="music-school-payroll-employee__edit-btn mr-2 rounded-md bg-[#64748b] px-2.5 py-1 text-xs font-normal text-white transition hover:bg-[#475569] lg:text-sm"
                    >
                      <i
                        id={`music-school-payroll-employee-edit-icon-${employee.user_id}`}
                        className="music-school-payroll-employee__edit-icon ri-edit-line"
                        aria-hidden="true"
                      />{" "}
                      แก้ไข
                    </button>
                    <button
                      id={`music-school-payroll-employee-delete-${employee.user_id}`}
                      type="button"
                      disabled={deletingId === employee.user_id}
                      onClick={() => void handleDelete(employee)}
                      className="music-school-payroll-employee__delete-btn rounded-md border border-[#f8285a]/40 px-2.5 py-1 text-xs font-normal text-[#f8285a] transition hover:bg-[#f8285a]/10 disabled:cursor-not-allowed disabled:opacity-50 lg:text-sm"
                    >
                      <i
                        id={`music-school-payroll-employee-delete-icon-${employee.user_id}`}
                        className="music-school-payroll-employee__delete-icon ri-delete-bin-line"
                        aria-hidden="true"
                      />{" "}
                      {deletingId === employee.user_id
                        ? "กำลังลบ..."
                        : "ลบ"}
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {filteredEmployees.length > 0 && (
        <Pagination
          idPrefix="music-school-payroll-employee"
          currentPage={safePage}
          totalItems={filteredEmployees.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
      )}

      <Modal
        open={modalOpen}
        title={editing ? "แก้ไขข้อมูลพนักงาน" : "เพิ่มพนักงานใหม่"}
        onClose={() => {
          if (!submitting) setModalOpen(false);
        }}
        maxWidthClass="max-w-2xl"
      >
        <form
          id="music-school-payroll-employee-form"
          onSubmit={handleSubmit}
          className="music-school-payroll-employee__form space-y-4"
        >
          <div
            id="music-school-payroll-employee-form-user"
            className="music-school-payroll-employee__form-field"
          >
            <Label
              id="music-school-payroll-employee-form-user-label"
              className="music-school-payroll-employee__form-label block text-[#9a9cae]"
            >
              ผู้ใช้ของพนักงาน
            </Label>
            {editing ? (
              <div
                id="music-school-payroll-employee-form-user-locked"
                className="music-school-payroll-employee__form-user-locked mt-1.5 rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2 text-xs lg:text-sm"
              >
                <span
                  id="music-school-payroll-employee-form-user-locked-name"
                  className="music-school-payroll-employee__form-user-locked-name text-[#f5f5f5]"
                >
                  {editing.full_name}
                </span>{" "}
                <span
                  id="music-school-payroll-employee-form-user-locked-email"
                  className="music-school-payroll-employee__form-user-locked-email text-[#6b6e7f]"
                >
                  ({editing.email}) — เปลี่ยนผู้ใช้ไม่ได้เมื่อแก้ไข
                </span>
              </div>
            ) : (
              <SearchableSelect
                id="music-school-payroll-employee-form-user-select"
                value={userId}
                options={userOptions}
                placeholder="เลือกผู้ใช้ (ผู้ดูแล/ครู/พนักงาน)"
                searchPlaceholder="ค้นหาชื่อหรืออีเมล..."
                emptyText="ไม่พบผู้ใช้ที่ตรงกับคำค้นหา"
                onChange={(val) => setUserId(val)}
                triggerClassName="mt-1.5 w-full py-2 text-xs lg:text-sm"
              />
            )}
          </div>

          <div
            id="music-school-payroll-employee-form-position"
            className="music-school-payroll-employee__form-field"
          >
            <Label
              id="music-school-payroll-employee-form-position-label"
              className="music-school-payroll-employee__form-label-2 block text-[#9a9cae]"
            >
              ตำแหน่ง (ไม่บังคับ)
            </Label>
            <SearchableSelect
              id="music-school-payroll-employee-form-position-select"
              value={positionId}
              options={positions}
              placeholder="ไม่ระบุตำแหน่ง"
              searchPlaceholder="ค้นหาตำแหน่ง..."
              emptyText="ไม่พบตำแหน่งที่ใช้งานอยู่"
              onChange={(val) => setPositionId(val)}
              triggerClassName="mt-1.5 w-full py-2 text-xs lg:text-sm"
            />
          </div>

          <div
            id="music-school-payroll-employee-form-grid"
            className="music-school-payroll-employee__form-grid grid gap-4 sm:grid-cols-2"
          >
            <div
              id="music-school-payroll-employee-form-hire"
              className="music-school-payroll-employee__form-field-2"
            >
              <Label
                id="music-school-payroll-employee-form-hire-label"
                className="music-school-payroll-employee__form-label-3 block text-[#9a9cae]"
              >
                วันเริ่มงาน
              </Label>
              <DatePicker
                id="music-school-payroll-employee-form-hire-picker"
                value={hireDate}
                onChange={setHireDate}
                allowClear
                placeholder="เลือกวันเริ่มงาน"
                className="music-school-payroll-employee__form-datepicker mt-1.5 w-full"
              />
            </div>
            <div
              id="music-school-payroll-employee-form-employment"
              className="music-school-payroll-employee__form-field-3"
            >
              <Label
                id="music-school-payroll-employee-form-employment-label"
                htmlFor="music-school-payroll-employee-form-employment-select"
                className="music-school-payroll-employee__form-label-4 block text-[#9a9cae]"
              >
                ประเภทการจ้างงาน
              </Label>
              <select
                id="music-school-payroll-employee-form-employment-select"
                value={employmentType}
                onChange={(e) =>
                  setEmploymentType(e.target.value as EmploymentType)
                }
                className="music-school-payroll-employee__form-select mt-1.5 h-10 w-full rounded-lg border border-[#1e2028] bg-[#16181f] px-2.5 text-xs text-[#f5f5f5] focus:border-[#1b84ff] focus:outline-none lg:text-sm"
              >
                {(
                  Object.keys(EMPLOYMENT_LABELS) as EmploymentType[]
                ).map((type) => (
                  <option
                    key={type}
                    id={`music-school-payroll-employee-form-employment-option-${type}`}
                    className="music-school-payroll-employee__form-option"
                    value={type}
                  >
                    {EMPLOYMENT_LABELS[type]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            id="music-school-payroll-employee-form-grid-2"
            className="music-school-payroll-employee__form-grid-2 grid gap-4 sm:grid-cols-2"
          >
            <div
              id="music-school-payroll-employee-form-salary"
              className="music-school-payroll-employee__form-field-4"
            >
              <Label
                id="music-school-payroll-employee-form-salary-label"
                htmlFor="music-school-payroll-employee-form-salary-input"
                className="music-school-payroll-employee__form-label-5 block text-[#9a9cae]"
              >
                เงินเดือนฐาน (บาท/เดือน)
              </Label>
              <Input
                id="music-school-payroll-employee-form-salary-input"
                type="number"
                min={0}
                step={100}
                required
                value={baseSalary}
                onChange={(e) => setBaseSalary(e.target.value)}
                placeholder="เช่น 18000"
                className="music-school-payroll-employee__form-input mt-1.5 border-[#1e2028] bg-[#16181f]"
              />
            </div>
            <div
              id="music-school-payroll-employee-form-pvd"
              className="music-school-payroll-employee__form-field-5"
            >
              <Label
                id="music-school-payroll-employee-form-pvd-label"
                htmlFor="music-school-payroll-employee-form-pvd-input"
                className="music-school-payroll-employee__form-label-6 block text-[#9a9cae]"
              >
                อัตรา PVD (%)
              </Label>
              <Input
                id="music-school-payroll-employee-form-pvd-input"
                type="number"
                min={0}
                max={15}
                step={1}
                value={pvdRate}
                onChange={(e) => setPvdRate(e.target.value)}
                placeholder="0 หรือ 2–15"
                className="music-school-payroll-employee__form-input-2 mt-1.5 border-[#1e2028] bg-[#16181f]"
              />
            </div>
          </div>

          <label
            id="music-school-payroll-employee-form-insured-label"
            htmlFor="music-school-payroll-employee-form-insured-input"
            className="music-school-payroll-employee__form-insured inline-flex items-center gap-2 text-xs text-[#f5f5f5] lg:text-sm"
          >
            <input
              id="music-school-payroll-employee-form-insured-input"
              name="insured"
              type="checkbox"
              checked={insured}
              onChange={(e) => setInsured(e.target.checked)}
              className="music-school-payroll-employee__form-checkbox h-4 w-4 rounded border-[#1e2028] accent-[#1b84ff]"
            />
            ขึ้นทะเบียนประกันสังคม
          </label>

          <div
            id="music-school-payroll-employee-form-grid-3"
            className="music-school-payroll-employee__form-grid-3 grid gap-4 sm:grid-cols-2"
          >
            <div
              id="music-school-payroll-employee-form-bank-name"
              className="music-school-payroll-employee__form-field-6"
            >
              <Label
                id="music-school-payroll-employee-form-bank-name-label"
                htmlFor="music-school-payroll-employee-form-bank-name-input"
                className="music-school-payroll-employee__form-label-7 block text-[#9a9cae]"
              >
                ชื่อธนาคาร
              </Label>
              <Input
                id="music-school-payroll-employee-form-bank-name-input"
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="เช่น กสิกรไทย"
                className="music-school-payroll-employee__form-input-3 mt-1.5 border-[#1e2028] bg-[#16181f]"
              />
            </div>
            <div
              id="music-school-payroll-employee-form-bank-account"
              className="music-school-payroll-employee__form-field-7"
            >
              <Label
                id="music-school-payroll-employee-form-bank-account-label"
                htmlFor="music-school-payroll-employee-form-bank-account-input"
                className="music-school-payroll-employee__form-label-8 block text-[#9a9cae]"
              >
                เลขบัญชีธนาคาร
              </Label>
              <Input
                id="music-school-payroll-employee-form-bank-account-input"
                type="text"
                inputMode="numeric"
                value={bankAccount}
                onChange={(e) => setBankAccount(e.target.value)}
                placeholder="เช่น 123-4-56789-0"
                className="music-school-payroll-employee__form-input-4 mt-1.5 border-[#1e2028] bg-[#16181f]"
              />
            </div>
          </div>

          <div
            id="music-school-payroll-employee-form-notes"
            className="music-school-payroll-employee__form-field-8"
          >
            <Label
              id="music-school-payroll-employee-form-notes-label"
              htmlFor="music-school-payroll-employee-form-notes-textarea"
              className="music-school-payroll-employee__form-label-9 block text-[#9a9cae]"
            >
              หมายเหตุ
            </Label>
            <Textarea
              id="music-school-payroll-employee-form-notes-textarea"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="เช่น โบนัสประจำปี, เงื่อนไขการจ้างเพิ่มเติม"
              className="music-school-payroll-employee__form-textarea mt-1.5 min-h-0 border-[#1e2028] bg-[#16181f]"
            />
          </div>

          {formError && (
            <p
              id="music-school-payroll-employee-form-error"
              className="music-school-payroll-employee__form-error rounded-lg bg-[#f8285a]/15 px-3 py-2 text-xs lg:text-sm text-[#f8285a]"
            >
              {formError}
            </p>
          )}

          <div
            id="music-school-payroll-employee-form-actions"
            className="music-school-payroll-employee__form-actions flex justify-end gap-2 border-t border-[#1e2028] pt-4"
          >
            <Button
              id="music-school-payroll-employee-form-cancel-btn"
              type="button"
              variant="destructive"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
              className="music-school-payroll-employee__form-btn"
            >
              ยกเลิก
            </Button>
            <Button
              id="music-school-payroll-employee-form-submit-btn"
              type="submit"
              disabled={submitting}
              className="music-school-payroll-employee__form-btn-2 gap-1.5"
            >
              <i
                id="music-school-payroll-employee-form-submit-icon"
                className="music-school-payroll-employee__form-icon ri-check-line"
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
