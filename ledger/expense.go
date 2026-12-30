package ledger

import (
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"strings"
)

// Expense is one row of the input file.
type Expense struct {
	Line   int
	Date   string
	PaidBy string
	Amount Cents
	Split  []string // empty means "all"
	// Weights[i] is Split[i]'s weight in hundredths (100 = an equal share,
	// 200 = double, 50 = half). It is nil when Split is empty.
	Weights []int64
	Note    string
}

// parseMember reads "Name" or "Name:weight" from split_between.
func parseMember(s string) (string, int64, error) {
	name, w, hasWeight := strings.Cut(s, ":")
	name = strings.TrimSpace(name)
	if name == "" {
		return "", 0, fmt.Errorf("empty name in split_between")
	}
	if !hasWeight {
		return name, 100, nil
	}
	weight, err := ParseAmount(w)
	if err != nil || weight <= 0 {
		return "", 0, fmt.Errorf("weight for %s must be a positive number like 2 or 0.5", name)
	}
	return name, int64(weight), nil
}

var required = []string{"date", "paid_by", "amount", "split_between"}

// ReadCSV parses an expenses file. Column order is taken from the header,
// so extra columns or a different order are fine.
func ReadCSV(r io.Reader) ([]Expense, error) {
	cr := csv.NewReader(r)
	cr.FieldsPerRecord = -1
	cr.TrimLeadingSpace = true
	cr.Comment = '#'

	header, err := cr.Read()
	if errors.Is(err, io.EOF) {
		return nil, fmt.Errorf("file is empty")
	}
	if err != nil {
		return nil, err
	}
	col := map[string]int{}
	for i, h := range header {
		col[strings.ToLower(strings.TrimSpace(h))] = i
	}
	for _, name := range required {
		if _, ok := col[name]; !ok {
			return nil, fmt.Errorf("header is missing the %q column", name)
		}
	}
	get := func(rec []string, name string) string {
		i, ok := col[name]
		if !ok || i >= len(rec) {
			return ""
		}
		return strings.TrimSpace(rec[i])
	}

	var out []Expense
	for {
		rec, err := cr.Read()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return nil, err
		}
		line, _ := cr.FieldPos(0)
		if len(rec) == 1 && strings.TrimSpace(rec[0]) == "" {
			continue
		}
		e := Expense{Line: line, Date: get(rec, "date"), PaidBy: get(rec, "paid_by"), Note: get(rec, "note")}
		if e.PaidBy == "" {
			return nil, fmt.Errorf("line %d: paid_by is empty", line)
		}
		if e.Amount, err = ParseAmount(get(rec, "amount")); err != nil {
			return nil, fmt.Errorf("line %d: %w", line, err)
		}
		if e.Amount <= 0 {
			return nil, fmt.Errorf("line %d: amount must be positive", line)
		}
		split := get(rec, "split_between")
		if !strings.EqualFold(split, "all") {
			for _, part := range strings.Split(split, ";") {
				if strings.TrimSpace(part) == "" {
					continue
				}
				name, weight, err := parseMember(part)
				if err != nil {
					return nil, fmt.Errorf("line %d: %w", line, err)
				}
				e.Split = append(e.Split, name)
				e.Weights = append(e.Weights, weight)
			}
			if len(e.Split) == 0 {
				return nil, fmt.Errorf("line %d: split_between is empty (use \"all\" for everyone)", line)
			}
		}
		out = append(out, e)
	}
	return out, nil
}
