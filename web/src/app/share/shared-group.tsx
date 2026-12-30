"use client";

import { use } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Download, Eye } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { category } from "@/lib/categories";
import { formatMoney } from "@/lib/money";
import { decodeGroup } from "@/lib/share";
import { useStore, type Group } from "@/lib/store";
import { summarize } from "@/lib/summary";

// One decode per link, so suspending and re-rendering reuse the same promise.
const decoded = new Map<string, Promise<Group | null>>();
function load(code: string) {
  if (!decoded.has(code)) decoded.set(code, decodeGroup(code).catch(() => null));
  return decoded.get(code)!;
}

export function SharedGroup() {
  use(browser("The shared group lives in the URL fragment, which only the browser can read."));
  const code = location.hash.slice(1);
  const group = code ? use(load(code)) : null;
  const router = useRouter();
  const restoreGroup = useStore((s) => s.restoreGroup);

  if (!group) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 pb-16 text-center">
        <p className="text-4xl">🔗</p>
        <h1 className="text-xl font-semibold">This link is incomplete</h1>
        <p className="max-w-sm text-muted-foreground">Some chat apps cut long links. Ask your friend to share it again, or copy the whole link.</p>
        <Button size="xl" className="mt-2" nativeButton={false} render={<Link href="/" />}>
          Open settle
        </Button>
      </main>
    );
  }

  const g = group;
  const s = summarize(g);
  const cur = g.currency;

  function save() {
    restoreGroup(g);
    router.push(`/group/?id=${g.id}`);
  }

  return (
    <main className="flex-1 pb-32">
      <div className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-sm text-secondary-foreground">
        <Eye className="size-4 shrink-0" /> You&apos;re viewing a shared copy. Save it to add expenses.
      </div>

      <div className="mt-5 flex items-center gap-3">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-3xl">{g.emoji}</span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{g.name}</h1>
          <p className="text-sm text-muted-foreground">
            {formatMoney(s.total, cur, { compact: true })} spent · {g.members.length} people · {g.expenses.length} expenses
          </p>
        </div>
      </div>

      <section className="mt-6">
        <h2 className="mb-2 px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">Who pays whom</h2>
        {s.payments.length === 0 ? (
          <p className="rounded-2xl border bg-card p-4 text-center font-medium">Everyone is settled up 🎉</p>
        ) : (
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
            {s.payments.map((p) => (
              <li key={`${p.from}-${p.to}`} className="flex items-center gap-3 px-4 py-3.5">
                <span className="flex shrink-0 items-center">
                  <Avatar name={s.name(p.from)} />
                  <span className="z-10 -mx-1.5 flex size-5 items-center justify-center rounded-full border bg-card text-muted-foreground">
                    <ArrowRight className="size-3" />
                  </span>
                  <Avatar name={s.name(p.to)} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">{s.name(p.from)}</span> pays{" "}
                    <span className="font-medium text-foreground">{s.name(p.to)}</span>
                  </p>
                  <p className="text-lg font-semibold tracking-tight tabular-nums">{formatMoney(p.amount, cur)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6">
        <h2 className="mb-2 px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">Expenses</h2>
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {[...g.expenses].reverse().map((e) => {
            const Icon = category(e.category).icon;
            return (
              <li key={e.id} className="flex items-center gap-3 px-4 py-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-secondary">
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{e.title}</span>
                  <span className="block text-xs text-muted-foreground">{s.name(e.paidBy)} paid</span>
                </span>
                <span className="text-sm font-semibold tabular-nums">{formatMoney(e.amount, cur, { compact: true })}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl gap-2.5 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
          <Button size="xl" variant="outline" className="flex-1" nativeButton={false} render={<Link href="/" />}>
            Start your own
          </Button>
          <Button size="xl" className="flex-1" onClick={save}>
            <Download /> Save to my groups
          </Button>
        </div>
      </div>
    </main>
  );
}
