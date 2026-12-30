// Command settle splits shared expenses and prints the fewest payments
// needed to settle everyone up.
package main

import (
	"flag"
	"fmt"
	"io"
	"os"

	"github.com/Ramoniswack/settle/ledger"
)

const usage = `settle - split shared expenses and see who pays whom

USAGE:
    settle [OPTIONS] FILE.csv
    settle [OPTIONS] -          read the CSV from stdin

OPTIONS:
`

func main() {
	os.Exit(run(os.Args[1:], os.Stdin, os.Stdout, os.Stderr))
}

func run(args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("settle", flag.ContinueOnError)
	fs.SetOutput(stderr)
	currency := fs.String("currency", "", "symbol to print before amounts, e.g. Rs or $")
	lakh := fs.Bool("lakh", false, "group digits the South Asian way (1,00,000)")
	details := fs.Bool("details", false, "show what each person paid and their share")
	fs.Usage = func() {
		fmt.Fprint(stderr, usage)
		fs.PrintDefaults()
		fmt.Fprintln(stderr, "\nSee https://github.com/Ramoniswack/settle for the file format.")
	}
	if err := fs.Parse(args); err != nil {
		return 2
	}
	if fs.NArg() != 1 {
		fs.Usage()
		return 2
	}

	var in io.Reader = stdin
	if name := fs.Arg(0); name != "-" {
		f, err := os.Open(name)
		if err != nil {
			fmt.Fprintf(stderr, "settle: %v\n", err)
			return 1
		}
		defer f.Close()
		in = f
	}

	expenses, err := ledger.ReadCSV(in)
	if err != nil {
		fmt.Fprintf(stderr, "settle: %v\n", err)
		return 1
	}
	balances, err := ledger.Balances(expenses)
	if err != nil {
		fmt.Fprintf(stderr, "settle: %v\n", err)
		return 1
	}
	f := formatter{currency: *currency, lakh: *lakh, details: *details}
	fmt.Fprint(stdout, f.report(expenses, balances, ledger.Payments(balances)))
	return 0
}
