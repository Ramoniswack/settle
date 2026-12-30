"use client";

import { use, useState } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Download, MoreHorizontal, Pencil, Plus, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { copyText } from "@/lib/clipboard";
import { ExpenseSheet } from "@/components/expense-sheet";
import { GroupSheet } from "@/components/group-sheet";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toCSV } from "@/lib/csv";
import type { Expense } from "@/lib/engine";
import { formatMoney } from "@/lib/money";
import { encodeGroup, shareUrl } from "@/lib/share";
import { useGroup, useStore, type Group } from "@/lib/store";
import { summarize, summaryText } from "@/lib/summary";
import { BalancesTab } from "./balances-tab";
import { ExpensesTab } from "./expenses-tab";
import { SettleTab } from "./settle-tab";

export function GroupView() {
  use(browser("Groups are stored in this browser's localStorage."));
  const id = useSearchParams().get("id");
  const group = useGroup(id);
  if (!group) return <NotFound />;
  return <GroupScreen key={group.id} group={group} />;
}

function NotFound() {
  return (
    <main className="mx-auto flex max-w-sm flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-4xl">🧭</p>
      <h1 className="text-xl font-semibold">This group isn&apos;t on this device</h1>
      <p className="text-muted-foreground">Groups are saved in the browser where they were made. Ask for a share link to open it here.</p>
      <Button size="xl" nativeButton={false} render={<Link href="/" />}>
        Go to your groups
      </Button>
    </main>
  );
}

export async function shareGroup(group: Group) {
  const s = summarize(group);
  const url = shareUrl(await encodeGroup(group));
  const text = summaryText(group, s);
  if (navigator.share) {
    try {
      await navigator.share({ title: group.name, text, url });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  if (await copyText(`${text}\n\n${url}`)) toast.success("Link and summary copied", { description: "Paste it in your group chat." });
  else toast.error("Couldn't copy. Your browser blocked the clipboard.");
}

function GroupScreen({ group }: { group: Group }) {
  const router = useRouter();
  const { saveExpense, deleteExpense, updateGroup, deleteGroup, restoreGroup } = useStore.getState();
  const [tab, setTab] = useState("expenses");
  const [editing, setEditing] = useState<Expense | "new" | null>(null);
  const [editingGroup, setEditingGroup] = useState(false);
  const s = summarize(group);
  const cur = group.currency;

  function removeExpense(e: Expense) {
    deleteExpense(group.id, e.id);
    toast(`Deleted “${e.title}”`, { action: { label: "Undo", onClick: () => saveExpense(group.id, e) } });
  }

  function removeGroup() {
    const g = deleteGroup(group.id);
    router.push("/");
    if (g) toast(`Deleted “${g.name}”`, { action: { label: "Undo", onClick: () => restoreGroup(g) } });
  }

  function exportCSV() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([toCSV(group.members, group.expenses)], { type: "text/csv" }));
    a.download = `${group.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "settle"}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
      <header className="sticky top-0 z-20 bg-background/85 px-2 pt-[env(safe-area-inset-top)] backdrop-blur-md sm:px-4">
        <div className="flex h-14 items-center gap-1">
          <Button variant="ghost" size="icon" className="size-10" aria-label="Back to groups" nativeButton={false} render={<Link href="/" />}>
            <ArrowLeft className="size-5" />
          </Button>
          <span className="text-xl" aria-hidden>
            {group.emoji}
          </span>
          <h1 className="ml-1.5 min-w-0 flex-1 truncate text-lg font-semibold">{group.name}</h1>
          <Button variant="ghost" size="icon" className="size-10" aria-label="Share" onClick={() => shareGroup(group)} disabled={!group.expenses.length}>
            <Share2 className="size-5" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-10" aria-label="More" />}>
              <MoreHorizontal className="size-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => setEditingGroup(true)}>
                <Pencil /> Edit group
              </DropdownMenuItem>
              <DropdownMenuItem onClick={exportCSV} disabled={!group.expenses.length}>
                <Download /> Export CSV
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={removeGroup}>
                <Trash2 /> Delete group
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <main className={`flex-1 px-4 sm:px-6 ${tab === "expenses" ? "pb-28" : "pb-10"}`}>
        <section className="mt-2 grid grid-cols-2 gap-3" aria-label="Summary">
          <div className="rounded-2xl border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Total spent</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{formatMoney(s.total, cur, { compact: true })}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {group.expenses.length} expense{group.expenses.length === 1 ? "" : "s"} · {group.members.length} people
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTab("settle")}
            className="rounded-2xl border bg-card p-4 text-left transition-colors hover:border-primary/40"
          >
            <p className="text-xs font-medium text-muted-foreground">To settle up</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
              {s.payments.length ? `${s.payments.length} payment${s.payments.length === 1 ? "" : "s"}` : group.expenses.length ? "All even" : "—"}
            </p>
            <p className="mt-0.5 text-xs text-primary">{s.payments.length ? "See who pays whom →" : "\u00a0"}</p>
          </button>
        </section>

        <Tabs value={tab} onValueChange={(v) => setTab(v as string)} className="mt-5">
          <TabsList variant="line" className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 h-11 w-full justify-start gap-4 border-b bg-background/85 backdrop-blur-md">
            <TabsTrigger value="expenses" className="flex-none px-0 text-[15px]">Expenses</TabsTrigger>
            <TabsTrigger value="balances" className="flex-none px-0 text-[15px]">Balances</TabsTrigger>
            <TabsTrigger value="settle" className="flex-none px-0 text-[15px]">
              Settle up
              {s.payments.length > 0 && (
                <span className="ml-1 rounded-full bg-primary px-1.5 text-[11px] leading-5 font-semibold text-primary-foreground tabular-nums">{s.payments.length}</span>
              )}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="expenses" className="pt-3">
            <ExpensesTab group={group} onOpen={(e) => setEditing(e)} onAdd={() => setEditing("new")} />
          </TabsContent>
          <TabsContent value="balances" className="pt-4">
            <BalancesTab group={group} summary={s} />
          </TabsContent>
          <TabsContent value="settle" className="pt-4">
            <SettleTab group={group} summary={s} />
          </TabsContent>
        </Tabs>
      </main>

      {tab === "expenses" && group.expenses.length + group.settlements.length > 0 && (
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-3xl justify-end px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
        <Button size="xl" className="pointer-events-auto h-14 rounded-full px-6 shadow-lg shadow-primary/25" onClick={() => setEditing("new")}>
          <Plus /> Add expense
        </Button>
      </div>
      )}

      {editing && (
        <ExpenseSheet
          key={editing === "new" ? "new" : editing.id}
          open
          onOpenChange={(o) => !o && setEditing(null)}
          group={group}
          expense={editing === "new" ? undefined : editing}
          onSave={(e) => {
            saveExpense(group.id, e);
            toast.success(editing === "new" ? "Expense added" : "Expense updated");
          }}
          onDelete={removeExpense}
        />
      )}
      {editingGroup && (
        <GroupSheet open onOpenChange={setEditingGroup} group={group} onSave={(input) => updateGroup(group.id, input)} />
      )}
    </div>
  );
}
