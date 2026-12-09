package service

import (
	"encoding/json"
	"math"
	"testing"

	"music-school-backend/internal/model"
)

func almostEqual(got, want float64) bool {
	return math.Abs(got-want) < 0.0005
}

func TestRenewalRate(t *testing.T) {
	cases := []struct {
		name        string
		newStudents int
		renewals    int
		want        float64
	}{
		{"no purchases", 0, 0, 0},
		{"only new students", 4, 0, 0},
		{"only renewals", 0, 3, 100},
		{"one renewal in three", 2, 1, 33.3},
		{"eight renewals in fifteen", 7, 8, 53.3},
		{"exact half", 3, 3, 50},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := renewalRate(tc.newStudents, tc.renewals)
			if !almostEqual(got, tc.want) {
				t.Fatalf("renewalRate(%d, %d) = %.4f, want %.1f", tc.newStudents, tc.renewals, got, tc.want)
			}
		})
	}
}

func TestFinalizeFinanceTotals(t *testing.T) {
	totals := model.FinanceTotals{
		Revenue:      100_000.004,
		TeacherGross: 40_000.001,
		TeacherTax:   2_000.004,
		TeacherNet:   38_000.004,
		StaffCost:    12_345.674,
		NewStudents:  3,
		Renewals:     2,
	}
	finalizeFinanceTotals(&totals)

	if !almostEqual(totals.Revenue, 100_000) {
		t.Errorf("revenue = %v, want 100000", totals.Revenue)
	}
	if !almostEqual(totals.TeacherNet, 38_000) {
		t.Errorf("teacher_net = %v, want 38000", totals.TeacherNet)
	}
	if !almostEqual(totals.StaffCost, 12_345.67) {
		t.Errorf("staff_cost = %v, want 12345.67", totals.StaffCost)
	}
	// Profit is revenue minus what teachers and staff actually take home.
	if !almostEqual(totals.NetProfit, 49_654.33) {
		t.Errorf("net_profit = %v, want 49654.33", totals.NetProfit)
	}
	if !almostEqual(totals.RenewalRate, 40) {
		t.Errorf("renewal_rate = %v, want 40", totals.RenewalRate)
	}
}

func TestFinanceAnalyticsJSONShape(t *testing.T) {
	payload := model.FinanceAnalytics{
		Year: 2026,
		Monthly: []model.FinanceMonth{{
			Month:         "2026-01",
			FinanceTotals: model.FinanceTotals{Revenue: 1_000, RenewalRate: 40},
		}},
		ByMethod: []model.MethodRevenue{{Method: "cash", Label: "เงินสด", Total: 1_000, Count: 1}},
		ByCourse: []model.CourseRevenue{{Course: "เปียโน", Total: 1_000}},
		Teachers: []model.TeacherCostRow{{TeacherName: "ครู", Gross: 100, Tax: 10, Net: 90}},
		Totals:   model.FinanceTotals{Revenue: 1_000, RenewalRate: 40},
	}

	raw, err := json.Marshal(payload)
	if err != nil {
		t.Fatalf("marshal finance analytics: %v", err)
	}
	var decoded map[string]json.RawMessage
	if err := json.Unmarshal(raw, &decoded); err != nil {
		t.Fatalf("unmarshal finance analytics: %v", err)
	}
	for _, key := range []string{"year", "monthly", "by_method", "by_course", "teachers", "totals"} {
		if _, ok := decoded[key]; !ok {
			t.Errorf("payload missing top-level key %q", key)
		}
	}

	measures := []string{
		"revenue", "teacher_gross", "teacher_tax", "teacher_net", "staff_cost",
		"net_profit", "new_students", "renewals", "renewal_rate",
	}
	rawMonth, err := json.Marshal(payload.Monthly[0])
	if err != nil {
		t.Fatalf("marshal month row: %v", err)
	}
	var monthRow map[string]json.RawMessage
	if err := json.Unmarshal(rawMonth, &monthRow); err != nil {
		t.Fatalf("unmarshal month row: %v", err)
	}
	if _, ok := monthRow["month"]; !ok {
		t.Errorf("month row missing \"month\" key")
	}
	for _, key := range measures {
		if _, ok := monthRow[key]; !ok {
			t.Errorf("month row missing key %q", key)
		}
	}
	var totalsRow map[string]json.RawMessage
	if err := json.Unmarshal(decoded["totals"], &totalsRow); err != nil {
		t.Fatalf("unmarshal totals: %v", err)
	}
	for _, key := range measures {
		if _, ok := totalsRow[key]; !ok {
			t.Errorf("totals missing key %q", key)
		}
	}
	if _, ok := totalsRow["month"]; ok {
		t.Errorf("totals should not carry a \"month\" key")
	}
}

func TestStudentAgeBucketJSONShape(t *testing.T) {
	instrument := "piano"
	students := model.BucketCount{Label: "4-6 ปี", Sub: "ปฐมวัย", Count: 3, TopInstrument: &instrument}
	staff := model.BucketCount{Label: "25–29", Count: 4}

	rawStudent, err := json.Marshal(students)
	if err != nil {
		t.Fatalf("marshal student bucket: %v", err)
	}
	if string(rawStudent) != `{"label":"4-6 ปี","count":3,"sub":"ปฐมวัย","top_instrument":"piano"}` {
		t.Errorf("student bucket = %s", rawStudent)
	}
	rawStaff, err := json.Marshal(staff)
	if err != nil {
		t.Fatalf("marshal staff bucket: %v", err)
	}
	if string(rawStaff) != `{"label":"25–29","count":4}` {
		t.Errorf("staff bucket = %s", rawStaff)
	}
}
