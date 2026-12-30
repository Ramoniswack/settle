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
	for _, b := range bs {
		if b.Paid-b.Share != b.Amount {
			t.Errorf("%s: paid %v - share %v != balance %v", b.Name, b.Paid, b.Share, b.Amount)
		}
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

func TestWeightedSplit(t *testing.T) {
	// A double room for a couple plus one single: 3000 split 2:1.
	bs, err := Balances(mustRead(t, "d,A,3000,A:2;B\n"))
	if err != nil {
		t.Fatal(err)
	}
	if bs[0].Amount != 100000 || bs[1].Amount != -100000 {
		t.Errorf("got %v", bs)
	}
}

func TestFractionalWeightsStayExact(t *testing.T) {
	es := mustRead(t, "d,A,100,A;B:0.5;C:1.5\n")
	got := shares(es[0].Amount, es[0].Weights)
	var sum Cents
	for _, s := range got {
		sum += s
	}
	if sum != 10000 || got[0] != 3334 || got[1] != 1666 || got[2] != 5000 {
		t.Errorf("shares %v (sum %d)", got, sum)
	}
}

func TestBadWeight(t *testing.T) {
	for _, split := range []string{"A:0", "A:-1", "A:x", ":2"} {
		_, err := ReadCSV(strings.NewReader("date,paid_by,amount,split_between\nd,A,10," + split + "\n"))
		if err == nil {
			t.Errorf("split %q should be rejected", split)
		}
	}
}

func TestDuplicateNameInSplit(t *testing.T) {
	if _, err := Balances(mustRead(t, "d,A,10,A;a\n")); err == nil {
		t.Fatal("want error for duplicate name")
	}
}

func TestPaymentsSettleEveryone(t *testing.T) {
	bs := []Balance{{Name: "Ram", Amount: 245000}, {Name: "Sita", Amount: -95000}, {Name: "Hari", Amount: -150000}}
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
	bs := []Balance{{Name: "A", Amount: 500}, {Name: "B", Amount: 300}, {Name: "C", Amount: -200}, {Name: "D", Amount: -350}, {Name: "E", Amount: -250}}
	if ps := Payments(bs); len(ps) > len(bs)-1 {
		t.Fatalf("%d payments for %d people: %v", len(ps), len(bs), ps)
	}
}

func TestNothingToSettle(t *testing.T) {
	if ps := Payments([]Balance{{Name: "A", Amount: 0}, {Name: "B", Amount: 0}}); len(ps) != 0 {
		t.Fatalf("want no payments, got %v", ps)
	}
}
