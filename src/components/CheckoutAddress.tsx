"use client";

import { track } from "@/lib/shop-browser";
import { useEffect, useRef, useState } from "react";

type Area = { locality: string; city: string; state: string };
type Lookup = { areas: Area[] };

export function CheckoutAddress({ onLookup }: { onLookup: (form: HTMLFormElement) => void }) {
  const [pin, setPin] = useState("");
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const cityInput = useRef<HTMLInputElement>(null);
  const stateInput = useRef<HTMLInputElement>(null);
  const suggested = useRef<Partial<Area>>({});
  const validPin = /^[1-9][0-9]{5}$/.test(pin);

  useEffect(() => {
    if (!validPin) return;
    const controller = new AbortController();

    async function findAreas() {
      try {
        const response = await fetch(`/api/postal-localities?pin=${pin}`, {
          signal: typeof AbortSignal.any === "function"
            ? AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]) : controller.signal,
        });
        if (!response.ok) throw new Error("Could not look up PIN code");
        const areas: Area[] = await response.json();
        if (controller.signal.aborted) return;
        setLookup({ areas });

        const first = areas[0];
        if (!first) return;
        if (cityInput.current && !cityInput.current.value && areas.every((area) => area.city === first.city)) {
          cityInput.current.value = suggested.current.city = first.city;
        }
        if (stateInput.current && !stateInput.current.value && areas.every((area) => area.state === first.state)) {
          stateInput.current.value = suggested.current.state = first.state;
        }
        const form = cityInput.current?.form;
        if (form) onLookup(form);
      } catch {
        if (!controller.signal.aborted) {
          setLookup({ areas: [] });
          track("pinLookup");
        }
      }
    }

    void findAreas();
    return () => controller.abort();
  }, [pin, validPin, onLookup]);

  function changePin(value: string) {
    const nextPin = value.replace(/\D/g, "").slice(0, 6);
    if (nextPin === pin) return;
    for (const [key, input] of [
      ["city", cityInput.current],
      ["state", stateInput.current],
    ] as const) {
      if (input && input.value === suggested.current[key]) input.value = "";
    }
    suggested.current = {};
    setLookup(null);
    setPin(nextPin);
  }

  return (
    <div className="checkout-fields">
      <div className="checkout-pin full">
        <label>
          PIN code
          <input
            name="pincode"
            autoComplete="shipping postal-code"
            inputMode="numeric"
            pattern="[1-9][0-9]{5}"
            maxLength={6}
            required
            value={pin}
            onChange={(event) => changePin(event.target.value)}
            aria-describedby="checkout-pin-help"
          />
        </label>
        <p id="checkout-pin-help" className="checkout-hint checkout-pin-status" role="status">
          {!validPin ? "Enter your PIN to fill city and state." : !lookup ? "Checking PIN code…"
            : lookup.areas.length ? "Check your city and state below. Both can be edited."
            : "Enter your city and state below."}
        </p>
      </div>
      <label className="checkout-street">
        House or flat number, building and street
        <input name="address" autoComplete="shipping address-line1" required minLength={3} maxLength={250} />
      </label>
      <label className="checkout-street">
        Area or locality (optional)
        <input name="addressLine2" autoComplete="shipping address-line2" maxLength={120} />
      </label>
      <label>
        City / town
        <input ref={cityInput} name="city" autoComplete="shipping address-level2" required minLength={2} maxLength={80} />
      </label>
      <label>
        State / Union territory
        <input ref={stateInput} name="state" autoComplete="shipping address-level1" required minLength={2} maxLength={80} />
      </label>
      <details className="checkout-landmark full">
        <summary>Add landmark</summary>
        <label>
          Nearby landmark (optional)
          <input name="landmark" maxLength={100} />
        </label>
      </details>
    </div>
  );
}
