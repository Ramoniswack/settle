// Share links: the group is packed into the URL fragment (after #), which
// browsers never send to a server, and deflate-compressed.

import type { Expense, Settlement } from "./engine";
import { currencyByCode } from "./money";
import type { Group } from "./store";

type Packed = {
  v: 1;
  n: string; // name
  j: string; // emoji
  c: string; // currency code
  m: string[]; // member names; members are referred to by index below
  e: [string, number, number, string, string, "e" | "s" | "x", [number, number][]][]; // title, cents, payer, date, category, mode, parts
  s: [number, number, number, string][]; // from, to, cents, date
};

const modes = { equal: "e", shares: "s", exact: "x" } as const;
const unmodes = { e: "equal", s: "shares", x: "exact" } as const;

function pack(g: Group): Packed {
  const idx = new Map(g.members.map((m, i) => [m.id, i]));
  return {
    v: 1,
    n: g.name,
    j: g.emoji,
    c: g.currency.code,
    m: g.members.map((m) => m.name),
    e: g.expenses.map((e) => [
      e.title,
      e.amount,
      idx.get(e.paidBy) ?? 0,
      e.date,
      e.category,
      modes[e.split.mode],
      Object.entries(e.split.parts).filter(([id]) => idx.has(id)).map(([id, v]) => [idx.get(id)!, v]),
    ]),
    s: g.settlements.map((s) => [idx.get(s.from) ?? 0, idx.get(s.to) ?? 0, s.amount, s.date]),
  };
}

function unpack(p: Packed, newId: () => string): Group {
  const members = p.m.map((name) => ({ id: newId(), name }));
  const id = (i: number) => members[i]?.id ?? members[0].id;
  const expenses: Expense[] = p.e.map(([title, amount, payer, date, category, mode, parts]) => ({
    id: newId(),
    title,
    amount,
    paidBy: id(payer),
    date,
    category,
    split: { mode: unmodes[mode], parts: Object.fromEntries(parts.map(([i, v]) => [id(i), v])) },
  }));
  const settlements: Settlement[] = p.s.map(([from, to, amount, date]) => ({ id: newId(), from: id(from), to: id(to), amount, date }));
  const now = Date.now();
  return { id: newId(), name: p.n, emoji: p.j, currency: currencyByCode(p.c), members, expenses, settlements, createdAt: now, updatedAt: now };
}

const b64url = (bytes: Uint8Array) => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function through(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const res = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

export async function encodeGroup(g: Group): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(pack(g)));
  return "1" + b64url(await through(json, new CompressionStream("deflate-raw")));
}

export async function decodeGroup(code: string, newId: () => string = () => crypto.randomUUID()): Promise<Group> {
  if (!code.startsWith("1")) throw new Error("Unknown link version");
  const json = await through(unb64url(code.slice(1)), new DecompressionStream("deflate-raw"));
  const p = JSON.parse(new TextDecoder().decode(json)) as Packed;
  if (p.v !== 1 || !Array.isArray(p.m) || p.m.length === 0) throw new Error("Broken link");
  return unpack(p, newId);
}

export function shareUrl(code: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return `${location.origin}${base}/share/#${code}`;
}
