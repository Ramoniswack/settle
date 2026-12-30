//go:build js && wasm

// Command wasm exposes the settle engine to the browser as a global
// function: settleCompute(csvText) -> JSON string.
package main

import (
	"encoding/json"
	"strings"
	"syscall/js"

	"github.com/Ramoniswack/settle/ledger"
)

type person struct {
	Name   string `json:"name"`
	Paid   int64  `json:"paid"`
	Share  int64  `json:"share"`
	Amount int64  `json:"balance"`
}

type payment struct {
	From   string `json:"from"`
	To     string `json:"to"`
	Amount int64  `json:"amount"`
}

type result struct {
	Total    int64     `json:"total"`
	Count    int       `json:"count"`
	People   []person  `json:"people"`
	Payments []payment `json:"payments"`
	Error    string    `json:"error,omitempty"`
}

// compute runs the same code path as the CLI. All amounts are in cents;
// the page formats them.
func compute(csv string) result {
	expenses, err := ledger.ReadCSV(strings.NewReader(csv))
	if err != nil {
		return result{Error: err.Error()}
	}
	balances, err := ledger.Balances(expenses)
	if err != nil {
		return result{Error: err.Error()}
	}
	r := result{Count: len(expenses), People: []person{}, Payments: []payment{}}
	for _, e := range expenses {
		r.Total += int64(e.Amount)
	}
	for _, b := range balances {
		r.People = append(r.People, person{b.Name, int64(b.Paid), int64(b.Share), int64(b.Amount)})
	}
	for _, p := range ledger.Payments(balances) {
		r.Payments = append(r.Payments, payment{p.From, p.To, int64(p.Amount)})
	}
	return r
}

func main() {
	js.Global().Set("settleCompute", js.FuncOf(func(_ js.Value, args []js.Value) any {
		if len(args) != 1 {
			return `{"error":"settleCompute expects one CSV string"}`
		}
		out, _ := json.Marshal(compute(args[0].String()))
		return string(out)
	}))
	js.Global().Call("dispatchEvent", js.Global().Get("Event").New("settle-ready"))
	select {} // keep the Go runtime alive for later calls
}
