# settle

Split shared expenses (trips, flatmates, team lunches) and get the **fewest
payments** needed to settle everyone up. No app, no account — just a CSV file
you can keep in a spreadsheet or a git repo.

**Use it on your phone: [ramoniswack.github.io/settle](https://ramoniswack.github.io/settle/)** —
add people and expenses, see who pays whom, and send the result to the group
with one link. No sign-up, and nothing leaves your device.

<p align="center"><img src="docs/web-app.jpg" alt="settle on a phone: home screen, a trip's expenses, and who pays whom"></p>

## Command line

```text
$ settle -currency Rs -lakh examples/pokhara-trip.csv
Total spent Rs 7,100.00 across 5 expenses

Balances
  Ram   +Rs 2,533.33
  Sita    -Rs 741.67
  Hari  -Rs 1,791.66

Payments (2)
  Hari  pays  Ram  Rs 1,791.66
  Sita  pays  Ram    Rs 741.67
```

### Install

```sh
go install github.com/Ramoniswack/settle@latest
```

### Usage

```sh
settle trip.csv                      # plain report
settle -currency Rs -lakh trip.csv   # Rs 1,00,000.00 style
settle -details trip.csv             # paid / share / balance per person
cat trip.csv | settle -              # read from stdin
```

| Option | Effect |
|--------|--------|
| `-currency SYMBOL` | Print a symbol before amounts (`Rs`, `$`, `€`) |
| `-lakh` | Group digits the South Asian way: `12,34,567.00` |
| `-details` | Show what each person paid, their share, and the difference |


## File format

A CSV file with a header row:

```csv
date,paid_by,amount,split_between,note
2026-12-28,Ram,3000,Ram;Sita;Hari,hotel
2026-12-28,Sita,1200,all,dinner
2026-12-29,Hari,450,Sita;Hari,boat
```

| Column | Meaning |
|--------|---------|
| `date` | Any text, kept for your reference (`YYYY-MM-DD` recommended) |
| `paid_by` | The person who paid |
| `amount` | What they paid, e.g. `1200` or `1200.50` |
| `split_between` | People sharing the cost, separated by `;`, or `all` for everyone in the file. Add `:weight` for uneven shares |
| `note` | Optional description |

### Uneven splits

Give someone a weight with `Name:weight`. People without a weight count as 1.

```csv
date,paid_by,amount,split_between,note
2026-12-28,Ram,4500,Ram:2;Sita:2;Hari,"double room for Ram and Sita's family, single for Hari"
2026-12-28,Sita,900,Ram;Sita;Hari:0.5,"lunch, Hari only had tea"
```

Weights can be fractions (`0.5`, `1.5`), and shares are still exact to the cent.

## Web app

- **Groups** for each trip, flat or dinner, each with its own people and currency
  (NPR and INR amounts use lakh grouping: Rs 1,00,000).
- **Three ways to split:** equally among the people you tick, by shares
  (2 nights vs 1), or exact amounts. The form tells you what's left to assign.
- **Settle up:** see the fewest payments, tap **Paid** as money changes hands,
  and undo if you tapped the wrong one.
- **Share by link:** the group is compressed into the part of the URL after `#`,
  which browsers never send to a server. Friends see a read-only copy and can
  save it to their own phone.
- **Works offline** and installs to the home screen. Data stays on the device.
- **CSV import/export** in the same format as the CLI.

It's a static Next.js app in [`web/`](web). The split and settle-up logic is a
TypeScript port of the Go engine, and both are tested against the same cases in
[`testdata/cases.json`](testdata/cases.json), so they always agree.

```sh
cd web
npm install
npm run dev        # http://localhost:3000
npm test           # engine tests, shared with Go
```

## Design

- Money is stored as integer paisa/cents, never floats, so totals always add up.
- A share that does not divide evenly gives the leftover cents to the first
  people listed, so the split is exact and repeatable.
- Names are matched case-insensitively (`ram` and `Ram` are the same person).
- Payments are found greedily: the person who owes the most pays the person
  owed the most, which settles a group in at most _n − 1_ payments.

## License

MIT
