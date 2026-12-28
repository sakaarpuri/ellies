import { cleanBasket, indiaDay, type Basket, type Step } from "./shopping";
import { localStorageChoice } from "./meta-pixel";
import { shoppingEntry } from "./visits";

const key = "ellies.shop.v1";
let basket: Basket | null = null;
let active = 0;
let retry = false;
function allowed() {
  return ["elliesbotanics.com","www.elliesbotanics.com"].includes(location.hostname) &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl &&
    localStorageChoice() !== "decline";
}

export function resetBasket() {
  basket = null;
  active = 0;
  try { sessionStorage.removeItem(key); } catch { /* Optional storage. */ }
}

// Send the full set each time. A lost beacon can be repaired by the next step.
// No values from the form, ad IDs, URLs or order references enter this payload.
export function track(...events: Step[]): Basket | undefined {
  try {
    if (!allowed()) { resetBasket(); return; }
    const onProduct = location.pathname === "/products/arohini";
    // Both failed and successful PayU returns can land on /payment/success.
    // Keep the tab's shopping visit intact for retries. Never read receipt data.
    if (!onProduct && location.pathname !== "/checkout/arohini") return;
    const now = Date.now();
    if (!basket) {
      try {
        const cached = JSON.parse(sessionStorage.getItem(key) || "null");
        basket = cleanBasket(cached, now);
        active = Number(cached?.active) || 0;
      } catch { /* Use memory only. */ }
    }
    if (!basket || now - active >= 1800000 || !cleanBasket(basket, now)) {
      basket = {
        ...shoppingEntry(), code: crypto.randomUUID().replaceAll("-", ""),
        day: indiaDay(now), flags: [],
      };
    }
    active = now;
    const before = basket.flags.length;
    const page: Step = onProduct ? "product" : "checkout";
    if (!onProduct && basket.flags.includes("buy") && !basket.flags.includes("fromBuy")) basket.flags.push("fromBuy");
    for (const flag of [page, ...events]) if (!basket.flags.includes(flag)) basket.flags.push(flag);
    try { sessionStorage.setItem(key, JSON.stringify({...basket, active})); } catch { /* Memory only. */ }
    if (retry || basket.flags.length > before) {
      retry = false;
      void fetch("/.netlify/functions/storefront", {
        method: "POST", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true,
        headers: { "X-Shopping": JSON.stringify(basket) }, signal: AbortSignal.timeout(8000),
      }).then(response => { if (!response.ok) retry = true; }).catch(() => { retry = true; });
    }
    return basket;
  } catch { return; } // Analytics must never prevent shopping.
}
