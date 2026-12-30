package ledger

import (
	"strings"
	"testing"
)

func mustRead(t *testing.T, csv string) []Expense {
	t.Helper()
	es, err := ReadCSV(strings.NewReader("date,paid_by,amount,split_between\n" + csv))
	if err != nil {
		t.Fatal(err)
	}
	return es
}

func TestBalancesSumToZero(t *testing.T) {
	es := mustRead(t, `d,Ram,3000,Ram;Sita;Hari
d,Sita,1200,all
d,Hari,450,Sita;Hari
d,ram,100,Hari
`)
	bs, err := Balances(es)
	if err != nil {
		t.Fatal(err)
	}
	if len(bs) != 3 {
		t.Fatalf("names should match case-insensitively, got %v", bs)
	}
	var total Cents
	for _, b := range bs {
		total += b.Amount
	}
	if total != 0 {
		t.Fatalf("balances should sum to zero, got %v (%v)", total, bs)
	}
	want := map[string]Cents{"Ram": 170000, "Sita": -42500, "Hari": -127500}
	for _, b := range bs {
		if b.Amount != want[b.Name] {
			t.Errorf("%s: got %v, want %v", b.Name, b.Amount, want[b.Name])
		}
	}
}

func TestUnevenSplitIsExact(t *testing.T) {
	bs, err := Balances(mustRead(t, "d,A,100,A;B;C\n"))
	if err != nil {
		t.Fatal(err)
	}
	// 100.00 / 3: A pays 33.34, B and C 33.33 each.
	want := []Cents{6666, -3333, -3333}
	for i, b := range bs {
		if b.Amount != want[i] {
			t.Errorf("%s: got %d, want %d", b.Name, b.Amount, want[i])
		}
	}
}

func TestDuplicateNameInSplit(t *testing.T) {
	if _, err := Balances(mustRead(t, "d,A,10,A;a\n")); err == nil {
		t.Fatal("want error for duplicate name")
	}
}

func TestPaymentsSettleEveryone(t *testing.T) {
	bs := []Balance{{"Ram", 245000}, {"Sita", -95000}, {"Hari", -150000}}
	ps := Payments(bs)
	if len(ps) != 2 {
		t.Fatalf("want 2 payments, got %v", ps)
	}
	if ps[0] != (Payment{"Hari", "Ram", 150000}) || ps[1] != (Payment{"Sita", "Ram", 95000}) {
		t.Errorf("unexpected payments %v", ps)
	}

	left := map[string]Cents{}
	for _, b := range bs {
		left[b.Name] = b.Amount
	}
	for _, p := range ps {
		left[p.From] += p.Amount
		left[p.To] -= p.Amount
	}
	for n, v := range left {
		if v != 0 {
			t.Errorf("%s still has %v after payments", n, v)
		}
	}
}

func TestPaymentsAtMostNMinusOne(t *testing.T) {
	bs := []Balance{{"A", 500}, {"B", 300}, {"C", -200}, {"D", -350}, {"E", -250}}
	if ps := Payments(bs); len(ps) > len(bs)-1 {
		t.Fatalf("%d payments for %d people: %v", len(ps), len(bs), ps)
	}
}

func TestNothingToSettle(t *testing.T) {
	if ps := Payments([]Balance{{"A", 0}, {"B", 0}}); len(ps) != 0 {
		t.Fatalf("want no payments, got %v", ps)
	}
}
