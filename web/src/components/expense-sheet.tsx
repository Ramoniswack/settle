"use client";

import { useMemo, useState } from "react";
import { Check, Minus, Plus, Trash2 } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ResponsiveSheet } from "@/components/responsive-sheet";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CATEGORIES, category, guessCategory } from "@/lib/categories";
import { parseAmount } from "@/lib/csv";
import { expenseShares, splitError, type Expense, type SplitMode } from "@/lib/engine";
import { formatMoney } from "@/lib/money";
import { newId, today, type Group } from "@/lib/store";
import { cn } from "@/lib/utils";

export function ExpenseSheet({
  open,
  onOpenChange,
  group,
  expense,
  onSave,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group: Group;
  expense?: Expense;
  onSave: (e: Expense) => void;
  onDelete?: (e: Expense) => void;
}) {
  const members = group.members;
  const cur = group.currency;
  const ids = members.map((m) => m.id);

  const [amountText, setAmountText] = useState(expense ? (expense.amount / 100).toString() : "");
  const [title, setTitle] = useState(expense?.title ?? "");
  const [cat, setCat] = useState<string | null>(expense?.category ?? null); // null = follow the title
  const [paidBy, setPaidBy] = useState(expense?.paidBy ?? members[0]?.id);
  const [date, setDate] = useState(expense?.date ?? today());
  const [mode, setMode] = useState<SplitMode>(expense?.split.mode ?? "equal");

  // Each mode keeps its own inputs, so switching tabs never loses what was typed.
  const init = (m: SplitMode) => (expense?.split.mode === m ? expense.split.parts : undefined);
  const [included, setIncluded] = useState<Set<string>>(() => new Set(init("equal") ? Object.keys(init("equal")!).filter((id) => init("equal")![id] > 0) : ids));
  const [shares, setShares] = useState<Record<string, number>>(() => init("shares") ?? Object.fromEntries(ids.map((id) => [id, 1])));
  const [exact, setExact] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(init("exact") ?? {}).map(([id, c]) => [id, (c / 100).toString()])),
  );

  const amount = parseAmount(amountText) ?? 0;
  const categoryId = cat ?? guessCategory(title);
  const CatIcon = category(categoryId).icon;

  const parts: Record<string, number> = useMemo(() => {
    if (mode === "equal") return Object.fromEntries(ids.filter((id) => included.has(id)).map((id) => [id, 1]));
    if (mode === "shares") return Object.fromEntries(ids.filter((id) => (shares[id] ?? 0) > 0).map((id) => [id, shares[id]]));
    return Object.fromEntries(ids.map((id) => [id, parseAmount(exact[id] ?? "") ?? 0]).filter(([, c]) => (c as number) > 0));
  }, [mode, ids, included, shares, exact]);

  const draft: Expense = {
    id: expense?.id ?? newId(),
    title: title.trim() || category(categoryId).label,
    amount,
    paidBy: paidBy ?? ids[0],
    date,
    category: categoryId,
    split: { mode, parts },
  };
  const preview = amount > 0 ? expenseShares(draft, ids) : new Map<string, number>();
  const error = amountText.trim() && parseAmount(amountText) === null ? "Enter an amount like 1200 or 1200.50" : splitError(draft, ids);
  const assigned = Object.values(parts).reduce((a, b) => a + b, 0);

  function save() {
    if (error) return;
    onSave(draft);
    onOpenChange(false);
  }

  const money = (c: number) => formatMoney(c, cur);

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={expense ? "Edit expense" : "Add expense"}
      footer={
        <>
          {expense && onDelete && (
            <Button
              variant="ghost"
              size="xl"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              aria-label="Delete expense"
              onClick={() => {
                onDelete(expense);
                onOpenChange(false);
              }}
            >
              <Trash2 />
            </Button>
          )}
          <Button variant="outline" size="xl" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button size="xl" className="flex-1" disabled={!!error} onClick={save}>
            {expense ? "Save" : "Add"}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        {/* Amount */}
        <div className="flex flex-col items-center gap-1 pt-1">
          <label htmlFor="amount" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Amount
          </label>
          <div className="flex items-baseline justify-center gap-1.5">
            <span className="text-2xl font-medium text-muted-foreground">{cur.symbol}</span>
            <input
              id="amount"
              inputMode="decimal"
              autoComplete="off"
              autoFocus={!expense}
              placeholder="0"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value.replace(/[^\d.,]/g, ""))}
              onKeyDown={(e) => e.key === "Enter" && save()}
              className="w-full max-w-[12ch] bg-transparent text-center text-5xl font-semibold tracking-tight tabular-nums outline-none placeholder:text-muted-foreground/40"
              style={{ width: `${Math.max(2, amountText.length + 1)}ch` }}
            />
          </div>
        </div>

        {/* Description + category */}
        <div className="flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="outline" size="icon" className="size-11 shrink-0 rounded-lg" aria-label={`Category: ${category(categoryId).label}`}>
                  <CatIcon className="size-5" />
                </Button>
              }
            />
            <DropdownMenuContent align="start" className="max-h-72 w-52">
              {CATEGORIES.map((c) => (
                <DropdownMenuItem key={c.id} onClick={() => setCat(c.id)}>
                  <c.icon />
                  {c.label}
                  {c.id === categoryId && <Check className="ml-auto" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Input
            aria-label="Description"
            className="h-11 text-base"
            placeholder="What was it for?"
            value={title}
            maxLength={60}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        {/* Paid by */}
        <div className="space-y-2">
          <Label>Paid by</Label>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="radiogroup" aria-label="Paid by">
            {members.map((m) => {
              const on = m.id === paidBy;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPaidBy(m.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-2 rounded-full border py-1 pr-3.5 pl-1 text-sm transition-colors",
                    on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                  )}
                >
                  {on ? (
                    <span className="flex size-8 items-center justify-center rounded-full bg-primary-foreground text-primary">
                      <Check className="size-4" strokeWidth={3} />
                    </span>
                  ) : (
                    <Avatar name={m.name} size="sm" />
                  )}
                  {m.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="date">Date</Label>
          <Input id="date" type="date" className="h-11 text-base" value={date} max={today()} onChange={(e) => setDate(e.target.value || today())} />
        </div>

        {/* Split */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Label>Split</Label>
            <Tabs value={mode} onValueChange={(v) => setMode(v as SplitMode)}>
              <TabsList>
                <TabsTrigger value="equal" className="px-3">Equally</TabsTrigger>
                <TabsTrigger value="shares" className="px-3">Shares</TabsTrigger>
                <TabsTrigger value="exact" className="px-3">Exact</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <ul className="divide-y rounded-xl border">
            {members.map((m) => {
              const share = preview.get(m.id);
              const on = (parts[m.id] ?? 0) > 0;
              return (
                <li key={m.id} className={cn("flex min-h-14 items-center gap-3 px-3 py-2", !on && mode !== "exact" && "opacity-60")}>
                  {mode === "equal" ? (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      aria-label={`Include ${m.name}`}
                      onClick={() => {
                        const next = new Set(included);
                        if (next.has(m.id)) next.delete(m.id);
                        else next.add(m.id);
                        setIncluded(next);
                      }}
                      className="flex flex-1 items-center gap-3 text-left"
                    >
                      <span className={cn("flex size-5 items-center justify-center rounded-md border transition-colors", on && "border-primary bg-primary text-primary-foreground")}>
                        {on && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      <Avatar name={m.name} size="sm" />
                      <span className="flex-1 truncate">{m.name}</span>
                    </button>
                  ) : (
                    <>
                      <Avatar name={m.name} size="sm" />
                      <span className="flex-1 truncate">{m.name}</span>
                    </>
                  )}

                  {mode === "shares" && (
                    <div className="flex items-center gap-1">
                      <Button variant="outline" size="icon" className="size-9" aria-label={`Fewer shares for ${m.name}`} onClick={() => setShares({ ...shares, [m.id]: Math.max(0, (shares[m.id] ?? 0) - 1) })}>
                        <Minus />
                      </Button>
                      <span className="w-7 text-center font-medium tabular-nums">{shares[m.id] ?? 0}</span>
                      <Button variant="outline" size="icon" className="size-9" aria-label={`More shares for ${m.name}`} onClick={() => setShares({ ...shares, [m.id]: Math.min(99, (shares[m.id] ?? 0) + 1) })}>
                        <Plus />
                      </Button>
                    </div>
                  )}

                  {mode === "exact" ? (
                    <div className="relative w-32">
                      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">{cur.symbol}</span>
                      <Input
                        inputMode="decimal"
                        aria-label={`${m.name}'s amount`}
                        className="h-10 pl-9 text-right tabular-nums"
                        placeholder="0"
                        value={exact[m.id] ?? ""}
                        onChange={(e) => setExact({ ...exact, [m.id]: e.target.value.replace(/[^\d.,]/g, "") })}
                      />
                    </div>
                  ) : (
                    <span className={cn("w-24 text-right text-sm tabular-nums", share ? "font-medium" : "text-muted-foreground")}>{share ? money(share) : "—"}</span>
                  )}
                </li>
              );
            })}
          </ul>

          <p className={cn("min-h-5 text-sm", error && amount > 0 ? "text-destructive" : "text-muted-foreground")} role="status">
            {mode === "exact" && amount > 0
              ? assigned === amount
                ? "All assigned ✓"
                : assigned < amount
                  ? `${money(amount - assigned)} left to assign`
                  : `${money(assigned - amount)} too much`
              : amount > 0 && !error
                ? mode === "equal"
                  ? `${money(Math.floor(amount / Object.keys(parts).length))} each between ${Object.keys(parts).length}`
                  : `${Object.values(parts).reduce((a, b) => a + b, 0)} shares in total`
                : error && amount > 0
                  ? error
                  : ""}
          </p>
        </div>
      </div>
    </ResponsiveSheet>
  );
}
