import { pages } from "./report-pages";
let previousPage = "";
// A tab-local timestamp groups page changes without creating a visitor ID.
const inactivity = 30 * 60_000;
const key = "ellies.lastPage";
let last = 0;
let region: Promise<boolean> | undefined;

function source() {
  const query = new URLSearchParams(location.search);
  const tag = query.get("utm_source")?.toLowerCase();
  let host = "";
  try { host = new URL(document.referrer).hostname; } catch { /* direct visit */ }
  if (query.has("fbclid") || /^(fb|ig|facebook|instagram|meta)$/.test(tag || "") ||
      /(^|\.)(facebook|instagram)\.com$/.test(host)) return "meta";
  if (query.has("gclid") || query.has("wbraid") || query.has("gbraid") || tag === "google" || /(^|\.)google\.(com|co\.in)$/.test(host)) return "google";
  return "other";
}

export function visit() {
  if (!["elliesbotanics.com", "www.elliesbotanics.com"].includes(location.hostname)) {
    return Promise.resolve(false);
  }
  const now = Date.now();
  try { last = Number(sessionStorage.getItem(key)) || last; } catch { /* in-memory only */ }
  const start = (!last || now - last >= inactivity) && !/^\/(payment|preview)(\/|$)/.test(location.pathname);
  if (start || last) {
    last = now;
    try { sessionStorage.setItem(key, String(last)); } catch { /* in-memory only */ }
  }
  const page = pages.find(p => p.path === (location.pathname.replace(/\/+$/, "") || "/"))?.id || "";
  const view = page && (start || previousPage !== page);
  if (start || last) shoppingEntry(start);
  previousPage = page;
  if (start || !region || view) {
    region = fetch("/.netlify/functions/storefront", {
      method: "POST", credentials: "omit", referrerPolicy: "no-referrer",
      headers: { ...(start && { "X-Visit": source() }), ...(view && { "X-Page": page }) }, keepalive: true,
      signal: AbortSignal.timeout(6000),
    }).then(async response => response.ok && (await response.json()).india === true)
      .catch(() => false);
  }
  return region;
}

type Entry = Pick<import("./shopping").Basket, "channel" | "landing">;
let entry: Entry | undefined;
export function shoppingEntry(fresh = false): Entry {
  const path = location.pathname;
  const landing = path === "/" ? "home" : path === "/products/arohini" ? "product"
    : path === "/checkout/arohini" ? "checkout" : "other";
  const now = Date.now();
  try {
    const saved = JSON.parse(sessionStorage.getItem("ellies.entry") || "null");
    if (!fresh && saved && now - saved.at < inactivity) entry = saved.value;
    else entry = undefined;
  } catch { /* No session storage. */ }
  if (!entry || fresh) entry = {channel: source(), landing};
  try { sessionStorage.setItem("ellies.entry", JSON.stringify({value:entry, at:now})); } catch { /* Memory only. */ }
  return {channel:entry.channel, landing:entry.landing};
}
