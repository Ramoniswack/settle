// The settle engine in TypeScript. It mirrors ledger/settle.go line by line
// and is checked against the same cases (testdata/cases.json), so the web
// app and the CLI always produce the same balances and payments.

export type Cents = number;

export type SplitMode = "equal" | "shares" | "exact";

export interface Split {
  mode: SplitMode;
  /**
   * Member id -> value. equal: 1 if included. shares: a positive weight
   * (2 = double, 0.5 = half). exact: that member's amount in cents.
   */
  parts: Record<string, number>;
}

export interface Member {
  id: string;
  name: string;
}

export interface Expense {
  id: string;
  title: string;
  amount: Cents;
  paidBy: string;
  date: string; // YYYY-MM-DD
  category: string;
  split: Split;
}

export interface Settlement {
  id: string;
  from: string;
  to: string;
  amount: Cents;
  date: string;
}

export interface Balance {
  memberId: string;
  paid: Cents; // spent on group expenses
  share: Cents; // their part of those expenses
  sent: Cents; // settle-up payments made
  received: Cents; // settle-up payments received
  balance: Cents; // positive: is owed, negative: owes
}

export interface Payment {
  from: string;
  to: string;
  amount: Cents;
}

/**
 * Split `amount` in proportion to `weights`. Each share is rounded down,
 * then the leftover cents go one each to the first people listed, so the
 * shares always add up to the amount exactly. Same rule as the Go engine.
 */
export function proportional(amount: Cents, weights: number[]): Cents[] {
  const w = weights.map((x) => Math.round(x * 100));
  const total = w.reduce((a, b) => a + b, 0);
  if (total <= 0) return weights.map(() => 0);
  const out = w.map((x) => Math.floor((amount * x) / total));
  let given = out.reduce((a, b) => a + b, 0);
  for (let i = 0; given < amount; i++) {
    out[i]++;
    given++;
  }
  return out;
}

/**
 * Each member's part of one expense. Leftover cents go to people in the
 * order they appear in `split.parts`, like the order of names in the CSV.
 */
export function expenseShares(e: Expense, memberIds: string[]): Map<string, Cents> {
  const known = new Set(memberIds);
  const ids = Object.keys(e.split.parts).filter((id) => known.has(id) && e.split.parts[id] > 0);
  const result = new Map<string, Cents>();
  if (e.split.mode === "exact") {
    for (const id of ids) result.set(id, Math.round(e.split.parts[id]));
    return result;
  }
  const weights = ids.map((id) => (e.split.mode === "equal" ? 1 : e.split.parts[id]));
  proportional(e.amount, weights).forEach((c, i) => result.set(ids[i], c));
  return result;
}

/** Problems that would make an expense's split wrong, or null if it is fine. */
export function splitError(e: Pick<Expense, "amount" | "split">, memberIds: string[]): string | null {
  const ids = memberIds.filter((id) => (e.split.parts[id] ?? 0) > 0);
  if (!(e.amount > 0)) return "Enter an amount";
  if (ids.length === 0) return "Pick at least one person";
  if (e.split.mode === "exact") {
    const sum = ids.reduce((a, id) => a + Math.round(e.split.parts[id]), 0);
    if (sum !== e.amount) return sum < e.amount ? "Amounts add up to less than the total" : "Amounts add up to more than the total";
  }
  return null;
}

export function balances(members: Member[], expenses: Expense[], settlements: Settlement[] = []): Balance[] {
  const order = members.map((m) => m.id);
  const rows = new Map<string, Balance>(
    order.map((id) => [id, { memberId: id, paid: 0, share: 0, sent: 0, received: 0, balance: 0 }]),
  );
  for (const e of expenses) {
    const payer = rows.get(e.paidBy);
    if (payer) payer.paid += e.amount;
    for (const [id, c] of expenseShares(e, order)) {
      const r = rows.get(id);
      if (r) r.share += c;
    }
  }
  for (const s of settlements) {
    const from = rows.get(s.from);
    const to = rows.get(s.to);
    if (from) from.sent += s.amount;
    if (to) to.received += s.amount;
  }
  for (const r of rows.values()) r.balance = r.paid - r.share + r.sent - r.received;
  return [...rows.values()];
}

/**
 * A short list of transfers that brings every balance to zero: the biggest
 * debtor repeatedly pays the biggest creditor (at most n-1 payments).
 */
export function payments(bs: Pick<Balance, "memberId" | "balance">[]): Payment[] {
  let debtors = bs.filter((b) => b.balance < 0).map((b) => ({ id: b.memberId, amount: -b.balance }));
  let creditors = bs.filter((b) => b.balance > 0).map((b) => ({ id: b.memberId, amount: b.balance }));
  const byAmount = (a: { amount: number }, b: { amount: number }) => b.amount - a.amount;
  const out: Payment[] = [];
  while (debtors.length && creditors.length) {
    debtors.sort(byAmount); // Array.prototype.sort is stable, like sort.SliceStable
    creditors.sort(byAmount);
    const d = debtors[0];
    const c = creditors[0];
    const amount = Math.min(d.amount, c.amount);
    out.push({ from: d.id, to: c.id, amount });
    d.amount -= amount;
    c.amount -= amount;
    if (d.amount === 0) debtors = debtors.slice(1);
    if (c.amount === 0) creditors = creditors.slice(1);
  }
  return out;
}
