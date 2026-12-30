package ledger

import (
	"strings"
	"testing"
)

func TestParseAmount(t *testing.T) {
	cases := map[string]Cents{
		"1200":      120000,
		"1,200.5":   120050,
		"0.75":      75,
		".5":        50,
		"-10.25":    -1025,
		" 3000 ":    300000,
		"12,34,567": 123456700,
	}
	for in, want := range cases {
		got, err := ParseAmount(in)
		if err != nil || got != want {
			t.Errorf("ParseAmount(%q) = %d, %v; want %d", in, got, err, want)
		}
	}
	for _, bad := range []string{"", "abc", "1.234", "1."} {
		if _, err := ParseAmount(bad); err == nil {
			t.Errorf("ParseAmount(%q) should fail", bad)
		}
	}
}

func TestCentsString(t *testing.T) {
	cases := map[Cents]string{0: "0.00", 5: "0.05", 120050: "1,200.50", -99999999: "-999,999.99"}
	for in, want := range cases {
		if got := in.String(); got != want {
			t.Errorf("Cents(%d) = %q, want %q", in, got, want)
		}
	}
}

func TestReadCSV(t *testing.T) {
	in := `date,paid_by,amount,split_between,note
# comments are skipped
2026-12-28,Ram,3000,Ram;Sita;Hari,hotel
2026-12-28,Sita,1200,all,dinner
`
	got, err := ReadCSV(strings.NewReader(in))
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 {
		t.Fatalf("got %d expenses, want 2", len(got))
	}
	if got[0].PaidBy != "Ram" || got[0].Amount != 300000 || len(got[0].Split) != 3 {
		t.Errorf("first row parsed wrong: %+v", got[0])
	}
	if got[1].Split != nil {
		t.Errorf("\"all\" should leave Split empty, got %v", got[1].Split)
	}
}

func TestReadCSVErrorsNameTheLine(t *testing.T) {
	in := "date,paid_by,amount,split_between\n2026-01-01,Ram,12x,all\n"
	_, err := ReadCSV(strings.NewReader(in))
	if err == nil || !strings.Contains(err.Error(), "line 2") {
		t.Fatalf("want error naming line 2, got %v", err)
	}
}

func TestReadCSVMissingColumn(t *testing.T) {
	_, err := ReadCSV(strings.NewReader("date,paid_by,amount\n"))
	if err == nil || !strings.Contains(err.Error(), "split_between") {
		t.Fatalf("want missing column error, got %v", err)
	}
}

func TestCentsLakh(t *testing.T) {
	cases := map[Cents]string{
		99900:       "999.00",
		100000:      "1,000.00",
		10000000:    "1,00,000.00",
		123456789:   "12,34,567.89",
		-1000000000: "-1,00,00,000.00",
	}
	for in, want := range cases {
		if got := in.Lakh(); got != want {
			t.Errorf("Cents(%d).Lakh() = %q, want %q", in, got, want)
		}
	}
}
