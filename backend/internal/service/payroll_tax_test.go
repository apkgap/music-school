package service

import (
	"testing"

	"music-school-backend/internal/model"
)

func fixed50k(month int, ytdTax, ytdSpecial float64) PaySlipInput {
	return PaySlipInput{
		Year: 2025, Month: month,
		BaseSalary: 50_000,
		Insured:    true,
		YTDRegular: 50_000 * float64(month-1),
		YTDSpecial: ytdSpecial,
		YTDTax:     ytdTax,
	}
}

func TestWithholdingRDExampleMonthly(t *testing.T) {
	// RD/iTAX worked example: salary 50,000 -> 20,600/yr -> 1,716.66 Jan-Nov.
	const perMonth = 1716.66
	ytdTax := 0.0
	for m := 1; m <= 11; m++ {
		in := fixed50k(m, ytdTax, 0)
		out := computePaySlip(in)
		if out.Tax != perMonth {
			t.Fatalf("month %d tax = %.2f, want %.2f", m, out.Tax, perMonth)
		}
		ytdTax = out.YTDTax
	}
	if ytdTax != 18_883.26 {
		t.Fatalf("ytd tax after Nov = %.2f, want 18883.26", ytdTax)
	}
	dec := computePaySlip(fixed50k(12, ytdTax, 0))
	if dec.Tax != 1716.74 {
		t.Fatalf("december true-up = %.2f, want 1716.74", dec.Tax)
	}
}

func TestWithholdingBonusIncrement(t *testing.T) {
	// 50,000 salary + 100,000 bonus in March => 1,716.66 + 11,550.
	in := fixed50k(3, 2*1716.66, 0)
	in.Bonus = 100_000
	out := computePaySlip(in)
	if out.Tax != 13_266.66 {
		t.Fatalf("march with bonus tax = %.2f, want 13266.66", out.Tax)
	}
	// April with 30,000 OT on top => 1,716.66 + 4,500 increment.
	in2 := fixed50k(4, out.YTDTax, 100_000)
	in2.Overtime = 30_000
	out2 := computePaySlip(in2)
	if out2.Tax != 6_216.66 {
		t.Fatalf("april with OT tax = %.2f, want 6216.66", out2.Tax)
	}
}

func TestSocialSecurityCaps(t *testing.T) {
	low := computePaySlip(PaySlipInput{Year: 2025, Month: 1, BaseSalary: 1_200, Insured: true})
	if low.SSEmployee != 82.50 {
		t.Fatalf("floor SS = %.2f, want 82.50", low.SSEmployee)
	}
	high := computePaySlip(PaySlipInput{Year: 2025, Month: 1, BaseSalary: 60_000, Insured: true})
	if high.SSEmployee != 750 || high.SSEmployer != 750 {
		t.Fatalf("2025 ceiling SS = %.2f/%.2f, want 750/750", high.SSEmployee, high.SSEmployer)
	}
	future := computePaySlip(PaySlipInput{Year: 2026, Month: 1, BaseSalary: 60_000, Insured: true})
	if future.SSEmployee != 875 {
		t.Fatalf("2026 ceiling SS = %.2f, want 875", future.SSEmployee)
	}
}

func TestPerDiemExcludedFromTaxAndSS(t *testing.T) {
	in := fixed50k(1, 0, 0)
	in.PerDiem = 5_000
	out := computePaySlip(in)
	if out.TaxableIncome != 50_000 {
		t.Fatalf("taxable = %.2f, want 50000", out.TaxableIncome)
	}
	if out.NetPay != 50_000+5_000-750-1716.66 {
		t.Fatalf("net = %.2f, want %0.2f", out.NetPay, 50_000+5_000-750-1716.66)
	}
}

func TestAnnualExtraAllowances(t *testing.T) {
	emp := model.EmployeeProfile{
		DepSpouse: 1, DepChildren: 3, DepParents: 2,
		AllowHousing: 240_000, AllowInsurance: 80_000,
		AllowEducation: 40_000, AllowOther: 12_000,
	}
	// 60,000 spouse + 3x30,000 children + 2x30,000 parents
	// + housing capped at 100,000 + insurance 80,000 + education + other.
	const want = 60_000.0 + 90_000.0 + 60_000.0 + 100_000.0 + 80_000.0 + 40_000.0 + 12_000.0
	if got := annualExtraAllowances(emp); got != want {
		t.Fatalf("annualExtraAllowances = %.2f, want %.2f", got, want)
	}
	if got := annualExtraAllowances(model.EmployeeProfile{}); got != 0 {
		t.Fatalf("empty profile allowances = %.2f, want 0", got)
	}
}

func TestExtraAllowancesReduceWithholding(t *testing.T) {
	// 50,000 salary with one declared child (30,000/yr): the annual base
	// drops from 431,000 to 401,000, tax from 20,600 to 17,600, so the
	// month-1 withholding falls from 1,716.66 to 1,466.66.
	in := fixed50k(1, 0, 0)
	in.ExtraAllowances = 30_000
	out := computePaySlip(in)
	if out.Tax != 1_466.66 {
		t.Fatalf("tax with child allowance = %.2f, want 1466.66", out.Tax)
	}
	// Social security and net pay react as well: deductions fall too.
	if out.NetPay != 50_000-750-1_466.66 {
		t.Fatalf("net = %.2f, want %.2f", out.NetPay, 50_000-750-1_466.66)
	}
}

func TestPVDBothSides(t *testing.T) {
	in := fixed50k(1, 0, 0)
	in.PVDRate = 5
	out := computePaySlip(in)
	if out.PVDEmployee != 2_500 || out.PVDEmployer != 2_500 {
		t.Fatalf("PVD = %.2f/%.2f, want 2500/2500", out.PVDEmployee, out.PVDEmployer)
	}
	// PVD layer shaves the tax allowance slightly vs the no-PVD slip.
	if out.Tax >= 1716.66 {
		t.Fatalf("PVD should reduce withholding, got %.2f", out.Tax)
	}
}
