"use client";
import { useEffect, useState, type FormEvent } from "react";
import { track } from "@/lib/shop-browser";
import type { Step } from "@/lib/shopping";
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

function recordProgress(form: HTMLFormElement) {
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const ready = (name: string, length: number) => {
    const input = field(name);
    return input?.validity.valid && input.value.trim().length >= length;
  };
  const contact = ready("name", 2) && ready("phone", 10) &&
    /^\d{10,15}$/.test(field("phone").value.replace(/\D/g, "")) && ready("email", 3);
  const address = ready("pincode", 6) && ready("address", 3) && ready("city", 2) && ready("state", 2);
  const progress: Step[] = ["started"];
  if (contact) progress.push("contact");
  if (address) progress.push("address");
  if (contact && address) progress.push("details");
  track(...progress);
}

const issues: Record<string, Step> = {
  name: "invalidName", phone: "invalidPhone", email: "invalidEmail",
  consent: "invalidConsent", pincode: "invalidPin",
};

export function ProductCheckout() {
  const { quantity } = useBottles();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { subtotal, discount, total } = getArohiniPrice(quantity);
  useEffect(() => {
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) {
        setBusy(false);
        setError("If your account was debited, please check your confirmation email or contact us before paying again.");
      }
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const formElement = event.currentTarget;
    const phone = formElement.elements.namedItem("phone") as HTMLInputElement;
    const digits = phone.value.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) {
      track("pay", "invalidPhone");
      phone.setCustomValidity("Please enter a mobile number with 10 to 15 digits.");
      phone.reportValidity();
      return;
    }
    const shopping = track("started", "contact", "address", "details", "pay", "submitted");
    setBusy(true);
    setError("");
    const data = new FormData(event.currentTarget);
    let issue: Step = "network";
    let message = "We couldn’t connect. Please check your internet connection and try again.";
    try {
      const response = await fetch("/api/payu/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(data.entries()),
          productId: arohini.id,
          shopping,
          reference: checkoutReference(),
          metaConsentVersion: 2,
          quantity,
          consent: data.get("consent") === "on",
          metaPurchaseOptIn: data.get("metaPurchaseOptIn") === "on",
          newsletterOptIn: data.get("newsletterOptIn") === "on",
        }),
      });
      issue = response.status >= 400 && response.status < 500 ? "rejected" : "service";
      message = "We couldn’t open payment. Please try again or contact us.";
      const result = await response.json();
      if (response.status === 409) clearOrderReference();
      if (!response.ok) {
        if (typeof result.error === "string") message = result.error;
        throw new Error();
      }
      if (!/^https:\/\/(secure|test)\.payu\.in\/_payment$/.test(result.action)) throw new Error();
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
      track("redirect");
    } catch {
      track(issue);
      setError(message);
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
              {arohini.size} · {rupees.format(arohini.price)} per bottle
            </p>
          </div>
        </div>
        <div className="order-pick">
          <BottleSelector disabled={busy} />
          <p className="arohini-bundle-note">{arohiniBundleMessage}</p>
        </div>
        <dl className="checkout-totals" aria-live="polite">
          {quantity > 1 && <div>
            <dt>{quantity} × {rupees.format(arohini.price)}</dt>
            <dd>{rupees.format(subtotal)}</dd>
          </div>}
          {discount > 0 && (
            <div className="checkout-savings">
              <dt>{arohiniBundle.discountPercent}% bundle discount</dt>
              <dd>−{rupees.format(discount)}</dd>
            </div>
          )}
          <div>
            <dt>India delivery · Typically 7 days</dt>
            <dd>Free</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{rupees.format(total)}</dd>
          </div>
        </dl>
        <p className="pay-method">Online payment via PayU · No cash on delivery</p>
        <p className="product-small"><Link href="/shipping-returns" target="_blank" rel="noopener noreferrer">Shipping, returns &amp; refunds</Link></p>
        <details className="international"><summary>Outside India?</summary>
          Email{" "}
          <a href={`mailto:${site.email}?subject=International%20Arohini%20order`}>
            {site.email}
          </a>
          .
        </details>
      </div>
      <form method="post" className="checkout-form" onSubmit={submit}
        onInput={e => {
          const input = e.target as HTMLInputElement;
          if (input.name === "phone") input.setCustomValidity("");
          if (input.type !== "checkbox") recordProgress(e.currentTarget);
        }}
        onInvalidCapture={e => {
          const input = e.target as HTMLInputElement;
          // Only count the first blocking control for this submission.
          if (input === e.currentTarget.querySelector("input:invalid")) track("pay", issues[input.name] || "invalidAddress");
        }}>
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
                pattern={String.raw`\+?[0-9 \(\)\-]{10,20}`}
                title="Use your mobile number with an optional country code."
                autoComplete="tel"
                required
                minLength={10}
                maxLength={20}
              />
            </label>
            <label className="checkout-email">
              Email for your receipt
              <input
                name="email"
                type="email"
                pattern={String.raw`[^@\s]+@[^@\s]+\.[^@\s]+`}
                title="Use a full email address such as name@example.com."
                autoComplete="email"
                required
                maxLength={100}
              />
            </label>
          </div>
          <section className="checkout-delivery" aria-labelledby="delivery-heading">
            <h2 id="delivery-heading">Delivery address</h2>
            <CheckoutAddress onLookup={recordProgress} />
          </section>
          <label className="checkout-consent">
            <input type="checkbox" name="consent" required />
            <span>
              I agree to the <Link href="/terms" target="_blank" rel="noopener noreferrer">terms</Link> and{" "}
              <Link href="/privacy" target="_blank" rel="noopener noreferrer">privacy policy</Link>, and to being
              contacted about this order.
            </span>
          </label>
          <details className="order-extras">
            <summary>Newsletter and ad preferences (optional)</summary>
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
          </details>
          <p className="checkout-hint">Choose your payment method on PayU. Delivery is free.</p>
          {error && (
            <p role="alert" className="checkout-error">
              {error} <a href={`mailto:${site.email}`}>Email support</a>
            </p>
          )}
          <button type="submit" className="button primary" onClick={() => track("pay")}>
            {busy
              ? "Opening secure checkout..."
              : `Pay ${rupees.format(total)}`}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
