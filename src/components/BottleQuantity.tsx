"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { track } from "@/lib/shop-browser";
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
  const selector = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    // Browser history restoration can restore an old selection after hydration.
    const sync = () => { if (selector.current) selector.current.value = String(quantity); };
    sync();
    window.addEventListener("pageshow", sync);
    return () => window.removeEventListener("pageshow", sync);
  }, [quantity]);
  return (
    <label className="quantity-field">
      Quantity
      <select ref={selector} autoComplete="off" value={quantity} disabled={disabled} onChange={e => setQuantity(Number(e.target.value))}>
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
  const inline = useRef<HTMLAnchorElement>(null);
  const floating = useRef<HTMLAnchorElement>(null);
  const [dock, setDock] = useState(false);
  useEffect(() => {
    if (!inline.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.target === inline.current) setDock(e.intersectionRatio < 0.5);
        if (e.isIntersecting && e.intersectionRatio >= 0.5 && document.visibilityState === "visible") track("visible");
      }
    }, {threshold: [0, 0.5], rootMargin: "-72px 0px 0px"});
    observer.observe(inline.current);
    if (floating.current) observer.observe(floating.current);
    return () => observer.disconnect();
  }, []);
  const bundle = getArohiniPrice(arohiniBundle.quantity);
  return (
    <>
      <button type="button" className="arohini-bundle-note bundle-choice"
        aria-pressed={quantity === arohiniBundle.quantity}
        onClick={() => setQuantity(arohiniBundle.quantity)}>
        {quantity === arohiniBundle.quantity ? "Selected" : "Choose"} {arohiniBundle.quantity} bottles for ₹{bundle.total} · Save {arohiniBundle.discountPercent}%
      </button>
      <div className="bottle-order">
        <BottleSelector />
        <Link ref={inline} onClick={() => track("visible", "buy")} className="button primary product-buy" href="/checkout/arohini" prefetch={false}>
          Buy now · ₹{total}
        </Link>
      </div>
      <p className="purchase-info" aria-live="polite">
        {discount > 0 && <strong>You save ₹{discount}. </strong>}
        Pay online via PayU · No cash on delivery<br />
        <Link href="/shipping-returns">Shipping, returns &amp; refunds</Link>
      </p>
      <div className="buy-dock" hidden={!dock}>
        <div><strong>Arohini</strong><span>{quantity} {quantity === 1 ? "bottle" : "bottles"} · Free delivery</span></div>
        <Link ref={floating} href="/checkout/arohini" prefetch={false} className="button primary product-buy"
          onClick={() => track("visible", "buy", "sticky")}>
          Buy now · ₹{total}
        </Link>
      </div>
    </>
  );
}
