// Command settle splits shared expenses and prints the fewest payments
// needed to settle everyone up.
package main

import (
	"fmt"
	"os"
)

const usage = `settle - split shared expenses and see who pays whom

USAGE:
    settle [OPTIONS] FILE.csv

See README.md for the file format.
`

func main() {
	if len(os.Args) < 2 {
		fmt.Fprint(os.Stderr, usage)
		os.Exit(2)
	}
	fmt.Fprintln(os.Stderr, "settle: not implemented yet")
	os.Exit(2)
}
