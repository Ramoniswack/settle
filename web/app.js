// settle web app: the UI keeps a small state object, turns it into the
// same CSV the CLI reads, and asks the Go engine (WebAssembly) to settle it.

const STORE_KEY = "settle:v1";
const $ = (id) => document.getElementById(id);

let state = load() ?? blank();
let editingId = null;
let draftSplit = {}; // name -> weight (0 = not sharing)
let engineReady = false;

function blank() {
  return { name: "", currency: "", lakh: false, people: [], expenses: [] };
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    return s && Array.isArray(s.people) && Array.isArray(s.expenses) ? s : null;
  } catch {
    return null;
  }
}

function save() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

// ---------- money ----------

function group(whole, lakh) {
  if (!lakh || whole.length <= 3) return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return head + "," + whole.slice(-3);
}

export function money(cents, { currency = "", lakh = false } = {}) {
  if (cents < 0) return "-" + money(-cents, { currency, lakh });
  const s = group(String(Math.floor(cents / 100)), lakh) + "." + String(cents % 100).padStart(2, "0");
  return currency ? `${currency} ${s}` : s;
}

const fmt = (c) => money(c, state);

// ---------- CSV (same format as the CLI) ----------

const quote = (v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

function weightText(w) {
  return Number.isInteger(w) ? String(w) : String(Number(w.toFixed(2)));
}

export function toCSV(s) {
  const rows = ["date,paid_by,amount,split_between,note"];
  for (const e of s.expenses) {
    const split = Object.entries(e.split)
      .filter(([, w]) => w > 0)
      .map(([n, w]) => (w === 1 ? n : `${n}:${weightText(w)}`))
      .join(";");
    rows.push([e.date ?? "", e.paidBy, e.amount, split, e.note ?? ""].map(quote).join(","));
  }
  return rows.join("\n") + "\n";
}

// Minimal CSV reader for files exported by settle or a spreadsheet.
export function parseCSV(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push(field), (field = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field), rows.push(row), (row = []), (field = "");
    } else field += c;
  }
  if (field || row.length) row.push(field), rows.push(row);
  return rows.filter((r) => r.some((f) => f.trim()) && !r[0].trim().startsWith("#"));
}

// Turn a settle CSV into app state. The Go engine validates it first, so
// anything it accepts here is something the CLI accepts too.
export function fromCSV(text) {
  const check = JSON.parse(globalThis.settleCompute(text));
  if (check.error) throw new Error(check.error);
  const [header, ...rows] = parseCSV(text);
  const col = Object.fromEntries(header.map((h, i) => [h.trim().toLowerCase(), i]));
  const people = [];
  const known = (n) => {
    const hit = people.find((p) => p.toLowerCase() === n.toLowerCase());
    if (hit) return hit;
    people.push(n);
    return n;
  };
  const parsed = rows.map((r) => ({
    date: (r[col.date] ?? "").trim(),
    paidBy: known((r[col.paid_by] ?? "").trim()),
    amount: (r[col.amount] ?? "").trim(),
    note: (r[col.note] ?? "").trim(),
    rawSplit: (r[col.split_between] ?? "").trim(),
  }));
  for (const e of parsed) {
    if (e.rawSplit.toLowerCase() !== "all") for (const part of e.rawSplit.split(";")) if (part.trim()) known(part.split(":")[0].trim());
  }
  const expenses = parsed.map(({ rawSplit, ...e }) => {
    let split;
    if (rawSplit.toLowerCase() === "all") split = Object.fromEntries(people.map((n) => [n, 1]));
    else
      split = Object.fromEntries(
        rawSplit
          .split(";")
          .filter((p) => p.trim())
          .map((p) => {
            const [n, w] = p.split(":");
            return [known(n.trim()), w === undefined ? 1 : parseFloat(w)];
          }),
      );
    return { id: crypto.randomUUID(), ...e, split };
  });
  return { people, expenses };
}

// ---------- share links ----------
// The whole trip goes into the URL fragment (after #), which browsers never
// send to a server. It is deflate-compressed when the browser supports it.

const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

export async function encodeTrip(s) {
  const slim = { n: s.name, c: s.currency, l: s.lakh ? 1 : 0, p: s.people, e: s.expenses.map((e) => [e.date, e.paidBy, e.amount, e.note, e.split]) };
  const bytes = new TextEncoder().encode(JSON.stringify(slim));
  if ("CompressionStream" in globalThis) return "z" + b64url(await pipe(bytes, new CompressionStream("deflate-raw")));
  return "j" + b64url(bytes);
}

export async function decodeTrip(code) {
  let bytes = unb64url(code.slice(1));
  if (code[0] === "z") bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
  const t = JSON.parse(new TextDecoder().decode(bytes));
  return {
    name: t.n ?? "",
    currency: t.c ?? "",
    lakh: !!t.l,
    people: t.p ?? [],
    expenses: (t.e ?? []).map(([date, paidBy, amount, note, split]) => ({ id: crypto.randomUUID(), date, paidBy, amount, note, split })),
  };
}

async function share() {
  if (!state.expenses.length) return toast("Add an expense first");
  const url = `${location.origin}${location.pathname}#t=${await encodeTrip(state)}`;
  const title = state.name || "Our expenses";
  if (navigator.share) {
    try {
      await navigator.share({ title, text: `${title}: who pays whom`, url });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  await navigator.clipboard.writeText(url);
  toast("Link copied. Anyone with it sees this trip.");
}

async function openSharedLink() {
  const m = location.hash.match(/^#t=([zj][A-Za-z0-9_-]+)$/);
  if (!m) return;
  try {
    const trip = await decodeTrip(m[1]);
    const replace = !state.expenses.length || confirm(`Open "${trip.name || "shared trip"}"? It replaces the trip on this device.`);
    if (replace) {
      state = trip;
      draftSplit = {};
      commit();
      toast("Shared trip opened");
    }
  } catch {
    toast("That share link is broken or incomplete");
  }
  history.replaceState(null, "", location.pathname);
}

function exportCSV() {
  if (!state.expenses.length) return toast("Nothing to export yet");
  const slug = (state.name || "settle").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "settle";
  const a = el("a", { href: URL.createObjectURL(new Blob([toCSV(state)], { type: "text/csv" })), download: `${slug}.csv` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importCSV(file) {
  try {
    const { people, expenses } = fromCSV(await file.text());
    if (state.expenses.length && !confirm(`Replace the current trip with ${expenses.length} expenses from ${file.name}?`)) return;
    state = { ...blank(), currency: state.currency, lakh: state.lakh, name: file.name.replace(/\.csv$/i, ""), people, expenses };
    draftSplit = {};
    commit();
    toast(`Imported ${expenses.length} expenses`);
  } catch (e) {
    toast(`Could not import: ${e.message}`);
  }
}

// ---------- rendering ----------

function render() {
  $("trip-name").value = state.name;
  $("currency").value = state.currency;
  $("lakh").checked = state.lakh;
  document.title = state.name ? `${state.name} · settle` : "settle — split bills, settle up in the fewest payments";

  const people = $("people");
  people.replaceChildren(
    ...state.people.map((name) => {
      const li = el("li", {}, name);
      const used = state.expenses.some((e) => e.paidBy === name || e.split[name] > 0);
      const x = el("button", { type: "button", "aria-label": `Remove ${name}`, title: used ? "Used in an expense" : "Remove" }, "×");
      x.disabled = used;
      x.onclick = () => {
        state.people = state.people.filter((p) => p !== name);
        delete draftSplit[name];
        commit();
      };
      li.append(x);
      return li;
    }),
  );

  const paidBy = $("paid-by");
  const current = paidBy.value;
  paidBy.replaceChildren(...state.people.map((n) => el("option", { value: n }, n)));
  if (state.people.includes(current)) paidBy.value = current;

  for (const n of state.people) if (!(n in draftSplit)) draftSplit[n] = 1;
  renderSplit();
  renderExpenses();
  renderResult();
}

function renderSplit() {
  $("split").replaceChildren(
    ...state.people.map((name) => {
      const w = draftSplit[name] ?? 0;
      const li = el("li", { class: w > 0 ? "" : "off" });
      const box = el("input", { type: "checkbox" });
      box.checked = w > 0;
      box.onchange = () => {
        draftSplit[name] = box.checked ? 1 : 0;
        renderSplit();
      };
      const label = el("label", {}, box, name);
      const minus = el("button", { type: "button", "aria-label": `Smaller share for ${name}` }, "−");
      const plus = el("button", { type: "button", "aria-label": `Bigger share for ${name}` }, "+");
      minus.onclick = () => {
        draftSplit[name] = Math.max(0.5, w - 0.5);
        renderSplit();
      };
      plus.onclick = () => {
        draftSplit[name] = Math.min(20, w + 0.5);
        renderSplit();
      };
      li.append(label, el("span", { class: "weight" }, minus, el("span", {}, `×${weightText(w || 1)}`), plus));
      return li;
    }),
  );
}

function renderExpenses() {
  $("count").textContent = state.expenses.length ? `(${state.expenses.length})` : "";
  const list = $("expenses");
  if (!state.expenses.length) {
    list.replaceChildren(el("li", { class: "muted" }, "No expenses yet."));
    return;
  }
  list.replaceChildren(
    ...[...state.expenses].reverse().map((e) => {
      const names = Object.entries(e.split)
        .filter(([, w]) => w > 0)
        .map(([n, w]) => (w === 1 ? n : `${n} ×${weightText(w)}`));
      const edit = el("button", { type: "button", "aria-label": "Edit" }, "✎");
      edit.onclick = () => startEdit(e.id);
      const del = el("button", { type: "button", "aria-label": "Delete" }, "🗑");
      del.onclick = () => {
        state.expenses = state.expenses.filter((x) => x.id !== e.id);
        if (editingId === e.id) stopEdit();
        commit();
        toast("Expense deleted");
      };
      return el(
        "li",
        {},
        el("div", { class: "what" }, e.note || "Expense", el("small", {}, `${e.paidBy} paid · ${names.join(", ")}`)),
        el("span", { class: "amt" }, fmt(Math.round(parseFloat(e.amount.replace(/,/g, "")) * 100))),
        edit,
        del,
      );
    }),
  );
}

function renderResult() {
  const summary = $("summary");
  const payments = $("payments");
  const balances = $("balances");
  if (!state.expenses.length) {
    summary.textContent = "Add people and an expense to see who pays whom.";
    payments.replaceChildren();
    balances.replaceChildren();
    $("details").hidden = true;
    return;
  }
  if (!engineReady) {
    summary.textContent = "Loading…";
    return;
  }
  const r = JSON.parse(globalThis.settleCompute(toCSV(state)));
  if (r.error) {
    summary.textContent = r.error;
    return;
  }
  const n = r.payments.length;
  summary.textContent = n
    ? `Total ${fmt(r.total)} · ${n} payment${n === 1 ? "" : "s"} settles everyone`
    : `Total ${fmt(r.total)} · everyone is settled up 🎉`;
  payments.replaceChildren(
    ...r.payments.map((p) =>
      el("li", {}, el("span", { class: "who" }, el("b", {}, p.from), el("span", { class: "arrow" }, " pays "), el("b", {}, p.to)), el("span", { class: "amt" }, fmt(p.amount))),
    ),
  );
  balances.replaceChildren(
    ...r.people.map((p) =>
      el(
        "tr",
        {},
        el("td", {}, p.name),
        el("td", {}, fmt(p.paid)),
        el("td", {}, fmt(p.share)),
        el("td", { class: p.balance > 0 ? "pos" : p.balance < 0 ? "neg" : "" }, (p.balance > 0 ? "+" : "") + fmt(p.balance)),
      ),
    ),
  );
  $("details").hidden = false;
}

// ---------- actions ----------

function commit() {
  save();
  render();
}

function addPerson(raw) {
  const name = raw.trim().replace(/[;:,"]/g, "");
  if (!name) return;
  if (state.people.some((p) => p.toLowerCase() === name.toLowerCase())) {
    toast(`${name} is already in the list`);
    return;
  }
  state.people.push(name);
  draftSplit[name] = 1;
  commit();
}

function startEdit(id) {
  const e = state.expenses.find((x) => x.id === id);
  if (!e) return;
  editingId = id;
  $("paid-by").value = e.paidBy;
  $("amount").value = e.amount;
  $("note").value = e.note ?? "";
  draftSplit = Object.fromEntries(state.people.map((n) => [n, e.split[n] ?? 0]));
  $("save-expense").textContent = "Save changes";
  $("cancel-edit").hidden = false;
  renderSplit();
  $("expense-h").scrollIntoView({ behavior: "smooth" });
}

function stopEdit() {
  editingId = null;
  $("expense-form").reset();
  draftSplit = Object.fromEntries(state.people.map((n) => [n, 1]));
  $("save-expense").textContent = "Add expense";
  $("cancel-edit").hidden = true;
  $("form-error").textContent = "";
  render();
}

function saveExpense(ev) {
  ev.preventDefault();
  const err = $("form-error");
  const amount = $("amount").value.trim();
  const value = parseFloat(amount.replace(/,/g, ""));
  if (!state.people.length) return (err.textContent = "Add at least one person first.");
  if (!/^[\d,]*\.?\d{0,2}$/.test(amount) || !(value > 0)) return (err.textContent = "Enter an amount like 1200 or 1200.50.");
  const split = Object.fromEntries(Object.entries(draftSplit).filter(([n, w]) => w > 0 && state.people.includes(n)));
  if (!Object.keys(split).length) return (err.textContent = "Pick at least one person to split with.");
  err.textContent = "";

  const expense = {
    id: editingId ?? crypto.randomUUID(),
    date: new Date().toISOString().slice(0, 10),
    paidBy: $("paid-by").value,
    amount,
    note: $("note").value.trim(),
    split,
  };
  if (editingId) {
    const i = state.expenses.findIndex((x) => x.id === editingId);
    expense.date = state.expenses[i].date;
    state.expenses[i] = expense;
    toast("Expense updated");
  } else {
    state.expenses.push(expense);
    toast("Expense added");
  }
  save();
  stopEdit();
}

// ---------- helpers ----------

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
}

let toastTimer;
export function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}

// ---------- wiring ----------

$("add-person").onsubmit = (ev) => {
  ev.preventDefault();
  addPerson($("person-name").value);
  $("person-name").value = "";
  $("person-name").focus();
};
$("expense-form").onsubmit = saveExpense;
$("cancel-edit").onclick = stopEdit;
$("toggle-all").onclick = () => {
  const anyOn = state.people.some((n) => draftSplit[n] > 0);
  for (const n of state.people) draftSplit[n] = anyOn ? 0 : 1;
  renderSplit();
};
$("trip-name").oninput = (ev) => {
  state.name = ev.target.value;
  save();
};
$("currency").oninput = (ev) => {
  state.currency = ev.target.value.trim();
  commit();
};
$("lakh").onchange = (ev) => {
  state.lakh = ev.target.checked;
  commit();
};
$("share").onclick = share;
$("export").onclick = exportCSV;
$("import").onchange = (ev) => {
  const f = ev.target.files[0];
  if (f) importCSV(f);
  ev.target.value = "";
};
addEventListener("hashchange", openSharedLink);
$("reset").onclick = () => {
  if (!confirm("Start a new trip? The current one will be cleared from this device.")) return;
  state = blank();
  draftSplit = {};
  commit();
};

// Start the Go engine.
const go = new Go();
addEventListener("settle-ready", () => {
  engineReady = true;
  renderResult();
});
openSharedLink();
WebAssembly.instantiateStreaming(fetch("settle.wasm"), go.importObject)
  .then(({ instance }) => go.run(instance))
  .catch((e) => {
    $("summary").textContent = "Could not load the settle engine: " + e.message;
  });

render();

export { state, render, commit };
