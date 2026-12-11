"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { localStorageChoice, preferenceKey, storefrontPages, updatePixel } from "@/lib/meta-pixel";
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
  const choice = useSyncExternalStore(subscribe, localStorageChoice, () => undefined);
  const [editing, setEditing] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const eligible = storefrontPages.has(path);

  useEffect(() => {
    const sync = () => updatePixel(localStorageChoice() === "allow");
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [path, choice]);

  function choose(value: "allow" | "decline") {
    try {
      localStorage.setItem(preferenceKey, value);
    } catch {
      // If the preference cannot be saved, don't activate the Pixel.
      updatePixel(false);
      setDismissed(true);
      setEditing(false);
      return;
    }
    if (value === "decline") {
      updatePixel(false);
      for (const name of ["_fbp", "_fbc"]) {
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
        Meta cookie settings
      </button>
      {(editing || (eligible && choice === null && !dismissed)) && (
        <aside className={styles.notice} aria-label="Meta advertising cookies">
          <p>
            May we use Meta cookies to see which visits come from Facebook and
            Instagram ads? Shopping works either way.{" "}
            <a href="/privacy#meta-cookies">Privacy details</a>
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
