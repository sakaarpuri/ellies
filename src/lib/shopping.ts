// Only these flags may come from a browser. Payment outcomes come from the store.
export const steps = [
  "fromBuy", "product", "visible", "buy", "sticky", "checkout", "started", "contact", "address",
  "details", "pay", "submitted", "redirect", "invalidName", "invalidPhone", "invalidEmail",
  "invalidPin", "invalidAddress", "invalidConsent", "rejected", "service", "network", "pinLookup",
] as const;
export type Step = typeof steps[number];
export type Basket = {
  code: string;
  day: string;
  channel: "google" | "meta" | "other";
  landing: "home" | "product" | "checkout" | "other";
  flags: Step[];
};
export const indiaDay = (ms: number) => new Date(ms + 19800000).toISOString().slice(0, 10);

export function cleanBasket(raw: unknown, now: number): Basket | null {
  if (!raw || typeof raw !== "object") return null;
  const {code, day, channel, landing, flags} = raw as Basket;
  if (typeof code !== "string" || !/^[a-f0-9]{32}$/.test(code) ||
      (day !== indiaDay(now) && day !== indiaDay(now - 86400000)) ||
      !["google","meta","other"].includes(channel) ||
      !["home","product","checkout","other"].includes(landing) ||
      !Array.isArray(flags) || flags.length > steps.length ||
      !flags.every(f => steps.includes(f)) ||
      !(flags.includes("product") || flags.includes("checkout"))) return null;
  if (flags.includes("submitted") &&
      !(["started","contact","address","details","checkout","pay"] as Step[]).every(f=>flags.includes(f))) return null;
  return {code, day, channel, landing, flags: [...new Set(flags)]};
}
