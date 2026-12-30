import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { balances, payments, proportional, splitError, type Expense } from "./engine";
import { fromCSV, parseAmount, toCSV } from "./csv";

// The same file drives ledger/cases_test.go in the Go CLI.
const cases: {
  name: string;
  csv: string;
  balances: Record<string, number>;
  payments: [string, string, number][];
}[] = JSON.parse(readFileSync(new URL("../../../testdata/cases.json", import.meta.url), "utf8"));

let n = 0;
const id = () => `id${++n}`;

describe("shared cases with the Go CLI", () => {
  for (const c of cases) {
    it(c.name, () => {
      const { members, expenses } = fromCSV(c.csv, id);
      const name = new Map(members.map((m) => [m.id, m.name]));
      const bs = balances(members, expenses);
      expect(Object.fromEntries(bs.map((b) => [name.get(b.memberId), b.balance]))).toEqual(c.balances);
      expect(payments(bs).map((p) => [name.get(p.from), name.get(p.to), p.amount])).toEqual(c.payments);
    });
  }
});

describe("engine", () => {
  it("splits proportionally and exactly", () => {
    expect(proportional(10000, [1, 1, 1])).toEqual([3334, 3333, 3333]);
    expect(proportional(10000, [1, 0.5, 1.5])).toEqual([3334, 1666, 5000]);
  });

  it("supports exact amounts and checks they add up", () => {
    const e: Expense = {
      id: "e",
      title: "Groceries",
      amount: 5000,
      paidBy: "a",
      date: "2026-12-30",
      category: "groceries",
      split: { mode: "exact", parts: { a: 1000, b: 4000 } },
    };
    const members = [{ id: "a", name: "A" }, { id: "b", name: "B" }];
    expect(splitError(e, ["a", "b"])).toBeNull();
    expect(balances(members, [e]).map((b) => b.balance)).toEqual([4000, -4000]);
    expect(splitError({ ...e, split: { mode: "exact", parts: { a: 1000, b: 3000 } } }, ["a", "b"])).toMatch(/less/);
  });

  it("counts settle-up payments", () => {
    const members = [{ id: "a", name: "A" }, { id: "b", name: "B" }];
    const e: Expense = { id: "e", title: "", amount: 2000, paidBy: "a", date: "", category: "other", split: { mode: "equal", parts: { a: 1, b: 1 } } };
    const bs = balances(members, [e], [{ id: "s", from: "b", to: "a", amount: 1000, date: "" }]);
    expect(bs.map((b) => b.balance)).toEqual([0, 0]);
    expect(payments(bs)).toEqual([]);
  });
});

describe("csv", () => {
  it("parses amounts like the CLI", () => {
    expect(parseAmount("1,200.5")).toBe(120050);
    expect(parseAmount(".5")).toBe(50);
    expect(parseAmount("12,34,567")).toBe(123456700);
    expect(parseAmount("1.234")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });

  it("round-trips through toCSV, including exact splits", () => {
    const { members, expenses } = fromCSV(cases[2].csv, id);
    const again = fromCSV(toCSV(members, expenses), id);
    expect(balances(again.members, again.expenses).map((b) => b.balance)).toEqual(
      balances(members, expenses).map((b) => b.balance),
    );
  });

  it("names the line of an error", () => {
    expect(() => fromCSV("date,paid_by,amount,split_between\nd,A,12x,all\n")).toThrow(/Line 2/);
    expect(() => fromCSV("date,paid_by\n")).toThrow(/amount/);
  });
});
