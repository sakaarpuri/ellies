"use client";

import { useEffect } from "react";
import { localStorageChoice, sendCommerceEvent } from "@/lib/meta-pixel";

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
      const purchase = await response.json();
      if (purchase.eventId === txnid && permitted()) sendCommerceEvent("Purchase", purchase);
    }
    void report().catch(() => { /* Measurement is independent of order fulfilment. */ });
  }, [txnid, token]);
  return null;
}
