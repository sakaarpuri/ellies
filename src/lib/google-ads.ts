const tagId = "AW-18534973763";
const checkoutGoal = "AW-18534973763/m9B2CL2auMsdEMOClYZF";
export const checkoutPath = "/checkout/arohini";
const pages = new Set(["/", "/about", "/products/arohini", checkoutPath]);
const origins = new Set(["https://elliesbotanics.com", "https://www.elliesbotanics.com"]);

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function eligible(url: URL, referrer: string) {
  if (!origins.has(url.origin) || !pages.has(url.pathname) || url.hash) return false;
  // Allow ad landing links, never arbitrary query strings or signed receipts.
  for (const [key, value] of url.searchParams) {
    if (!/^(gclid|gbraid|wbraid|gad_source|gad_campaignid|gclsrc|fbclid|utm_(source|medium|campaign|id|content|term))$/.test(key)
        || !/^[a-zA-Z0-9_. +~-]{1,500}$/.test(value)) return false;
  }
  if (!referrer) return true;
  try {
    const from = new URL(referrer);
    return !from.hash && !from.search &&
      (from.pathname === "/" || (origins.has(from.origin) && pages.has(from.pathname)));
  } catch { return false; }
}

let loaded = false;
let enabled = false;
let sent = false;
const marker = "ellies.checkoutStarted";

function checkoutOnce() {
  if (sent) return;
  // A refresh or a restored tab is still the same checkout.
  try {
    const last = Number(sessionStorage.getItem(marker));
    if (last && Date.now() - last < 30 * 60_000) return;
    sessionStorage.setItem(marker, String(Date.now()));
  } catch { /* In-memory guard still works when storage is unavailable. */ }
  sent = true;
  window.gtag?.("event", "conversion", { send_to: checkoutGoal });
}

export function updateGoogleAds(allowed: boolean) {
  const url = new URL(location.href);
  const next = allowed && eligible(url, document.referrer);
  if (next && url.pathname !== checkoutPath) {
    sent = false;
    try { sessionStorage.removeItem(marker); } catch { /* Storage unavailable. */ }
  }
  if (enabled !== next) {
    enabled = next;
    const state = next ? "granted" : "denied";
    const consent = {
      ad_storage: state, ad_user_data: state, ad_personalization: state,
      analytics_storage: "denied",
    };
    if (loaded) {
      window.gtag?.("consent", "update", consent);
    } else {
      loaded = true;
      const queue = window.dataLayer ??= [];
      window.gtag = function () {
        // Google tag expects an Arguments object.
        // eslint-disable-next-line prefer-rest-params
        queue.push(arguments);
      };
      window.gtag("consent", "default", consent);
      window.gtag("js", new Date());
      window.gtag("config", tagId, { allow_enhanced_conversions: false });
      const script = document.createElement("script");
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.src = "https://www.googletagmanager.com/gtag/js?id=" + tagId;
      document.head.appendChild(script);
    }
  }
  if (next && url.pathname === checkoutPath) checkoutOnce();
}
