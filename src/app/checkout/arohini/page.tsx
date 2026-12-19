import { ProductCheckout } from "@/components/ProductCheckout";
import { pageMetadata } from "@/lib/seo";
export const metadata = {
  ...pageMetadata({
    path: "/checkout/arohini",
    title: "Checkout | Arohini",
    description: "Review your Arohini order, enter delivery details and continue to PayU.",
  }),
  robots: { index: false, follow: false },
};
export default function CheckoutPage() {
  return <ProductCheckout />;
}
