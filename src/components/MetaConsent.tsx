"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { checkoutPath, updateGoogleAds } from "@/lib/google-ads";
import { useBottles } from "./BottleQuantity";
import { visit } from "@/lib/visits";
import { resetBasket, track } from "@/lib/shop-browser";
import { clearOrderReference, measureShopping, allowAdvertising, localStorageChoice, preferenceKey, storefrontPages, updatePixel } from "@/lib/meta-pixel";
import styles from "./MetaConsent.module.css";

function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener("ellies-meta-change", refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener("ellies-meta-change", refresh);
  };
}

export function MetaConsent() {
  const path = usePathname();
  const { quantity } = useBottles();
  const choice = useSyncExternalStore(subscribe, localStorageChoice, () => undefined);
  const [editing, setEditing] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [india, setIndia] = useState<boolean | null>(null);
  const eligible = storefrontPages.has(path) || path === checkoutPath;

  useEffect(() => {
    let active = true;
    const sync = () => {
      if (document.visibilityState !== "visible") return;
      if (path === "/products/arohini" || path === checkoutPath) track();
      if (path === "/payment/success") resetBasket();
      void visit().then(value => {
        if (!active) return;
        setIndia(value);
        const privacySignal = (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
        const saved = localStorageChoice();
        const allowed = allowAdvertising(saved, value && !privacySignal);
        updatePixel(allowed);
        updateGoogleAds(allowed);
        void measureShopping(allowed, quantity).catch(() => { /* Optional measurement. */ });
      });
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("hashchange", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [path, choice, quantity]);

  function choose(value: "allow" | "decline") {
    try {
      localStorage.setItem(preferenceKey, value);
    } catch {
      // If the preference cannot be saved, don't activate the Pixel.
      clearOrderReference();
      updatePixel(false);
      updateGoogleAds(false);
      setDismissed(true);
      setEditing(false);
      return;
    }
    if (value === "decline") {
      resetBasket();
      clearOrderReference();
      updatePixel(false);
      updateGoogleAds(false);
      for (const name of ["_fbp", "_fbc", "_gcl_au", "_gcl_aw", "_gcl_dc"]) {
        for (const scope of ["", "; Domain=elliesbotanics.com"]) {
          document.cookie = name + "=; Max-Age=0; Path=/" + scope;
        }
      }
    }
    window.dispatchEvent(new Event("ellies-meta-change"));
    setEditing(false);
  }

  return (
    <>
      <button className={styles.settings} type="button" onClick={() => setEditing(true)}>
        Advertising cookie settings
      </button>
      {india && eligible && choice === null && !editing && (
        <span className={styles.info}>
          We use advertising cookies. <button className={styles.settings} type="button" onClick={() => choose("decline")}>Decline</button>{" · "}<a href="/privacy#meta-cookies">Learn more</a>
        </span>
      )}
      {(editing || (eligible && india === false && choice === null && !dismissed)) && (
        <aside className={styles.notice} aria-label="Advertising cookies">
          <p>
            Allow cookies to measure and personalise ads?{" "}
            <a href="/privacy#meta-cookies">Privacy policy</a>
          </p>
          <div>
            <button type="button" onClick={() => choose("decline")}>Decline</button>
            <button type="button" onClick={() => choose("allow")}>Allow</button>
          </div>
        </aside>
      )}
    </>
  );
}
