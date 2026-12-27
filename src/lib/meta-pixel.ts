import { arohini, getArohiniPrice } from "@/lib/products";

// This is a public browser Pixel ID, never a Conversions API credential.
const pixelId = "1115870508169248";
const storefronts = new Set(["elliesbotanics.com", "www.elliesbotanics.com"]);
export const storefrontPages = new Set(["/", "/about", "/products/arohini"]);

export function canMeasure(url: URL, referrer: string) {
  // Meta reads the URL and referrer automatically. Exclude private routes,
  // anchors (including consultation links), receipt tokens and free-form tags.
  if (url.protocol !== "https:" || !storefronts.has(url.host) ||
      !storefrontPages.has(url.pathname) || url.hash ||
      (url.search && !/^\?fbclid=[A-Za-z0-9_-]{1,500}$/.test(url.search))) return false;
  if (!referrer) return true;
  try {
    const from = new URL(referrer);
    return !from.search && !from.hash &&
      (from.pathname === "/" || (storefronts.has(from.host) && storefrontPages.has(from.pathname)));
  } catch {
    return false;
  }
}

type Pixel = {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  loaded: boolean;
  version: string;
  push?: Pixel;
  disablePushState: boolean;
};

declare global {
  interface Window { fbq?: Pixel; _fbq?: Pixel }
}

let installed: Pixel | undefined;
let lastPage = "";
let permitted = false;

function install() {
  if (window.fbq) return;
  const pixel: Pixel = Object.assign(function (...args: unknown[]) {
    if (pixel.callMethod) pixel.callMethod(...args);
    else pixel.queue.push(args);
  }, {
    loaded: true, version: "2.0", queue: [] as unknown[][],
    disablePushState: true,
  });
  pixel.push = pixel;
  window.fbq = window._fbq = installed = pixel;
  pixel("set", "autoConfig", false, pixelId);
  pixel("init", pixelId);
  const script = document.createElement("script");
  script.async = true;
  script.referrerPolicy = "no-referrer";
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  script.onload = () => updatePixel(permitted);
  document.head.appendChild(script);
}

export const preferenceKey = "ellies.ads.v1";
export function allowAdvertising(choice: string | null | undefined, india: boolean, now = Date.now()) {
  if (choice === "allow") return true;
  return choice === null && india && now < Date.parse("2027-05-13T00:00:00+05:30");
}

export function localStorageChoice() {
  try {
    const value = localStorage.getItem(preferenceKey);
    if (value === "allow" || value === "decline") return value;
    return localStorage.getItem("ellies.meta.v1") === "decline" ? "decline" : null;
  } catch {
    return "decline";
  }
}

export function updatePixel(allowed: boolean) {
  permitted = allowed;
  const url = new URL(location.href);
  if (!allowed || !canMeasure(url, document.referrer)) {
    lastPage = "";
    installed?.("consent", "revoke");
    return;
  }
  if (!installed) install();
  // Don't queue a page view while the script loads. By then the customer
  // may have navigated into checkout or withdrawn permission.
  if (!installed?.callMethod || lastPage === url.pathname) return;
  installed("consent", "grant");
  installed("trackSingle", pixelId, "PageView");
  lastPage = url.pathname;
}

// Reuse the existing image transport for commerce. Never let the SDK read a
// private receipt URL or the contents of a checkout form.
const eventPaths = {
  ViewContent: arohini.path,
  InitiateCheckout: "/checkout/arohini",
  Purchase: "/payment/success",
};
type CommerceEvent = keyof typeof eventPaths;
type EventData = { value: number; quantity: number; productId: string; eventId: string };
const validId = /^EB[a-f0-9]{18}$/;

export function commercePixelUrl(origin: string, event: CommerceEvent, data: EventData, cookies: string) {
  const { value, quantity, productId, eventId } = data;
  if (!["https://elliesbotanics.com", "https://www.elliesbotanics.com"].includes(origin) ||
      !Number.isFinite(value) || value <= 0 || !Number.isInteger(quantity) || quantity < 1 ||
      quantity > 6 || productId !== arohini.id || !validId.test(eventId)) return null;
  const url = new URL("https://www.facebook.com/tr/");
  const params = url.searchParams;
  params.set("id", pixelId);
  params.set("ev", event);
  params.set("eid", eventId);
  params.set("dl", origin + eventPaths[event]);
  params.set("cd[value]", value.toFixed(2));
  params.set("cd[currency]", "INR");
  params.set("cd[content_type]", "product");
  params.set("cd[content_ids]", JSON.stringify([productId]));
  params.set("cd[contents]", JSON.stringify([{ id: productId, quantity }]));
  params.set("cd[num_items]", String(quantity));
  params.set("noscript", "1");
  for (const name of ["fbp", "fbc"]) {
    const identifier = cookies.split(/;\s*/).find(item => item.startsWith("_" + name + "="))?.slice(5);
    if (identifier && /^fb\.\d+\.\d+\.[A-Za-z0-9_-]{1,500}$/.test(identifier))
      params.set(name, identifier);
  }
  return url.toString();
}

export function sendCommerceEvent(event: CommerceEvent, data: EventData) {
  if (location.pathname !== eventPaths[event] || localStorageChoice() === "decline" ||
      (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return false;
  const url = commercePixelUrl(location.origin, event, data, document.cookie);
  if (!url) return false;
  // Prefer the loaded SDK on a public, untagged product page. The image
  // fallback strips arbitrary campaign parameters and private referrers.
  if (event === "ViewContent" && installed?.callMethod && permitted &&
      lastPage === arohini.path && canMeasure(new URL(location.href), document.referrer)) {
    installed("trackSingle", pixelId, event, {
      currency: "INR", value: data.value, content_type: "product",
      content_ids: [data.productId], contents: [{ id: data.productId, quantity: data.quantity }],
      num_items: data.quantity,
    }, { eventID: data.eventId });
    return true;
  }
  const pixel = new Image(1, 1);
  pixel.referrerPolicy = "no-referrer";
  pixel.src = url;
  return true;
}

type Reference = { txnid: string; proof: string; expires: number };
type Draft = Reference & { ViewContent?: boolean; InitiateCheckout?: boolean };
const draftKey = "ellies.arohini.draft";
let draft: Draft | null = null;
let pending: Promise<Draft | null> | undefined;

function validReference(ref: Draft | null): ref is Draft {
  return !!ref && validId.test(ref.txnid) && /^[a-f0-9]{64}$/.test(ref.proof) &&
    Number.isSafeInteger(ref.expires) && ref.expires > Date.now();
}

function currentDraft() {
  if (validReference(draft)) return draft;
  try {
    const saved = JSON.parse(sessionStorage.getItem(draftKey) || "null");
    if (validReference(saved)) return draft = saved;
  } catch { /* In-memory tracking only when session storage is unavailable. */ }
  return null;
}

export function clearOrderReference() {
  draft = null;
  pending = undefined;
  try { sessionStorage.removeItem(draftKey); } catch { /* No session storage. */ }
}

// Checkout never waits for analytics. The server issues a new transaction ID
// if measurement is declined, unavailable or the draft has expired.
export function checkoutReference(): Reference | undefined {
  const ref = currentDraft();
  if (ref) return { txnid: ref.txnid, expires: ref.expires, proof: ref.proof };
}

async function getDraft() {
  const existing = currentDraft();
  if (existing) return existing;
  const request = pending ??= fetch("/api/measurement/reference", {
    method: "POST", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(5000),
  }).then(response => response.ok ? response.json() : null).catch(() => null);
  const result = await request;
  if (pending !== request) return draft;
  pending = undefined;
  if (!validReference(result)) return null;
  draft = result;
  return draft;
}

export async function measureShopping(allowed: boolean, quantity: number) {
  if (!allowed || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) {
    clearOrderReference();
    return;
  }
  const event = location.pathname === eventPaths.ViewContent ? "ViewContent"
    : location.pathname === eventPaths.InitiateCheckout ? "InitiateCheckout" : null;
  if (!event || !storefronts.has(location.host) || location.protocol !== "https:" || location.hash) return;
  // A tagged ad landing page may not load the SDK. Retain only a valid
  // click ID, so the checkout and receipt can still be attributed.
  const click = new URL(location.href).searchParams.get("fbclid");
  if (click && /^[A-Za-z0-9_-]{1,500}$/.test(click) && localStorageChoice() !== "decline") {
    const current = document.cookie.split(/;\s*/).find(c => c.startsWith("_fbc="));
    if (!current?.endsWith("." + click)) {
      document.cookie = `_fbc=fb.1.${Date.now()}.${click}; Path=/; Domain=elliesbotanics.com; Secure; SameSite=Lax`;
    }
  }
  const ref = await getDraft();
  if (!ref || ref !== draft || ref[event]) return;
  if (sendCommerceEvent(event, {
    value: getArohiniPrice(quantity).total, quantity, productId: arohini.id, eventId: ref.txnid,
  })) {
    ref[event] = true;
    try { sessionStorage.setItem(draftKey, JSON.stringify(ref)); } catch { /* In memory only. */ }
  }
}
