"use client";

import { use, useRef, useState } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, FileUp, Lock, Plus, Share2, Sparkles, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { AvatarStack } from "@/components/avatar";
import { GroupSheet } from "@/components/group-sheet";
import { Button } from "@/components/ui/button";
import { fromCSV } from "@/lib/csv";
import { defaultCurrency, formatMoney } from "@/lib/money";
import { sampleTrip } from "@/lib/sample";
import { useStore, type Group } from "@/lib/store";
import { summarize } from "@/lib/summary";

export function Home() {
  use(browser("Groups are stored in this browser's localStorage."));
  const groups = useStore((s) => s.groups);
  const createGroup = useStore((s) => s.createGroup);
  const saveExpense = useStore((s) => s.saveExpense);
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function openSample() {
    const { group, expenses } = sampleTrip(defaultCurrency());
    const id = createGroup(group);
    expenses.forEach((e) => saveExpense(id, e));
    router.push(`/group/?id=${id}`);
  }

  async function importFile(file: File) {
    try {
      const { members, expenses } = fromCSV(await file.text());
      const id = createGroup({ name: file.name.replace(/\.csv$/i, ""), emoji: "📄", currency: defaultCurrency(), members });
      expenses.forEach((e) => saveExpense(id, e));
      toast.success(`Imported ${expenses.length} expenses`);
      router.push(`/group/?id=${id}`);
    } catch (e) {
      toast.error("Couldn't import that file", { description: (e as Error).message });
    }
  }

  const fileInput = (
    <input
      ref={fileRef}
      type="file"
      accept=".csv,text/csv"
      hidden
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) importFile(f);
        e.target.value = "";
      }}
    />
  );

  const sheet = (
    <GroupSheet
      key={creating ? "open" : "closed"}
      open={creating}
      onOpenChange={setCreating}
      onSave={(input) => {
        const id = createGroup(input);
        router.push(`/group/?id=${id}`);
      }}
    />
  );

  if (groups.length === 0) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center py-10 text-center">
        <HeroArt />
        <h1 className="mt-8 max-w-md text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Split bills without the awkward math</h1>
        <p className="mt-3 max-w-sm text-balance text-muted-foreground">
          Add who paid what on a trip, in a flat or at dinner. settle works out the fewest payments to make everyone even.
        </p>
        <div className="mt-8 flex w-full max-w-xs flex-col gap-2.5">
          <Button size="xl" onClick={() => setCreating(true)}>
            <Plus /> Create a group
          </Button>
          <Button size="xl" variant="outline" onClick={openSample}>
            <Sparkles /> Try a sample trip
          </Button>
          <button type="button" onClick={() => fileRef.current?.click()} className="mt-1 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            or import a CSV
          </button>
        </div>
        <ul className="mt-12 grid w-full max-w-lg gap-3 text-left text-sm sm:grid-cols-3">
          {[
            { icon: Lock, title: "No sign-up", text: "Data stays on your phone." },
            { icon: Share2, title: "Share a link", text: "Friends see the same result." },
            { icon: WifiOff, title: "Works offline", text: "Add expenses anywhere." },
          ].map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 rounded-xl border bg-card p-3 sm:flex-col sm:gap-2">
              <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
              <div>
                <p className="font-medium">{title}</p>
                <p className="text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        {fileInput}
        {sheet}
      </main>
    );
  }

  return (
    <main className="flex-1 py-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Your groups</h1>
        <div className="flex gap-2">
          <Button variant="ghost" size="lg" onClick={() => fileRef.current?.click()} aria-label="Import CSV" className="hidden sm:inline-flex">
            <FileUp /> Import
          </Button>
          <Button size="lg" onClick={() => setCreating(true)}>
            <Plus /> New group
          </Button>
        </div>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {groups.map((g) => (
          <li key={g.id}>
            <GroupCard group={g} />
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => fileRef.current?.click()} className="mt-6 flex w-full items-center justify-center gap-2 text-sm text-muted-foreground hover:text-foreground sm:hidden">
        <FileUp className="size-4" /> Import a CSV
      </button>
      {fileInput}
      {sheet}
    </main>
  );
}

function GroupCard({ group }: { group: Group }) {
  const s = summarize(group);
  const n = s.payments.length;
  return (
    <Link
      href={`/group/?id=${group.id}`}
      className="group flex items-center gap-4 rounded-2xl border bg-card p-4 transition-all outline-none hover:border-primary/40 hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99]"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-secondary text-2xl">{group.emoji}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{group.name}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {group.expenses.length === 0 ? "No expenses yet" : `${formatMoney(s.total, group.currency, { compact: true })} spent`}
        </p>
        <div className="mt-2.5 flex items-center gap-2">
          <AvatarStack names={group.members.map((m) => m.name)} />
          {group.expenses.length > 0 && (
            <span
              className={
                n
                  ? "rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                  : "rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
              }
            >
              {n ? `${n} to settle` : "Settled up"}
            </span>
          )}
        </div>
      </div>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

function HeroArt() {
  return (
    <div className="relative h-36 w-64" aria-hidden>
      <div className="absolute top-2 left-0 w-40 -rotate-6 rounded-2xl border bg-card p-3 text-left shadow-sm">
        <p className="text-[11px] text-muted-foreground">Dinner · Sita paid</p>
        <p className="text-lg font-semibold tabular-nums">Rs 4,200</p>
        <div className="mt-2 flex -space-x-1.5">
          {["bg-rose-200", "bg-sky-200", "bg-amber-200"].map((c) => (
            <span key={c} className={`size-5 rounded-full ring-2 ring-card ${c}`} />
          ))}
        </div>
      </div>
      <div className="absolute right-0 bottom-0 w-44 rotate-3 rounded-2xl bg-primary p-3 text-left text-primary-foreground shadow-lg">
        <p className="text-[11px] opacity-80">Settle up</p>
        <p className="text-sm font-medium">Hari → Sita</p>
        <p className="text-lg font-semibold tabular-nums">Rs 1,400</p>
      </div>
    </div>
  );
}
