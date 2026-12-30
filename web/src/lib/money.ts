export interface Currency {
  code: string;
  symbol: string;
  /** Group digits as 1,00,000 (Nepal, India) instead of 100,000. */
  lakh: boolean;
}

export const CURRENCIES: Currency[] = [
  { code: "NPR", symbol: "Rs", lakh: true },
  { code: "INR", symbol: "₹", lakh: true },
  { code: "USD", symbol: "$", lakh: false },
  { code: "EUR", symbol: "€", lakh: false },
  { code: "GBP", symbol: "£", lakh: false },
  { code: "AUD", symbol: "A$", lakh: false },
  { code: "CAD", symbol: "C$", lakh: false },
  { code: "AED", symbol: "AED", lakh: false },
  { code: "JPY", symbol: "¥", lakh: false },
  { code: "BDT", symbol: "৳", lakh: true },
  { code: "PKR", symbol: "Rs", lakh: true },
  { code: "LKR", symbol: "Rs", lakh: false },
];

const REGION_CURRENCY: Record<string, string> = {
  NP: "NPR", IN: "INR", US: "USD", GB: "GBP", AU: "AUD", CA: "CAD", AE: "AED", JP: "JPY", BD: "BDT", PK: "PKR", LK: "LKR",
  DE: "EUR", FR: "EUR", ES: "EUR", IT: "EUR", NL: "EUR", IE: "EUR", PT: "EUR", FI: "EUR", AT: "EUR", BE: "EUR",
};

export function currencyByCode(code: string): Currency {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[2];
}

/** Best guess for this device: time zone first (works even with an English UI), then locale. */
export function defaultCurrency(): Currency {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz === "Asia/Kathmandu" || tz === "Asia/Katmandu") return currencyByCode("NPR");
    if (tz === "Asia/Kolkata" || tz === "Asia/Calcutta") return currencyByCode("INR");
    if (tz === "Asia/Dhaka") return currencyByCode("BDT");
    if (tz === "Asia/Karachi") return currencyByCode("PKR");
    for (const lang of navigator.languages ?? [navigator.language]) {
      const region = new Intl.Locale(lang).maximize().region;
      if (region && REGION_CURRENCY[region]) return currencyByCode(REGION_CURRENCY[region]);
    }
  } catch {
    // fall through
  }
  return currencyByCode("USD");
}

function group(whole: string, lakh: boolean): string {
  if (!lakh || whole.length <= 3) return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + whole.slice(-3);
}

/** Format cents: "Rs 1,00,000", "$1,200.50". Whole amounts drop ".00" when `compact`. */
export function formatMoney(cents: number, cur: Currency, opts: { compact?: boolean; sign?: boolean } = {}): string {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const whole = group(String(Math.floor(abs / 100)), cur.lakh);
  const frac = abs % 100;
  const num = opts.compact && frac === 0 ? whole : `${whole}.${String(frac).padStart(2, "0")}`;
  const sym = cur.symbol.length > 1 && /[A-Za-z]$/.test(cur.symbol) ? `${cur.symbol} ` : cur.symbol;
  const sign = neg ? "−" : opts.sign && cents > 0 ? "+" : "";
  return `${sign}${sym}${num}`;
}

const names = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "currency" }) : null;

/** "Rs · Nepalese Rupee (NPR)" for pickers. */
export function currencyLabel(c: Currency): string {
  const name = names?.of(c.code);
  return name && name !== c.code ? `${c.symbol} · ${name} (${c.code})` : `${c.symbol} · ${c.code}`;
}
