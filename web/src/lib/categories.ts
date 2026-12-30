import {
  BedDouble,
  Bus,
  Car,
  Coffee,
  Film,
  Fuel,
  Gift,
  Home,
  Plane,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Ticket,
  Utensils,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";

export interface Category {
  id: string;
  label: string;
  icon: LucideIcon;
  words: string[];
}

export const CATEGORIES: Category[] = [
  { id: "food", label: "Food", icon: Utensils, words: ["dinner", "lunch", "breakfast", "food", "restaurant", "momo", "pizza", "dal bhat", "khana", "meal", "snacks"] },
  { id: "drinks", label: "Coffee & drinks", icon: Coffee, words: ["coffee", "tea", "chiya", "drinks", "beer", "bar", "juice"] },
  { id: "groceries", label: "Groceries", icon: ShoppingCart, words: ["grocery", "groceries", "vegetables", "tarkari", "market", "supermarket", "bhatbhateni"] },
  { id: "stay", label: "Stay", icon: BedDouble, words: ["hotel", "hostel", "room", "airbnb", "stay", "homestay", "lodge", "resort"] },
  { id: "rent", label: "Rent", icon: Home, words: ["rent", "deposit", "flat", "apartment"] },
  { id: "transport", label: "Transport", icon: Bus, words: ["bus", "taxi", "uber", "pathao", "indrive", "metro", "train", "ticket", "jeep", "boat"] },
  { id: "car", label: "Car", icon: Car, words: ["car", "parking", "toll", "rental"] },
  { id: "fuel", label: "Fuel", icon: Fuel, words: ["fuel", "petrol", "diesel", "gas"] },
  { id: "flights", label: "Flights", icon: Plane, words: ["flight", "plane", "airport", "airline"] },
  { id: "utilities", label: "Electricity", icon: Zap, words: ["electricity", "bill", "nea", "water", "utility"] },
  { id: "internet", label: "Internet", icon: Wifi, words: ["internet", "wifi", "data", "recharge", "worldlink", "ntc", "ncell"] },
  { id: "shopping", label: "Shopping", icon: ShoppingBag, words: ["shopping", "clothes", "shoes", "daraz", "amazon"] },
  { id: "fun", label: "Fun", icon: Film, words: ["movie", "cinema", "game", "concert", "party", "paragliding", "rafting"] },
  { id: "tickets", label: "Tickets", icon: Ticket, words: ["entry", "museum", "park", "permit"] },
  { id: "gifts", label: "Gifts", icon: Gift, words: ["gift", "birthday", "present"] },
  { id: "other", label: "Other", icon: Receipt, words: [] },
];

const byId = new Map(CATEGORIES.map((c) => [c.id, c]));

export function category(id: string): Category {
  return byId.get(id) ?? byId.get("other")!;
}

/** Pick a category from words in the description ("Momo at Thamel" → food). */
export function guessCategory(text: string): string {
  const t = ` ${text.toLowerCase()} `;
  for (const c of CATEGORIES) {
    if (c.words.some((w) => t.includes(w))) return c.id;
  }
  return "other";
}
