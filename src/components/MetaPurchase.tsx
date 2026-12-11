"use client";

import { useEffect } from "react";
import { localStorageChoice, purchasePixelUrl } from "@/lib/meta-pixel";

function permitted() {
  return localStorageChoice() !== "decline" &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
}

export function MetaPurchase({ txnid, token }: { txnid: string; token: string }) {
  useEffect(() => {
    if (!permitted() || !["https://elliesbotanics.com", "https://www.elliesbotanics.com"].includes(location.origin)) return;
    async function report() {
      const response = await fetch("/api/measurement/purchase", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txnid, token }), referrerPolicy: "no-referrer",
      });
      if (response.status !== 200 || !permitted()) return;
      const { value } = await response.json();
      const url = purchasePixelUrl(location.origin, value, document.cookie);
      if (!url || !permitted()) return;
      const pixel = new Image(1, 1);
      pixel.referrerPolicy = "no-referrer";
      pixel.src = url;
    }
    void report().catch(() => { /* Measurement is independent of order fulfilment. */ });
  }, [txnid, token]);
  return null;
}
