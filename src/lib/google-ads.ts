import { canMeasure } from "./meta-pixel";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}
let loaded = false;
let enabled = false;

// Keep the existing Google Ads tag behind the same advertising choice.
export function updateGoogleAds(allowed: boolean) {
  const next = allowed && canMeasure(new URL(location.href), document.referrer);
  if (enabled === next) return;
  enabled = next;
  const state = next ? "granted" : "denied";
  const consent = {
    ad_storage: state, ad_user_data: state, ad_personalization: state,
    analytics_storage: "denied",
  };
  if (loaded) {
    window.gtag?.("consent", "update", consent);
    return;
  }
  loaded = true;
  const queue = window.dataLayer ??= [];
  window.gtag = function () {
    // Google tag expects an Arguments object, not a list of strings.
    // eslint-disable-next-line prefer-rest-params
    queue.push(arguments);
  };
  window.gtag("consent", "default", consent);
  window.gtag("js", new Date());
  const script = document.createElement("script");
  script.async = true;
  script.referrerPolicy = "no-referrer";
  script.src = "https://www.googletagmanager.com/gtm.js?id=AW-18534973763";
  document.head.appendChild(script);
}
