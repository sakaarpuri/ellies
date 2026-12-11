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
