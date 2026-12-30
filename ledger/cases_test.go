package ledger

import (
	"encoding/json"
	"os"
	"strings"
	"testing"
)

// The same cases run in web/src/lib/engine.test.ts, so the CLI and the
// web app are held to identical results.
type sharedCase struct {
	Name     string           `json:"name"`
	CSV      string           `json:"csv"`
	Balances map[string]int64 `json:"balances"`
	Payments [][3]any         `json:"payments"`
}

func TestSharedCases(t *testing.T) {
	raw, err := os.ReadFile("../testdata/cases.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []sharedCase
	if err := json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	for _, c := range cases {
		t.Run(c.Name, func(t *testing.T) {
			es, err := ReadCSV(strings.NewReader(c.CSV))
			if err != nil {
				t.Fatal(err)
			}
			bs, err := Balances(es)
			if err != nil {
				t.Fatal(err)
			}
			if len(bs) != len(c.Balances) {
				t.Fatalf("got %d people, want %d", len(bs), len(c.Balances))
			}
			for _, b := range bs {
				if want, ok := c.Balances[b.Name]; !ok || int64(b.Amount) != want {
					t.Errorf("%s: balance %d, want %d", b.Name, b.Amount, want)
				}
			}
			ps := Payments(bs)
			if len(ps) != len(c.Payments) {
				t.Fatalf("got payments %v, want %v", ps, c.Payments)
			}
			for i, p := range ps {
				w := c.Payments[i]
				if p.From != w[0] || p.To != w[1] || int64(p.Amount) != int64(w[2].(float64)) {
					t.Errorf("payment %d: got %v, want %v", i, p, w)
				}
			}
		})
	}
}
