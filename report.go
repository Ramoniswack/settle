package main

import (
	"fmt"
	"strings"
	"unicode/utf8"

	"github.com/Ramoniswack/settle/ledger"
)

type formatter struct {
	currency string
	lakh     bool
	details  bool
}

func (f formatter) money(c ledger.Cents) string {
	if c < 0 {
		return "-" + f.money(-c)
	}
	s := c.String()
	if f.lakh {
		s = c.Lakh()
	}
	if f.currency != "" {
		s = f.currency + " " + s
	}
	return s
}

func (f formatter) signed(c ledger.Cents) string {
	if c > 0 {
		return "+" + f.money(c)
	}
	return f.money(c)
}

func (f formatter) report(es []ledger.Expense, bs []ledger.Balance, ps []ledger.Payment) string {
	var total ledger.Cents
	for _, e := range es {
		total += e.Amount
	}
	var b strings.Builder
	plural := "s"
	if len(es) == 1 {
		plural = ""
	}
	fmt.Fprintf(&b, "Total spent %s across %d expense%s\n\n", f.money(total), len(es), plural)

	nameW, amtW := 0, 0
	for _, x := range bs {
		nameW = max(nameW, utf8.RuneCountInString(x.Name))
		amtW = max(amtW, utf8.RuneCountInString(f.signed(x.Amount)))
	}
	b.WriteString("Balances\n")
	for _, x := range bs {
		fmt.Fprintf(&b, "  %s  %s\n", pad(x.Name, nameW), lpad(f.signed(x.Amount), amtW))
	}

	if f.details {
		b.WriteString("\nDetails\n")
		rows := [][]string{{"", "Paid", "Share", "Balance"}}
		for _, x := range bs {
			rows = append(rows, []string{x.Name, f.money(x.Paid), f.money(x.Share), f.signed(x.Amount)})
		}
		b.WriteString(table(rows))
	}

	if len(ps) == 0 {
		b.WriteString("\nEveryone is settled up.\n")
		return b.String()
	}
	fromW, toW, payW := 0, 0, 0
	for _, p := range ps {
		fromW = max(fromW, utf8.RuneCountInString(p.From))
		toW = max(toW, utf8.RuneCountInString(p.To))
		payW = max(payW, utf8.RuneCountInString(f.money(p.Amount)))
	}
	fmt.Fprintf(&b, "\nPayments (%d)\n", len(ps))
	for _, p := range ps {
		fmt.Fprintf(&b, "  %s  pays  %s  %s\n", pad(p.From, fromW), pad(p.To, toW), lpad(f.money(p.Amount), payW))
	}
	return b.String()
}

// table aligns rows into columns: the first column left, the rest right.
func table(rows [][]string) string {
	widths := make([]int, len(rows[0]))
	for _, r := range rows {
		for i, c := range r {
			widths[i] = max(widths[i], utf8.RuneCountInString(c))
		}
	}
	var b strings.Builder
	for _, r := range rows {
		b.WriteString("  " + pad(r[0], widths[0]))
		for i := 1; i < len(r); i++ {
			b.WriteString("  " + lpad(r[i], widths[i]))
		}
		b.WriteString("\n")
	}
	return b.String()
}

func pad(s string, w int) string {
	return s + strings.Repeat(" ", w-utf8.RuneCountInString(s))
}

func lpad(s string, w int) string {
	return strings.Repeat(" ", w-utf8.RuneCountInString(s)) + s
}
