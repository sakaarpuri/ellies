import type { Metadata } from "next";
import { JsonLdScript } from "@/components/JsonLd";
import { breadcrumbJsonLd, pageMetadata, webPageJsonLd } from "@/lib/seo";

const description =
  "Privacy information for Ellie’s Botanics contact, consultation enquiry, and website communication records.";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  description,
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <>
      <section className="legal-page">
        <p className="eyebrow">Privacy</p>
        <h1>Privacy Policy</h1>
        <p>
          When you contact Ellie&apos;s Botanics by email, phone, WhatsApp, or
          the consultation form, your information is used to respond to your
          enquiry, coordinate requested guidance, and maintain relevant
          communication records.
        </p>
        <h2>Information we may receive</h2>
        <p>
          Your name, email address, phone number, message content, and basic
          website analytics may be received when you interact with the site.
        </p>
        <h2>How we use it</h2>
        <p>
          For purchases, we collect your delivery address, order details and
          payment reference to process the order and provide updates.
          Consultation requests require your age and gender, alongside the health
          concern you choose to describe. Records are stored privately through our hosting provider and
          Google Sheets, and authorised administrators use them to respond.
          Email confirmations and service notifications may be sent through
          our business email provider. Card and payment credentials are handled by the payment
          provider, not stored by this website.
        </p>
        <p>
          We use information for communication, site improvement, and record
          keeping. We do not sell personal information.
        </p>
        <h2 id="meta-cookies">Meta advertising cookies</h2>
        <p>
          If you choose Allow, we use the Meta Pixel on our home, About and
          Arohini pages to measure visits from Facebook and Instagram ads. Meta
          receives page views, the page address, referring site, browser and
          device information, IP address and cookie or ad click identifiers.
          Meta may associate visits with your account and use them to personalise
          ads. Read the <a href="https://www.facebook.com/privacy/policy/">Meta Privacy Policy</a>.
        </p>
        <p>
          We do not send consultation responses, order details or payment
          information through the Pixel. You can decline and still shop or
          contact us. We save your choice in this browser. To change it or
          withdraw permission for future visits, select Meta cookie settings
          in the footer.
        </p>
        <h2>Newsletter and product feedback</h2>
        <p>
          If you opt in at checkout and complete your purchase, we save your
          email address and a record of your choice so we can send our newsletter
          and occasional requests for product feedback. You can unsubscribe at
          any time by emailing{" "}
          <a href="mailto:support@elliesbotanics.com?subject=Unsubscribe">
            support@elliesbotanics.com
          </a>
          . Order updates use the email address you provided at checkout.
        </p>
        <h2>Contact</h2>
        <p>
          For privacy questions, write to{" "}
          <a href="mailto:support@elliesbotanics.com">
            support@elliesbotanics.com
          </a>
          .
        </p>
      </section>
      <JsonLdScript
        data={[
          webPageJsonLd({
            path: "/privacy",
            name: "Privacy Policy",
            description,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Privacy", path: "/privacy" },
          ]),
        ]}
      />
    </>
  );
}
