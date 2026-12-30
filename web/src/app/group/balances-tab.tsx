import { Avatar } from "@/components/avatar";
import { formatMoney } from "@/lib/money";
import type { Group } from "@/lib/store";
import type { GroupSummary } from "@/lib/summary";
import { cn } from "@/lib/utils";

export function BalancesTab({ group, summary }: { group: Group; summary: GroupSummary }) {
  const cur = group.currency;
  const max = Math.max(1, ...summary.balances.map((b) => Math.abs(b.balance)));
  const rows = [...summary.balances].sort((a, b) => b.balance - a.balance);

  return (
    <div className="space-y-4">
      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {rows.map((b) => {
          const pct = (Math.abs(b.balance) / max) * 50;
          const pos = b.balance > 0;
          const zero = b.balance === 0;
          return (
            <li key={b.memberId} className="px-4 py-3.5">
              <div className="flex items-center gap-3">
                <Avatar name={summary.name(b.memberId)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{summary.name(b.memberId)}</p>
                  <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground tabular-nums">
                    {[
                      ["paid", b.paid],
                      ["share", b.share],
                      ["sent", b.sent],
                      ["received", b.received],
                    ]
                      .filter(([label, v]) => (v as number) > 0 || label === "paid" || label === "share")
                      .map(([label, v]) => (
                        <span key={label as string} className="whitespace-nowrap">
                          {label} {formatMoney(v as number, cur, { compact: true })}
                        </span>
                      ))}
                  </p>
                </div>
                <div className="text-right">
                  <p className={cn("font-semibold tabular-nums", zero ? "text-muted-foreground" : pos ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400")}>
                    {zero ? formatMoney(0, cur, { compact: true }) : formatMoney(b.balance, cur, { sign: true })}
                  </p>
                  <p className="text-xs text-muted-foreground">{zero ? "settled" : pos ? "gets back" : "owes"}</p>
                </div>
              </div>
              <div className="relative mt-2.5 h-1.5 rounded-full bg-muted" aria-hidden>
                <span className="absolute inset-y-[-3px] left-1/2 w-px bg-border" />
                {!zero && (
                  <span
                    className={cn("absolute inset-y-0 rounded-full", pos ? "left-1/2 bg-emerald-500" : "right-1/2 bg-rose-500")}
                    style={{ width: `${pct}%` }}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="px-1 text-xs text-muted-foreground">
        Balance = paid − share + sent − received. Balances always add up to zero.
      </p>
    </div>
  );
}
