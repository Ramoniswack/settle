"use client";

import { ArrowRight, Check, Copy, PartyPopper, Share2 } from "lucide-react";
import { toast } from "sonner";
import { copyText } from "@/lib/clipboard";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import type { Payment } from "@/lib/engine";
import { formatMoney } from "@/lib/money";
import { newId, today, useStore, type Group } from "@/lib/store";
import { summaryText, type GroupSummary } from "@/lib/summary";
import { shareGroup } from "./group-view";

export function SettleTab({ group, summary }: { group: Group; summary: GroupSummary }) {
  const { addSettlement, deleteSettlement } = useStore.getState();
  const cur = group.currency;

  function markPaid(p: Payment) {
    const s = { id: newId(), from: p.from, to: p.to, amount: p.amount, date: today() };
    addSettlement(group.id, s);
    toast.success(`${summary.name(p.from)} paid ${summary.name(p.to)} ${formatMoney(p.amount, cur)}`, {
      action: { label: "Undo", onClick: () => deleteSettlement(group.id, s.id) },
    });
  }

  if (group.expenses.length === 0) {
    return <p className="rounded-2xl border border-dashed px-6 py-10 text-center text-muted-foreground">Add an expense and the payments to settle up will show here.</p>;
  }

  if (summary.payments.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border bg-card px-6 py-12 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
          <PartyPopper className="size-7" />
        </span>
        <p className="mt-4 text-lg font-semibold">Everyone is settled up</p>
        <p className="mt-1 text-sm text-muted-foreground">Nobody owes anything. New expenses will show up here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="px-1 text-sm text-muted-foreground">
        {summary.payments.length === 1 ? "One payment" : `${summary.payments.length} payments`} settle{summary.payments.length === 1 ? "s" : ""} everyone — the fewest
        possible for this group.
      </p>
      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {summary.payments.map((p) => (
          <li key={`${p.from}-${p.to}`} className="flex items-center gap-3 px-4 py-3.5">
            <span className="relative flex shrink-0 items-center">
              <Avatar name={summary.name(p.from)} />
              <span className="z-10 -mx-1.5 flex size-5 items-center justify-center rounded-full border bg-card text-muted-foreground">
                <ArrowRight className="size-3" />
              </span>
              <Avatar name={summary.name(p.to)} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{summary.name(p.from)}</span> pays{" "}
                <span className="font-medium text-foreground">{summary.name(p.to)}</span>
              </p>
              <p className="text-lg font-semibold tracking-tight tabular-nums">{formatMoney(p.amount, cur)}</p>
            </div>
            <Button variant="secondary" size="lg" className="h-10 shrink-0 px-3" onClick={() => markPaid(p)} aria-label={`Mark ${summary.name(p.from)}'s payment to ${summary.name(p.to)} as paid`}>
              <Check /> Paid
            </Button>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-2.5">
        <Button
          variant="outline"
          size="xl"
          onClick={async () => {
            if (await copyText(summaryText(group, summary))) toast.success("Summary copied", { description: "Paste it in your group chat." });
            else toast.error("Couldn't copy. Your browser blocked the clipboard.");
          }}
        >
          <Copy /> Copy summary
        </Button>
        <Button variant="outline" size="xl" onClick={() => shareGroup(group)}>
          <Share2 /> Share link
        </Button>
      </div>
    </div>
  );
}
