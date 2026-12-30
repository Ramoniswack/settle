package main

import (
	"bytes"
	"strings"
	"testing"
)

const trip = `date,paid_by,amount,split_between,note
2026-12-28,Ram,3000,Ram;Sita;Hari,hotel
2026-12-28,Sita,1200,all,dinner
2026-12-29,Hari,450,Sita;Hari,boat
`

func TestRunFromStdin(t *testing.T) {
	var out, errOut bytes.Buffer
	code := run([]string{"-"}, strings.NewReader(trip), &out, &errOut)
	if code != 0 {
		t.Fatalf("exit %d: %s", code, errOut.String())
	}
	want := `Total spent 4,650.00 across 3 expenses

Balances
  Ram   +1,600.00
  Sita    -425.00
  Hari  -1,175.00

Payments (2)
  Hari  pays  Ram  1,175.00
  Sita  pays  Ram    425.00
`
	if out.String() != want {
		t.Errorf("got:\n%s\nwant:\n%s", out.String(), want)
	}
}

func TestCurrencyAndLakh(t *testing.T) {
	var out bytes.Buffer
	in := "date,paid_by,amount,split_between\nd,A,250000,A;B\n"
	run([]string{"-currency", "Rs", "-lakh", "-"}, strings.NewReader(in), &out, &bytes.Buffer{})
	if !strings.Contains(out.String(), "B  -Rs 1,25,000.00") || !strings.Contains(out.String(), "B  pays  A  Rs 1,25,000.00") {
		t.Errorf("unexpected output:\n%s", out.String())
	}
}

func TestDetails(t *testing.T) {
	var out bytes.Buffer
	run([]string{"-details", "-"}, strings.NewReader(trip), &out, &bytes.Buffer{})
	want := `Details
            Paid     Share    Balance
  Ram   3,000.00  1,400.00  +1,600.00
  Sita  1,200.00  1,625.00    -425.00
  Hari    450.00  1,625.00  -1,175.00
`
	if !strings.Contains(out.String(), want) {
		t.Errorf("details table missing, got:\n%s", out.String())
	}
}

func TestBadInputExitsNonZero(t *testing.T) {
	var errOut bytes.Buffer
	code := run([]string{"-"}, strings.NewReader("date,paid_by\n"), &bytes.Buffer{}, &errOut)
	if code != 1 || !strings.Contains(errOut.String(), "missing") {
		t.Fatalf("exit %d, stderr %q", code, errOut.String())
	}
}

func TestSettledGroup(t *testing.T) {
	var out bytes.Buffer
	in := "date,paid_by,amount,split_between\nd,A,10,A\n"
	run([]string{"-"}, strings.NewReader(in), &out, &bytes.Buffer{})
	if !strings.Contains(out.String(), "Everyone is settled up.") {
		t.Errorf("unexpected output:\n%s", out.String())
	}
}
