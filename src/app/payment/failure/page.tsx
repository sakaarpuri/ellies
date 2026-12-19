import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Payment Not Completed | Ellie’s Botanics",
    description:
      "Payment status page for Ellie’s Botanics order payments through secure checkout.",
    path: "/payment/failure",
  }),
  robots: {
    index: false,
    follow: false,
  },
};

type PaymentPageProps = {
  searchParams: Promise<{
    verified?: string;
    txnid?: string;
    status?: string;
  }>;
};

export default async function PaymentFailurePage({ searchParams }: PaymentPageProps) {
  const params = await searchParams;

  return (
    <>
      <section className="page-hero payment-page">
        <p className="eyebrow">Arohini checkout</p>
        <h1>Payment was not completed.</h1>
        <p>
          If money left your account, please do not pay again. Contact support@elliesbotanics.com with your payment reference so we can check it.
        </p>
        <div className="payment-panel caution">
          <strong>Payment status</strong>
          <p>{params.status || "No completed payment status was returned."}</p>
          {params.txnid ? <small>Transaction reference: {params.txnid}</small> : null}
        </div>
        <Link className="button primary" href="/shipping-returns">Get order help</Link>
      </section>
    </>
  );
}
