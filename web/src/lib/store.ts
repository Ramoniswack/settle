"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Expense, Member, Settlement } from "./engine";
import type { Currency } from "./money";

export interface Group {
  id: string;
  name: string;
  emoji: string;
  currency: Currency;
  members: Member[];
  expenses: Expense[];
  settlements: Settlement[];
  createdAt: number;
  updatedAt: number;
}

export type GroupInput = Pick<Group, "name" | "emoji" | "currency" | "members">;

interface State {
  groups: Group[];
  createGroup: (g: GroupInput) => string;
  updateGroup: (id: string, g: Partial<GroupInput>) => void;
  deleteGroup: (id: string) => Group | undefined;
  restoreGroup: (g: Group) => void;
  saveExpense: (groupId: string, e: Expense) => void;
  deleteExpense: (groupId: string, expenseId: string) => Expense | undefined;
  addSettlement: (groupId: string, s: Settlement) => void;
  deleteSettlement: (groupId: string, id: string) => void;
}

export const newId = () => crypto.randomUUID();
export const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time

function touch(groups: Group[], id: string, fn: (g: Group) => Group): Group[] {
  return groups.map((g) => (g.id === id ? { ...fn(g), updatedAt: Date.now() } : g));
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      groups: [],
      createGroup: (input) => {
        const id = newId();
        const now = Date.now();
        set((s) => ({ groups: [{ ...input, id, expenses: [], settlements: [], createdAt: now, updatedAt: now }, ...s.groups] }));
        return id;
      },
      updateGroup: (id, input) => set((s) => ({ groups: touch(s.groups, id, (g) => ({ ...g, ...input })) })),
      deleteGroup: (id) => {
        const g = get().groups.find((x) => x.id === id);
        set((s) => ({ groups: s.groups.filter((x) => x.id !== id) }));
        return g;
      },
      restoreGroup: (g) => set((s) => ({ groups: [g, ...s.groups.filter((x) => x.id !== g.id)] })),
      saveExpense: (groupId, e) =>
        set((s) => ({
          groups: touch(s.groups, groupId, (g) => {
            const exists = g.expenses.some((x) => x.id === e.id);
            return { ...g, expenses: exists ? g.expenses.map((x) => (x.id === e.id ? e : x)) : [...g.expenses, e] };
          }),
        })),
      deleteExpense: (groupId, expenseId) => {
        const e = get().groups.find((g) => g.id === groupId)?.expenses.find((x) => x.id === expenseId);
        set((s) => ({ groups: touch(s.groups, groupId, (g) => ({ ...g, expenses: g.expenses.filter((x) => x.id !== expenseId) })) }));
        return e;
      },
      addSettlement: (groupId, st) =>
        set((s) => ({ groups: touch(s.groups, groupId, (g) => ({ ...g, settlements: [...g.settlements, st] })) })),
      deleteSettlement: (groupId, id) =>
        set((s) => ({ groups: touch(s.groups, groupId, (g) => ({ ...g, settlements: g.settlements.filter((x) => x.id !== id) })) })),
    }),
    {
      name: "settle:v2",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ groups: s.groups }),
    },
  ),
);

export const useGroup = (id: string | null) => useStore((s) => s.groups.find((g) => g.id === id));
