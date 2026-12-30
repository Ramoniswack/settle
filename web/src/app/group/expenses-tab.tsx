"use client";

import { HandCoins, Plus, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { category } from "@/lib/categories";
import type { Expense, Settlement } from "@/lib/engine";
import { formatMoney } from "@/lib/money";
import { useStore, type Group } from "@/lib/store";

type Item = { kind: "expense"; date: string; e: Expense } | { kind: "settlement"; date: string; s: Settlement };

function dayLabel(date: string) {
  const d = new Date(`${date}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - d.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: diff < 7 ? "long" : undefined, day: "numeric", month: "short", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

export function ExpensesTab({ group, onOpen, onAdd }: { group: Group; onOpen: (e: Expense) => void; onAdd: () => void }) {
  const name = (id: string) => group.members.find((m) => m.id === id)?.name ?? "Someone";
  const money = (c: number) => formatMoney(c, group.currency, { compact: true });

  if (group.expenses.length === 0 && group.settlements.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-12 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-2xl">🧾</span>
        <p className="mt-4 font-medium">No expenses yet</p>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">Add the first bill: who paid, how much, and who it was for.</p>
        <Button className="mt-5" size="xl" onClick={onAdd}>
          <Plus /> Add the first expense
        </Button>
      </div>
    );
  }

  const items: Item[] = [
    // Newest first. Within a day the stable sort keeps the latest entry on top.
    ...group.settlements.map((s) => ({ kind: "settlement" as const, date: s.date, s })).reverse(),
    ...group.expenses.map((e) => ({ kind: "expense" as const, date: e.date, e })).reverse(),
  ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const days: [string, Item[]][] = [];
  for (const it of items) {
    const last = days[days.length - 1];
    if (last && last[0] === it.date) last[1].push(it);
    else days.push([it.date, [it]]);
  }

  return (
    <div className="space-y-5">
      {days.map(([date, list]) => (
        <section key={date}>
          <h3 className="mb-1 px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">{dayLabel(date)}</h3>
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
            {list.map((it) =>
              it.kind === "expense" ? (
                <ExpenseRow key={it.e.id} e={it.e} payer={name(it.e.paidBy)} count={Object.values(it.e.split.parts).filter((v) => v > 0).length} money={money} onOpen={() => onOpen(it.e)} />
              ) : (
                <SettlementRow key={it.s.id} groupId={group.id} s={it.s} from={name(it.s.from)} to={name(it.s.to)} money={money} />
              ),
            )}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ExpenseRow({ e, payer, count, money, onOpen }: { e: Expense; payer: string; count: number; money: (c: number) => string; onOpen: () => void }) {
  const Icon = category(e.category).icon;
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 active:bg-muted">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
          <Icon className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{e.title}</span>
          <span className="block truncate text-sm text-muted-foreground">
            {payer} paid · {e.split.mode === "equal" ? `split ${count} ways` : e.split.mode === "shares" ? "by shares" : "exact amounts"}
          </span>
        </span>
        <span className="font-semibold tabular-nums">{money(e.amount)}</span>
      </button>
    </li>
  );
}

function SettlementRow({ groupId, s, from, to, money }: { groupId: string; s: Settlement; from: string; to: string; money: (c: number) => string }) {
  const { deleteSettlement, addSettlement } = useStore.getState();
  return (
    <li className="flex items-center gap-3 bg-emerald-50/60 px-4 py-3 dark:bg-emerald-500/5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
        <HandCoins className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {from} paid {to}
        </span>
        <span className="block truncate text-sm text-muted-foreground">Settle-up</span>
      </span>
      <span className="font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">{money(s.amount)}</span>
      <Button
        variant="ghost"
        size="icon"
        className="size-9 text-muted-foreground"
        aria-label="Remove this payment"
        onClick={() => {
          deleteSettlement(groupId, s.id);
          toast("Payment removed", { action: { label: "Undo", onClick: () => addSettlement(groupId, s) } });
        }}
      >
        <Undo2 className="size-4" />
      </Button>
    </li>
  );
}
