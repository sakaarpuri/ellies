import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";
import { arohini } from "@/lib/products";

export const metadata = pageMetadata({
  title: "Shipping, returns and refunds",
  description: "Free delivery in India, order updates, payment help and how to request a cancellation, return or refund from Ellie’s Botanics.",
  path: "/shipping-returns",
});

export default function ShippingReturnsPage() {
  return (
    <section className="legal-page">
      <p className="eyebrow">Order help</p>
      <h1>Shipping, returns and refunds</h1>
      <p>
        For help with an order, reply to your confirmation email or contact{" "}
        <a href={`mailto:${site.email}?subject=Arohini%20order%20help`}>{site.email}</a>.
        Include your order reference if you have it. You can also{" "}
        <Link href="/contact">call our team</Link>.
      </p>
      <h2>Delivery and order updates</h2>
      <p>
        Delivery is free within India. {arohini.deliveryEstimate} We send an order
        reference after successful payment. To check dispatch or delivery,{" "}
        <a href={`mailto:${site.email}?subject=Delivery%20update&body=Order%20reference%3A%20`}>request an order update</a>.
        For delivery outside India, please email us before ordering to check availability, cost and timing.
      </p>
      <h2>Payment</h2>
      <p>
        Check your total before continuing to PayU. Our online checkout requires advance payment.
        PayU displays the payment methods available for your order. If you were charged but
        have no confirmation, please contact us with the transaction reference before trying again.
        For payment processing questions, you can also use the{" "}
        <a href="https://help.payu.in/raise-ticket" target="_blank" rel="noopener noreferrer">PayU Help Centre</a>.
        Never send us a password, PIN, one-time code or full card number.
      </p>
      <h2>Cancellations and address changes</h2>
      <p>
        Contact us as soon as possible with your order reference and the change you need.
        We will check the dispatch status and explain what is still possible.
        Please wait for confirmation before placing a replacement order.
      </p>
      <h2>Damaged, incorrect, late or missing orders</h2>
      <p>
        If a seal is broken or a bottle is damaged, please do not use it.
        Tell us what happened and whether you would prefer a replacement or refund.
        A photo of the parcel, label or batch number can help us investigate if you have one.
        If your order is late or missing, please share the expected delivery date.
      </p>
      <h2>Returns, exchanges and refunds</h2>
      <p>
        Please <a href={`mailto:${site.email}?subject=Return%20or%20refund%20request`}>email your request</a>{" "}
        before posting anything back. Ask us to confirm the return address, collection options
        and who will cover postage. For a change of mind, check eligibility with us before opening the pack.
      </p>
      <p>
        You can request a return and refund for defective, damaged, incorrect or
        misdescribed goods. Your rights under Indian consumer law, including applicable
        remedies for late delivery, are unaffected. To follow up on a refund, reply to the same
        email thread for the amount, payment reference and expected credit date.
      </p>
      <p><Link href="/products/arohini">Back to Arohini</Link></p>
    </section>
  );
}
