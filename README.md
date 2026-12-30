# settle

Split shared expenses (trips, flatmates, team lunches) and get the **fewest
payments** needed to settle everyone up. No app, no account — just a CSV file
you can keep in a spreadsheet or a git repo.

```text
$ settle pokhara-trip.csv
Balances
  Ram     +2,450.00
  Sita      -950.00
  Hari    -1,500.00

Payments (2)
  Hari  →  Ram   1,500.00
  Sita  →  Ram     950.00
```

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
| `split_between` | People sharing the cost, separated by `;`, or `all` for everyone in the file |
| `note` | Optional description |

## Design

- Money is stored as integer paisa/cents, never floats, so totals always add up.
- A share that does not divide evenly gives the leftover cents to the first
  people listed, so the split is exact and repeatable.
- Payments are found greedily: the person who owes the most pays the person
  owed the most, which settles a group in at most _n − 1_ payments.

## Status

Work in progress.

## License

MIT
