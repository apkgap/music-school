package service

import (
	"math"

	"music-school-backend/internal/model"
)

// Thai statutory payroll engine (ภ.ง.ด.1 / ประกันสังคม ม.33 / กบช. PVD).
//
// Assumptions encoded here (tax year 2568 rules, effective-dated):
//   - เงินได้ 40(1): expense = min(50%, 100,000); personal allowance 60,000.
//   - Withholding follows the cumulative RD practice (คำสั่งกรมสรรพากร ป.96/2543):
//     regular pay is annualised as monthly x 12, variable items (OT, commission,
//     bonus, other) are added at their YTD actual value; the month's tax is the
//     base monthly amount plus the incremental jump of the cumulative tax, and
//     month 12 trues-up against what was already withheld in the year.
//   - เบี้ยเลี้ยงเดินทาง (per_diem) is treated as bona-fide reimbursement:
//     paid in net but excluded from the PIT base and from the social-security
//     wage, per ม.42(1). Flat "per diem" abuse is out of scope.
//   - Annual allowance layers: personal 60,000, social-security actual
//     (<= ceiling x rate x 12), PVD first 10,000 layer, and the employee's
//     own ลดหย่อน from แบบ ล.ย.01 (spouse/children/parents plus capped
//     housing/insurance/education/other allowances) supplied per slip.

type payBand struct {
	top  float64
	rate float64
}

// pitBands returns the progressive Personal Income Tax bands (ม.48 plus the
// first-150,000 exemption of พ.ร.ฎ. 470) for a Gregorian tax year.
func pitBands(year int) []payBand {
	// Unchanged for 2024-2026+; keyed by year so future Royal Decrees slot in.
	_ = year
	return []payBand{
		{150_000, 0.00},
		{300_000, 0.05},
		{500_000, 0.10},
		{750_000, 0.15},
		{1_000_000, 0.20},
		{2_000_000, 0.25},
		{5_000_000, 0.30},
		{math.Inf(1), 0.35},
	}
}

// ssLimits returns the social-security wage floor, wage ceiling and the
// per-side contribution rate (ม.33) for a wage year. Keyed per กฎกระทรวง
// effective 1 Jan 2569 (2026) onwards.
func ssLimits(year int) (floor, ceiling, rate float64) {
	switch {
	case year <= 2025:
		return 1_650, 15_000, 0.05
	case year <= 2028:
		return 1_650, 17_500, 0.05
	case year <= 2031:
		return 1_650, 20_000, 0.05
	default:
		return 1_650, 23_000, 0.05
	}
}

// trunc2 truncates to satang without ever rounding up (RD withholding rule).
func trunc2(v float64) float64 {
	return math.Floor(v*100+1e-9) / 100
}

// round2 rounds half-up to satang for money totals.
func round2(v float64) float64 {
	return math.Round(v*100) / 100
}

// annualTaxOnNet applies the progressive bands to net taxable income.
func annualTaxOnNet(year int, net float64) float64 {
	if net <= 0 {
		return 0
	}
	var tax, lower float64
	for _, band := range pitBands(year) {
		if net <= band.top {
			tax += (net - lower) * band.rate
			return tax
		}
		tax += (band.top - lower) * band.rate
		lower = band.top
	}
	return tax
}

// PaySlipInput is everything the engine needs for one employee-period.
type PaySlipInput struct {
	Year  int // Gregorian wage year of the run
	Month int // 1-12 calendar month of the run (period index n)

	BaseSalary     float64
	Overtime       float64
	ShiftAllowance float64
	Commission     float64
	Bonus          float64
	PerDiem        float64
	OtherEarnings  float64
	OtherDeductions float64 // legal extra deductions (กยศ., court orders, ...)

	Insured  bool
	PVDRate  float64 // percent, 0 or 2-15

	// ExtraAllowances is the annual value of employee-declared deductions
	// (แบบ ล.ย.01: spouse/children/parents/housing/insurance/education/other)
	// already capped per rule by the caller; added on top of the standard
	// 60,000 personal + social-security + PVD layers.
	ExtraAllowances float64

	// YTD state from earlier payslips of the same calendar year,
	// excluding the period being computed.
	YTDRegular float64 // regular pay items (base+shift) paid so far
	YTDSpecial float64 // OT+commission+bonus+other paid so far
	YTDTax     float64 // withholding already computed so far
}

// PaySlipAmounts are the computed slip figures.
type PaySlipAmounts struct {
	TotalEarnings  float64
	TaxableIncome  float64 // this period's PIT base (excludes per diem)
	SSEmployee     float64
	SSEmployer     float64
	PVDEmployee    float64
	PVDEmployer    float64
	Tax            float64
	TotalDeductions float64
	NetPay         float64
	YTDRegular     float64 // carry-forward state including this slip
	YTDSpecial     float64
	YTDTax         float64
}

// computePaySlip derives statutory amounts for one payslip using the
// cumulative withholding method described above.
func computePaySlip(in PaySlipInput) PaySlipAmounts {
	floor, ceiling, ssRate := ssLimits(in.Year)

	regular := in.BaseSalary + in.ShiftAllowance
	special := in.Overtime + in.Commission + in.Bonus + in.OtherEarnings
	// Social-security "ค่าจ้าง": regular + OT + commission (bonus excluded,
	// per SSO guidance one-off annual bonus is not wages).
	ssWage := regular + in.Overtime + in.Commission
	taxable := regular + special // per diem excluded (ม.42(1))

	totalEarnings := taxable + in.PerDiem

	var out PaySlipAmounts
	out.TotalEarnings = round2(totalEarnings)
	out.TaxableIncome = round2(taxable)

	if in.Insured && ssWage > 0 {
		base := math.Min(math.Max(ssWage, floor), ceiling)
		ss := trunc2(base * ssRate)
		out.SSEmployee = ss
		out.SSEmployer = ss
	}

	if in.PVDRate > 0 {
		pvd := trunc2(ssWage * in.PVDRate / 100)
		out.PVDEmployee = pvd
		out.PVDEmployer = pvd
	}

	// --- withholding (cumulative) ---
	newRegular := in.YTDRegular + regular
	newSpecial := in.YTDSpecial + special
	_, ssCeil, ssRateY := ssLimits(in.Year)
	ssAllowance := 0.0
	if in.Insured {
		ssAllowance = ssCeil * ssRateY * 12
	}
	pvdAllowance := math.Min(in.PVDRate/100*regular*12, 10_000)
	extraAllowance := math.Max(0, in.ExtraAllowances)

	expense := func(annual float64) float64 { return math.Min(annual*0.5, 100_000) }
	allowances := func() float64 { return 60_000 + ssAllowance + pvdAllowance + extraAllowance }

	taxRegularOnly := annualTaxOnNet(in.Year,
		math.Max(0, regular*12-expense(regular*12)-allowances()))
	baseMonthly := trunc2(taxRegularOnly / 12)

	annualWithSpecial := regular*12 + newSpecial
	taxFull := annualTaxOnNet(in.Year,
		math.Max(0, annualWithSpecial-expense(regular*12)-allowances()))
	prevAnnualWithSpecial := regular*12 + in.YTDSpecial
	taxFullPrev := annualTaxOnNet(in.Year,
		math.Max(0, prevAnnualWithSpecial-expense(regular*12)-allowances()))

	if in.Month >= 12 {
		// December true-up: remainder of the cumulative annual tax.
		out.Tax = round2(math.Max(0, taxFull-in.YTDTax))
	} else {
		out.Tax = round2(baseMonthly + math.Max(0, taxFull-taxFullPrev))
	}

	out.TotalDeductions = round2(out.SSEmployee + out.PVDEmployee + out.Tax + in.OtherDeductions)
	out.NetPay = round2(totalEarnings - out.TotalDeductions)
	out.YTDRegular = round2(newRegular)
	out.YTDSpecial = round2(newSpecial)
	out.YTDTax = round2(in.YTDTax + out.Tax)
	return out
}

// annualExtraAllowances converts an employee's แบบ ล.ย.01 declarations into
// the annual deduction value fed to the withholding engine (บาท/ปี):
//   - spouse 60,000; children 30,000 each; parents 30,000 each
//   - housing and medical/insurance allowances capped at 100,000 each
//   - education and other declared allowances at actual value
//
// The engine adds this on top of the personal 60,000, social-security and
// PVD layers it already grants, so callers must not double-count those.
func annualExtraAllowances(emp model.EmployeeProfile) float64 {
	total := float64(emp.DepSpouse)*60_000 +
		float64(emp.DepChildren)*30_000 +
		float64(emp.DepParents)*30_000
	total += math.Min(emp.AllowHousing, 100_000)
	total += math.Min(emp.AllowInsurance, 100_000)
	total += emp.AllowEducation + emp.AllowOther
	return total
}
