import { balances, payments, type Payment } from "./engine";
import { formatMoney } from "./money";
import type { Group } from "./store";

export interface GroupSummary {
  total: number;
  balances: ReturnType<typeof balances>;
  payments: Payment[];
  name: (id: string) => string;
}

export function summarize(g: Group): GroupSummary {
  const bs = balances(g.members, g.expenses, g.settlements);
  const names = new Map(g.members.map((m) => [m.id, m.name]));
  return {
    total: g.expenses.reduce((a, e) => a + e.amount, 0),
    balances: bs,
    payments: payments(bs),
    name: (id) => names.get(id) ?? "Someone",
  };
}

/** Plain text to paste into WhatsApp, Viber or Messenger. */
export function summaryText(g: Group, s: GroupSummary, link?: string): string {
  const m = (c: number) => formatMoney(c, g.currency);
  const lines = [`${g.emoji} ${g.name}`, `Total spent: ${m(s.total)}`, ""];
  if (s.payments.length === 0) lines.push("Everyone is settled up ✅");
  else {
    lines.push("To settle up:");
    for (const p of s.payments) lines.push(`• ${s.name(p.from)} → ${s.name(p.to)}: ${m(p.amount)}`);
  }
  if (link) lines.push("", `Details: ${link}`);
  return lines.join("\n");
}
