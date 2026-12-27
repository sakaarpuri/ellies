"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { BottleSelector, useBottles } from "./BottleQuantity";
import { CheckoutAddress } from "@/components/CheckoutAddress";
import { arohini, arohiniBundle, arohiniBundleMessage, getArohiniPrice } from "@/lib/products";
import { checkoutReference, clearOrderReference } from "@/lib/meta-pixel";
import { site } from "@/lib/site";

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function ProductCheckout() {
  const { quantity } = useBottles();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { subtotal, discount, total } = getArohiniPrice(quantity);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/payu/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(data.entries()),
          productId: arohini.id,
          reference: checkoutReference(),
          metaConsentVersion: 2,
          quantity,
          consent: data.get("consent") === "on",
          metaPurchaseOptIn: data.get("metaPurchaseOptIn") === "on",
          newsletterOptIn: data.get("newsletterOptIn") === "on",
        }),
      });
      const result = await response.json();
      if (response.status === 409) clearOrderReference();
      if (!response.ok)
        throw new Error(
          result.error ||
            "Checkout is temporarily unavailable. Please try again.",
        );
      if (!/^https:\/\/(secure|test)\.payu\.in\/_payment$/.test(result.action))
        throw new Error("Checkout is unavailable. Please contact us.");
      const form = document.createElement("form");
      form.method = "POST";
      form.action = result.action;
      form.hidden = true;
      for (const [name, value] of Object.entries(result.fields)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = String(value);
        form.appendChild(input);
      }
      document.body.appendChild(form);
      clearOrderReference();
      form.submit();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Please try again.");
      setBusy(false);
    }
  }
  return (
    <section className="checkout-layout">
      <div className="checkout-summary">
        <Link className="text-link" href={arohini.path}>
          Back to Arohini
        </Link>
        <h1>Your order</h1>
        <div className="checkout-product">
          <Image
            src={arohini.image}
            width={76}
            height={95}
            alt="Arohini bottle and box"
          />
          <div>
            <h2>Arohini</h2>
            <p>
              Women&apos;s wellness 40+
              <br />
              {arohini.size} · {rupees.format(arohini.price)} per bottle
            </p>
          </div>
        </div>
        <p className="arohini-bundle-note">{arohiniBundleMessage}</p>
        <BottleSelector disabled={busy} />
        <dl className="checkout-totals" aria-live="polite">
          <div>
            <dt>Subtotal</dt>
            <dd>{rupees.format(subtotal)}</dd>
          </div>
          {discount > 0 && (
            <div className="checkout-savings">
              <dt>{arohiniBundle.discountPercent}% bundle discount</dt>
              <dd>−{rupees.format(discount)}</dd>
            </div>
          )}
          <div>
            <dt>Delivery within India</dt>
            <dd>Free</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{rupees.format(total)}</dd>
          </div>
        </dl>
        <p className="product-small">{arohini.deliveryEstimate}</p>
        <p className="product-small"><Link href="/shipping-returns" target="_blank" rel="noopener noreferrer">Shipping, returns &amp; refunds</Link></p>
        <p className="product-small">
          For international orders, email{" "}
          <a href={`mailto:${site.email}?subject=International%20Arohini%20order`}>
            {site.email}
          </a>
          .
        </p>
      </div>
      <form method="post" className="checkout-form" onSubmit={submit}>
        <fieldset disabled={busy}>
          <legend>Contact details</legend>
          <div className="checkout-fields checkout-contact-fields">
            <label>
              Full name
              <input
                name="name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={60}
              />
            </label>
            <label>
              Mobile / WhatsApp
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                minLength={10}
                maxLength={20}
              />
            </label>
            <label className="checkout-email">
              Email
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={100}
              />
            </label>
          </div>
          <section className="checkout-delivery" aria-labelledby="delivery-heading">
            <h2 id="delivery-heading">Delivery address</h2>
            <CheckoutAddress />
          </section>
          <label className="checkout-consent">
            <input type="checkbox" name="consent" required />
            <span>
              I agree to the <Link href="/terms" target="_blank" rel="noopener noreferrer">terms</Link> and{" "}
              <Link href="/privacy" target="_blank" rel="noopener noreferrer">privacy policy</Link>, and to being
              contacted about this order.
            </span>
          </label>
          <label className="checkout-consent">
            <input type="checkbox" name="newsletterOptIn" />
            <span>
              Email me the Ellie&apos;s Botanics newsletter and occasional
              requests for product feedback. (Optional)
            </span>
          </label>
          <label className="checkout-consent">
            <input type="checkbox" name="metaPurchaseOptIn" />
            <span>
              Allow Ellie&apos;s to share the product ID, quantity, total, order reference
              and browser identifiers with Meta after payment to measure Facebook and Instagram ads. (Optional)
            </span>
          </label>
          <p className="checkout-hint">Pay online through PayU. Choose from the available methods on the next screen. Cash on delivery is unavailable at this checkout.</p>
          {error && (
            <p role="alert" className="checkout-error">
              {error}
            </p>
          )}
          <button type="submit" className="button primary">
            {busy
              ? "Opening secure checkout..."
              : `Pay ${rupees.format(total)}`}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
