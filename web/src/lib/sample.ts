import type { Expense } from "./engine";
import type { Currency } from "./money";
import { newId, type GroupInput } from "./store";

/** A realistic first group so new visitors can see how settle works. */
export function sampleTrip(currency: Currency): { group: GroupInput; expenses: Expense[] } {
  const [ram, sita, hari, gita] = ["Ram", "Sita", "Hari", "Gita"].map((name) => ({ id: newId(), name }));
  const members = [ram, sita, hari, gita];
  const all = (w = 1) => Object.fromEntries(members.map((m) => [m.id, w]));
  const day = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    return d.toLocaleDateString("en-CA");
  };
  const scale = currency.code === "NPR" || currency.code === "INR" ? 100 : 1;
  // Amounts below are in dollars; rupee groups get believable rupee prices.
  const amt = (dollars: number) => Math.round(dollars * 100 * scale);
  const e = (title: string, amount: number, paidBy: string, date: string, category: string, split: Expense["split"]): Expense => ({
    id: newId(),
    title,
    amount: amt(amount),
    paidBy,
    date,
    category,
    split,
  });
  return {
    group: { name: "Pokhara trip", emoji: "🏔️", currency, members },
    expenses: [
      e("Tourist bus to Pokhara", 60, ram.id, day(2), "transport", { mode: "equal", parts: all() }),
      e("Lakeside hotel, 2 nights", 180, sita.id, day(2), "stay", { mode: "shares", parts: { [ram.id]: 1, [sita.id]: 1, [hari.id]: 2, [gita.id]: 0 } }),
      e("Dinner at Lakeside", 42.5, hari.id, day(1), "food", { mode: "equal", parts: all() }),
      e("Paragliding", 240, gita.id, day(1), "fun", { mode: "exact", parts: { [ram.id]: amt(80), [hari.id]: amt(80), [gita.id]: amt(80) } }),
      e("Boating on Phewa", 18, ram.id, day(0), "transport", { mode: "equal", parts: { [ram.id]: 1, [sita.id]: 1 } }),
    ],
  };
}
