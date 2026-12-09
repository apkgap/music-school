"use client";

import type { AnnualIncomeRow, Payslip } from "@/types/models";

const amountLabel = (amount: number): string =>
  `฿${amount.toLocaleString("th-TH")}`;

interface PaySlipSheetProps {
  payslip?: Payslip;
  annual?: AnnualIncomeRow;
  periodLabel: string;
  mode?: "slip" | "withholding";
}

export default function PaySlipSheet({
  payslip,
  annual,
  periodLabel,
  mode = "slip",
}: PaySlipSheetProps) {
  const isWithholding = mode === "withholding";
  const docTitle = isWithholding
    ? "หนังสือรับรองการหักภาษี ณ ที่จ่าย (50 ทวิ)"
    : "สลิปเงินเดือน";
  const personName = isWithholding
    ? annual?.employee_name ?? "-"
    : payslip?.employee_name ?? "-";
  const personMeta = isWithholding
    ? `รหัสพนักงาน ${annual?.employee_id ?? "-"}`
    : `${payslip?.position_name || "-"} · รหัสพนักงาน ${payslip?.employee_id ?? "-"}`;
  const hasData = isWithholding ? Boolean(annual) : Boolean(payslip);

  const incomeItems: { label: string; value: number }[] = payslip
    ? [
        { label: "เงินเดือนฐาน", value: payslip.base_salary },
        { label: "ค่าล่วงเวลา (OT)", value: payslip.overtime },
        { label: "ค่าเข้ากะ", value: payslip.shift_allowance },
        { label: "คอมมิชชัน", value: payslip.commission },
        { label: "โบนัส", value: payslip.bonus },
        { label: "เบี้ยเลี้ยง", value: payslip.per_diem },
        { label: "รายได้อื่น ๆ", value: payslip.other_earnings },
      ]
    : [];

  const deductionItems: { label: string; value: number }[] = payslip
    ? [
        { label: "ประกันสังคม (ลูกจ้าง)", value: payslip.ss_employee },
        { label: "กองทุนสำรองเลี้ยงชีพ", value: payslip.pvd_employee },
        { label: "ภาษีหัก ณ ที่จ่าย", value: payslip.tax_amount },
        { label: "หักอื่น ๆ", value: payslip.other_deductions },
      ]
    : [];

  const annualItems: { label: string; value: number }[] = annual
    ? [
        {
          label: "เงินได้พึงประเมินตามมาตรา 40(1) ทั้งปี",
          value: annual.taxable_income,
        },
        { label: "เงินได้ที่ได้รับยกเว้น", value: annual.exempt_income },
        { label: "เบี้ยประกันสังคมที่จ่ายสมทบ", value: annual.ss_employee },
        {
          label: "กองทุนสำรองเลี้ยงชีพ (ลูกจ้าง)",
          value: annual.pvd_employee,
        },
        { label: "เงินหักอื่น ๆ", value: annual.other_deductions },
        { label: "ภาษีที่หักนำส่งแล้วทั้งปี", value: annual.tax_paid },
      ]
    : [];

  return (
    <div
      id="music-school-payslip-sheet"
      className="music-school-payslip-sheet music-school-print-root mx-auto w-full max-w-[520px] rounded-2xl bg-white p-6 text-[#0d0e12]"
    >
      <div
        id="music-school-payslip-sheet-header"
        className="music-school-payslip-sheet__header border-b border-[#e4e5ea] pb-4 text-center"
      >
        <p
          id="music-school-payslip-sheet-school"
          className="music-school-payslip-sheet__school text-sm font-semibold tracking-tight"
        >
          โรงเรียนสอนดนตรี
        </p>
        <h3
          id="music-school-payslip-sheet-title"
          className="music-school-payslip-sheet__title mt-1 text-base font-semibold"
        >
          {docTitle}
        </h3>
        <p
          id="music-school-payslip-sheet-period"
          className="music-school-payslip-sheet__period mt-0.5 text-xs text-[#5f6270]"
        >
          {periodLabel}
        </p>
      </div>

      {!hasData ? (
        <p
          id="music-school-payslip-sheet-missing"
          className="music-school-payslip-sheet__missing py-10 text-center text-xs text-[#5f6270]"
        >
          ไม่มีข้อมูลสำหรับออกเอกสาร
        </p>
      ) : (
        <>
          <div
            id="music-school-payslip-sheet-meta"
            className="music-school-payslip-sheet__meta mt-4 flex items-baseline justify-between gap-3"
          >
            <p
              id="music-school-payslip-sheet-meta-name"
              className="music-school-payslip-sheet__meta-name text-sm font-semibold"
            >
              {personName}
            </p>
            <p
              id="music-school-payslip-sheet-meta-sub"
              className="music-school-payslip-sheet__meta-sub text-right text-[11px] text-[#5f6270]"
            >
              {personMeta}
            </p>
          </div>

          {isWithholding ? (
            <div
              id="music-school-payslip-sheet-annual"
              className="music-school-payslip-sheet__annual mt-4 space-y-1.5"
            >
              {annualItems.map((item, _idx) => (
                <div
                  key={item.label}
                  id={`music-school-payslip-sheet-annual-row-${_idx}`}
                  className="music-school-payslip-sheet__annual-row flex items-baseline justify-between gap-3"
                >
                  <span
                    id={`music-school-payslip-sheet-annual-label-${_idx}`}
                    className="music-school-payslip-sheet__annual-label text-xs text-[#3c3f4c]"
                  >
                    {item.label}
                  </span>
                  <span
                    id={`music-school-payslip-sheet-annual-value-${_idx}`}
                    className="music-school-payslip-sheet__annual-value text-xs font-semibold tabular-nums"
                  >
                    {amountLabel(item.value)}
                  </span>
                </div>
              ))}
              <p
                id="music-school-payslip-sheet-annual-months"
                className="music-school-payslip-sheet__annual-months pt-1 text-[11px] text-[#5f6270]"
              >
                จำนวนเดือนที่จ่ายเงินได้ในปีภาษีนี้: {annual?.months_paid ?? 0}{" "}
                เดือน
              </p>
            </div>
          ) : (
            <div
              id="music-school-payslip-sheet-columns"
              className="music-school-payslip-sheet__columns mt-4 grid grid-cols-2 gap-4"
            >
              <div
                id="music-school-payslip-sheet-income"
                className="music-school-payslip-sheet__income space-y-1"
              >
                <p
                  id="music-school-payslip-sheet-income-title"
                  className="music-school-payslip-sheet__income-title border-b border-[#e4e5ea] pb-1 text-xs font-semibold"
                >
                  รายรับ
                </p>
                {incomeItems.map((item, _idx) => (
                  <div
                    key={item.label}
                    id={`music-school-payslip-sheet-income-row-${_idx}`}
                    className="music-school-payslip-sheet__income-row flex items-baseline justify-between gap-2"
                  >
                    <span
                      id={`music-school-payslip-sheet-income-label-${_idx}`}
                      className="music-school-payslip-sheet__income-label text-[11px] text-[#3c3f4c]"
                    >
                      {item.label}
                    </span>
                    <span
                      id={`music-school-payslip-sheet-income-value-${_idx}`}
                      className="music-school-payslip-sheet__income-value text-[11px] tabular-nums"
                    >
                      {amountLabel(item.value)}
                    </span>
                  </div>
                ))}
                <div
                  id="music-school-payslip-sheet-income-total"
                  className="music-school-payslip-sheet__income-total flex items-baseline justify-between gap-2 border-t border-[#e4e5ea] pt-1"
                >
                  <span
                    id="music-school-payslip-sheet-income-total-label"
                    className="music-school-payslip-sheet__income-total-label text-xs font-semibold"
                  >
                    รวมรายรับ
                  </span>
                  <span
                    id="music-school-payslip-sheet-income-total-value"
                    className="music-school-payslip-sheet__income-total-value text-xs font-semibold tabular-nums"
                  >
                    {amountLabel(payslip?.total_earnings ?? 0)}
                  </span>
                </div>
              </div>

              <div
                id="music-school-payslip-sheet-deductions"
                className="music-school-payslip-sheet__deductions space-y-1"
              >
                <p
                  id="music-school-payslip-sheet-deductions-title"
                  className="music-school-payslip-sheet__deductions-title border-b border-[#e4e5ea] pb-1 text-xs font-semibold"
                >
                  รายการหัก
                </p>
                {deductionItems.map((item, _idx) => (
                  <div
                    key={item.label}
                    id={`music-school-payslip-sheet-deduction-row-${_idx}`}
                    className="music-school-payslip-sheet__deduction-row flex items-baseline justify-between gap-2"
                  >
                    <span
                      id={`music-school-payslip-sheet-deduction-label-${_idx}`}
                      className="music-school-payslip-sheet__deduction-label text-[11px] text-[#3c3f4c]"
                    >
                      {item.label}
                    </span>
                    <span
                      id={`music-school-payslip-sheet-deduction-value-${_idx}`}
                      className="music-school-payslip-sheet__deduction-value text-[11px] tabular-nums"
                    >
                      {amountLabel(item.value)}
                    </span>
                  </div>
                ))}
                <div
                  id="music-school-payslip-sheet-deductions-total"
                  className="music-school-payslip-sheet__deductions-total flex items-baseline justify-between gap-2 border-t border-[#e4e5ea] pt-1"
                >
                  <span
                    id="music-school-payslip-sheet-deductions-total-label"
                    className="music-school-payslip-sheet__deductions-total-label text-xs font-semibold"
                  >
                    รวมรายการหัก
                  </span>
                  <span
                    id="music-school-payslip-sheet-deductions-total-value"
                    className="music-school-payslip-sheet__deductions-total-value text-xs font-semibold tabular-nums"
                  >
                    {amountLabel(payslip?.total_deductions ?? 0)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {!isWithholding && (
            <>
              <div
                id="music-school-payslip-sheet-divider"
                className="music-school-payslip-sheet__divider mt-4 border-t border-dashed border-[#c3c5cf]"
              />
              <div
                id="music-school-payslip-sheet-net"
                className="music-school-payslip-sheet__net mt-3 flex items-baseline justify-between gap-3"
              >
                <span
                  id="music-school-payslip-sheet-net-label"
                  className="music-school-payslip-sheet__net-label text-sm font-semibold"
                >
                  ยอดสุทธิที่ได้รับ
                </span>
                <span
                  id="music-school-payslip-sheet-net-value"
                  className="music-school-payslip-sheet__net-value text-2xl font-semibold tabular-nums"
                >
                  {amountLabel(payslip?.net_pay ?? 0)}
                </span>
              </div>
              <p
                id="music-school-payslip-sheet-ytd"
                className="music-school-payslip-sheet__ytd mt-2 text-[11px] text-[#5f6270]"
              >
                สะสมทั้งปี — เงินได้{" "}
                {amountLabel(
                  (payslip?.ytd_regular ?? 0) + (payslip?.ytd_special ?? 0)
                )}{" "}
                · ภาษีที่หักไว้ {amountLabel(payslip?.ytd_tax ?? 0)}
              </p>
            </>
          )}

          {isWithholding && (
            <div
              id="music-school-payslip-sheet-signatures"
              className="music-school-payslip-sheet__signatures mt-10 grid grid-cols-2 gap-6 text-center text-[11px] text-[#5f6270]"
            >
              <div
                id="music-school-payslip-sheet-signature-issuer"
                className="music-school-payslip-sheet__signature-issuer"
              >
                <div
                  id="music-school-payslip-sheet-signature-line-issuer"
                  className="music-school-payslip-sheet__signature-line-issuer border-t border-[#c3c5cf] pt-1.5"
                >
                  ลงชื่อ ............................................
                </div>
                <p
                  id="music-school-payslip-sheet-signature-role-issuer"
                  className="music-school-payslip-sheet__signature-role-issuer mt-1"
                >
                  ผู้จ่ายเงินได้ (ผู้หัก)
                </p>
              </div>
              <div
                id="music-school-payslip-sheet-signature-receiver"
                className="music-school-payslip-sheet__signature-receiver"
              >
                <div
                  id="music-school-payslip-sheet-signature-line-receiver"
                  className="music-school-payslip-sheet__signature-line-receiver border-t border-[#c3c5cf] pt-1.5"
                >
                  ลงชื่อ ............................................
                </div>
                <p
                  id="music-school-payslip-sheet-signature-role-receiver"
                  className="music-school-payslip-sheet__signature-role-receiver mt-1"
                >
                  ผู้รับเงินได้
                </p>
              </div>
            </div>
          )}
        </>
      )}

      <p
        id="music-school-payslip-sheet-footer"
        className="music-school-payslip-sheet__footer mt-6 border-t border-[#e4e5ea] pt-3 text-center text-[10px] text-[#8a8d99]"
      >
        เอกสารนี้สร้างจากระบบบริหารโรงเรียนสอนดนตรี
      </p>
    </div>
  );
}
