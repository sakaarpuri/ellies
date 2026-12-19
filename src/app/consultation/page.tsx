import { ConsultationIntakeSection } from "@/components/ConsultationIntakeSection";
import { pageMetadata } from "@/lib/seo";

export const metadata = {
  ...pageMetadata({
    title: "Free Ayurvedic consultation",
    description: "Request a free consultation with Dr. Sheetal Garg. Choose a callback or start a WhatsApp chat with Ellie’s Botanics.",
    path: "/consultation",
  }),
  referrer: "no-referrer" as const,
};

export default function ConsultationPage() {
  return <ConsultationIntakeSection />;
}
