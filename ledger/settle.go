package ledger

import (
	"fmt"
	"sort"
	"strings"
)

// Balance is how much a person is owed (positive) or owes (negative).
type Balance struct {
	Name   string
	Amount Cents
}

// Payment is one transfer that settles part of the debt.
type Payment struct {
	From, To string
	Amount   Cents
}

// Balances works out each person's net position. Names are matched
// case-insensitively and shown with their first spelling in the file.
// Order follows first appearance, so output is stable.
func Balances(expenses []Expense) ([]Balance, error) {
	var order []string
	display := map[string]string{}
	net := map[string]Cents{}
	see := func(name string) string {
		key := strings.ToLower(name)
		if _, ok := display[key]; !ok {
			display[key] = name
			order = append(order, key)
		}
		return key
	}

	for _, e := range expenses {
		see(e.PaidBy)
		for _, n := range e.Split {
			see(n)
		}
	}
	everyone := append([]string(nil), order...)

	for _, e := range expenses {
		net[see(e.PaidBy)] += e.Amount
		var group []string
		if len(e.Split) == 0 {
			group = everyone
		} else {
			seen := map[string]bool{}
			for _, n := range e.Split {
				k := see(n)
				if seen[k] {
					return nil, fmt.Errorf("line %d: %s is listed twice in split_between", e.Line, n)
				}
				seen[k] = true
				group = append(group, k)
			}
		}
		share := e.Amount / Cents(len(group))
		extra := e.Amount % Cents(len(group))
		for i, k := range group {
			owed := share
			if Cents(i) < extra {
				owed++ // leftover cents go to the first people listed
			}
			net[k] -= owed
		}
	}

	out := make([]Balance, 0, len(order))
	for _, k := range order {
		out = append(out, Balance{Name: display[k], Amount: net[k]})
	}
	return out, nil
}

// Payments returns a short list of transfers that brings every balance to
// zero: the biggest debtor repeatedly pays the biggest creditor. This needs
// at most n-1 payments for n people.
func Payments(balances []Balance) []Payment {
	var debtors, creditors []Balance
	for _, b := range balances {
		switch {
		case b.Amount < 0:
			debtors = append(debtors, Balance{b.Name, -b.Amount})
		case b.Amount > 0:
			creditors = append(creditors, b)
		}
	}
	byAmount := func(s []Balance) {
		sort.SliceStable(s, func(i, j int) bool { return s[i].Amount > s[j].Amount })
	}

	var out []Payment
	for len(debtors) > 0 && len(creditors) > 0 {
		byAmount(debtors)
		byAmount(creditors)
		d, c := &debtors[0], &creditors[0]
		amt := min(d.Amount, c.Amount)
		out = append(out, Payment{From: d.Name, To: c.Name, Amount: amt})
		d.Amount -= amt
		c.Amount -= amt
		if d.Amount == 0 {
			debtors = debtors[1:]
		}
		if c.Amount == 0 {
			creditors = creditors[1:]
		}
	}
	return out
}
