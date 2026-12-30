"use client";

import { useState, type KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ResponsiveSheet } from "@/components/responsive-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Member } from "@/lib/engine";
import { CURRENCIES, currencyByCode, currencyLabel, defaultCurrency } from "@/lib/money";
import { newId, type Group, type GroupInput } from "@/lib/store";
import { cn } from "@/lib/utils";

const EMOJIS = ["🏔️", "🏖️", "🏠", "🍜", "🎉", "✈️", "💼", "⚽"];

export function GroupSheet({
  open,
  onOpenChange,
  group,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group?: Group;
  onSave: (input: GroupInput) => void;
}) {
  const [name, setName] = useState(group?.name ?? "");
  const [emoji, setEmoji] = useState(group?.emoji ?? EMOJIS[0]);
  const [currency, setCurrency] = useState(group?.currency ?? defaultCurrency());
  const [members, setMembers] = useState<Member[]>(group?.members ?? []);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  const used = new Set(group ? [...group.expenses.flatMap((e) => [e.paidBy, ...Object.keys(e.split.parts)]), ...group.settlements.flatMap((s) => [s.from, s.to])] : []);

  function addMember() {
    const n = draft.trim().replace(/[;:,"]/g, "");
    if (!n) return;
    if (members.some((m) => m.name.toLowerCase() === n.toLowerCase())) {
      setError(`${n} is already in the group`);
      return;
    }
    setMembers([...members, { id: newId(), name: n }]);
    setDraft("");
    setError("");
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      addMember();
    } else if (e.key === "Backspace" && !draft && members.length && !used.has(members[members.length - 1].id)) {
      setMembers(members.slice(0, -1));
    }
  }

  function save() {
    const pending = draft.trim();
    const all = pending && !members.some((m) => m.name.toLowerCase() === pending.toLowerCase()) ? [...members, { id: newId(), name: pending.replace(/[;:,"]/g, "") }] : members;
    if (!name.trim()) return setError("Give the group a name");
    if (all.length < 2) return setError("Add at least two people");
    onSave({ name: name.trim(), emoji, currency, members: all });
    onOpenChange(false);
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={group ? "Edit group" : "New group"}
      description={group ? undefined : "A trip, a flat, a team lunch — anything you split."}
      footer={
        <>
          <Button variant="outline" size="xl" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button size="xl" className="flex-1" onClick={save}>
            {group ? "Save" : "Create group"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="group-name">Name</Label>
          <div className="flex gap-2">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg border bg-muted text-xl">{emoji}</span>
            <Input id="group-name" className="h-11 text-base" placeholder="Pokhara trip" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} autoFocus={!group} />
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1" role="radiogroup" aria-label="Icon">
            {EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                role="radio"
                aria-checked={emoji === e}
                onClick={() => setEmoji(e)}
                className={cn("flex size-9 items-center justify-center rounded-lg text-lg transition-colors hover:bg-muted", emoji === e && "bg-primary/10 ring-2 ring-primary")}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="member-input">People</Label>
          <div className="rounded-lg border p-2 focus-within:ring-[3px] focus-within:ring-ring/50">
            <ul className="flex flex-wrap gap-1.5">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-1.5 rounded-full bg-muted py-1 pr-1 pl-1">
                  <Avatar name={m.name} size="xs" />
                  <span className="text-sm">{m.name}</span>
                  <button
                    type="button"
                    disabled={used.has(m.id)}
                    title={used.has(m.id) ? `${m.name} is in an expense` : `Remove ${m.name}`}
                    aria-label={`Remove ${m.name}`}
                    onClick={() => setMembers(members.filter((x) => x.id !== m.id))}
                    className="flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-30"
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
              <li className="flex min-w-32 flex-1 items-center">
                <input
                  id="member-input"
                  className="h-8 w-full bg-transparent px-1 text-base outline-none placeholder:text-muted-foreground"
                  placeholder={members.length ? "Add another" : "Type a name, press Enter"}
                  value={draft}
                  maxLength={30}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={onKey}
                  enterKeyHint="done"
                />
                {draft.trim() && (
                  <Button type="button" size="icon-sm" variant="ghost" onClick={addMember} aria-label="Add person">
                    <Plus />
                  </Button>
                )}
              </li>
            </ul>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Currency</Label>
          <Select value={currency.code} onValueChange={(v) => v && setCurrency(currencyByCode(v))}>
            <SelectTrigger className="h-11 w-full">
              <SelectValue>{(code: string) => currencyLabel(currencyByCode(code))}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {CURRENCIES.map((c) => (
                <SelectItem key={c.code} value={c.code}>
                  {currencyLabel(c)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </ResponsiveSheet>
  );
}
