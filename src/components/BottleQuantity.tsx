"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import Link from "next/link";
import { arohiniBundle, getArohiniPrice } from "@/lib/products";

// Keep the selection for this visit without adding it to ad URLs or cookies.
const Bottles = createContext<{ quantity: number; setQuantity: (n: number) => void } | null>(null);

export function BottleProvider({ children }: { children: ReactNode }) {
  const [quantity, setQuantity] = useState(1);
  return <Bottles.Provider value={{ quantity, setQuantity }}>{children}</Bottles.Provider>;
}

export function useBottles() {
  const selection = useContext(Bottles);
  if (!selection) throw new Error("Missing bottle selection");
  return selection;
}

export function BottleSelector({ disabled = false }: { disabled?: boolean }) {
  const { quantity, setQuantity } = useBottles();
  return (
    <label className="quantity-field">
      Quantity
      <select value={quantity} disabled={disabled} onChange={e => setQuantity(Number(e.target.value))}>
        {[1, 2, 3, 4, 5, 6].map(n => (
          <option key={n} value={n}>{n} {n === 1 ? "bottle" : "bottles"}</option>
        ))}
      </select>
    </label>
  );
}

export function ProductOrder() {
  const { quantity, setQuantity } = useBottles();
  const { total, discount } = getArohiniPrice(quantity);
  const bundle = getArohiniPrice(arohiniBundle.quantity);
  return (
    <>
      <button type="button" className="arohini-bundle-note bundle-choice"
        onClick={() => setQuantity(arohiniBundle.quantity)}>
        Choose {arohiniBundle.quantity} bottles for ₹{bundle.total} · Save {arohiniBundle.discountPercent}%
      </button>
      <div className="bottle-order">
        <BottleSelector />
        <Link className="button primary product-buy" href="/checkout/arohini" prefetch={false}>
          Buy Arohini · ₹{total}
        </Link>
      </div>
      <p className="purchase-info" aria-live="polite">
        {discount > 0 && <strong>You save ₹{discount}. </strong>}
        Online payment via PayU.{" "}
        <Link href="/shipping-returns">Shipping, returns &amp; refunds</Link>
      </p>
    </>
  );
}
