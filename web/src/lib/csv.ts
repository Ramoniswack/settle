// Read and write the settle CSV format shared with the CLI:
// date,paid_by,amount,split_between,note

import type { Expense, Member } from "./engine";
import { guessCategory } from "./categories";

/** Parse "1,200.50" style text into cents, or null if it is not money. */
export function parseAmount(text: string): number | null {
  const s = text.trim().replace(/,/g, "");
  if (!/^-?\d*(\.\d{1,2})?$/.test(s) || s === "" || s === "-" || s === ".") return null;
  const neg = s.startsWith("-");
  const [whole, frac = ""] = s.replace("-", "").split(".");
  const cents = Number(whole || "0") * 100 + Number(frac.padEnd(2, "0"));
  return neg ? -cents : cents;
}

export function parseRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim()) && !r[0].trim().startsWith("#"));
}

export interface Imported {
  members: Member[];
  expenses: Expense[];
}

/**
 * Turn a settle CSV into members and expenses. Names are matched
 * case-insensitively and keep their first spelling, like the CLI.
 * Throws an Error with a line-specific message on bad input.
 */
export function fromCSV(text: string, newId: () => string = () => crypto.randomUUID()): Imported {
  const [header, ...rows] = parseRows(text);
  if (!header) throw new Error("The file is empty");
  const col = Object.fromEntries(header.map((h, i) => [h.trim().toLowerCase(), i]));
  for (const name of ["date", "paid_by", "amount", "split_between"]) {
    if (!(name in col)) throw new Error(`The header is missing the "${name}" column`);
  }

  const members: Member[] = [];
  const byKey = new Map<string, Member>();
  const see = (name: string) => {
    const key = name.toLowerCase();
    let m = byKey.get(key);
    if (!m) {
      m = { id: newId(), name };
      byKey.set(key, m);
      members.push(m);
    }
    return m;
  };

  type Row = { line: number; date: string; payer: Member; amount: number; note: string; split: [Member, number][] | "all" };
  const parsed: Row[] = rows.map((r, i) => {
    const line = i + 2;
    const get = (name: string) => (r[col[name]] ?? "").trim();
    const payerName = get("paid_by");
    if (!payerName) throw new Error(`Line ${line}: paid_by is empty`);
    const payer = see(payerName);
    const amount = parseAmount(get("amount"));
    if (amount === null) throw new Error(`Line ${line}: "${get("amount")}" is not an amount`);
    if (amount <= 0) throw new Error(`Line ${line}: amount must be positive`);
    const raw = get("split_between");
    let split: Row["split"] = "all";
    if (raw.toLowerCase() !== "all") {
      split = raw
        .split(";")
        .filter((p) => p.trim())
        .map((p) => {
          const [name, w] = p.split(":");
          if (!name.trim()) throw new Error(`Line ${line}: empty name in split_between`);
          const weight = w === undefined ? 1 : Number(w);
          if (!(weight > 0)) throw new Error(`Line ${line}: weight for ${name.trim()} must be a positive number`);
          return [see(name.trim()), weight] as [Member, number];
        });
      if (split.length === 0) throw new Error(`Line ${line}: split_between is empty`);
    }
    return { line, date: get("date"), payer, amount, note: get("note"), split };
  });

  const expenses: Expense[] = parsed.map((p) => {
    const pairs: [Member, number][] = p.split === "all" ? members.map((m) => [m, 1]) : p.split;
    const ids = new Set<string>();
    for (const [m] of pairs) {
      if (ids.has(m.id)) throw new Error(`Line ${p.line}: ${m.name} is listed twice in split_between`);
      ids.add(m.id);
    }
    const weighted = pairs.some(([, w]) => w !== 1);
    return {
      id: newId(),
      title: p.note || "Expense",
      amount: p.amount,
      paidBy: p.payer.id,
      date: /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : new Date().toISOString().slice(0, 10),
      category: guessCategory(p.note),
      split: { mode: weighted ? "shares" : "equal", parts: Object.fromEntries(pairs.map(([m, w]) => [m.id, w])) },
    };
  });
  return { members, expenses };
}

const quote = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const money = (c: number) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`;

/**
 * Write expenses in the CLI's format. Exact-amount splits become weights
 * equal to each person's amount, which the CLI divides back to the same cents.
 */
export function toCSV(members: Member[], expenses: Expense[]): string {
  const name = new Map(members.map((m) => [m.id, m.name]));
  const lines = ["date,paid_by,amount,split_between,note"];
  for (const e of expenses) {
    const parts = Object.entries(e.split.parts).filter(([id, v]) => v > 0 && name.has(id));
    const split = parts
      .map(([id, v]) => {
        const w = e.split.mode === "equal" ? 1 : e.split.mode === "exact" ? v / 100 : v;
        return w === 1 ? name.get(id)! : `${name.get(id)}:${Number(w.toFixed(2))}`;
      })
      .join(";");
    lines.push([e.date, name.get(e.paidBy) ?? "", money(e.amount), split, e.title].map(quote).join(","));
  }
  return lines.join("\n") + "\n";
}
