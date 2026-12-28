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
          For a consultation we ask for contact details, age and a brief description of your concern. Gender is optional. Records are stored privately through our hosting provider and
          Google Sheets, and authorised administrators use them to respond.
          Email confirmations and service notifications may be sent through
          our business email provider. Card and payment credentials are handled by the payment
          provider, not stored by this website.
        </p>
        <p>
          We use information for communication, site improvement, and record
          keeping. We do not sell personal information.
        </p>
        <h2>WhatsApp and consultation records</h2>
        <p>
          Opening WhatsApp starts a separate chat with a suggested greeting. We do not submit your
          form entries when you open the chat. Messages you choose to send are handled by
          WhatsApp and our team. See the <a href="https://www.whatsapp.com/legal/privacy-policy">WhatsApp privacy policy</a>.
        </p>
        <p>
          To ask how long we keep your information, request access, correction or deletion,
          or withdraw consultation consent, email <a href="mailto:support@elliesbotanics.com">support@elliesbotanics.com</a>.
          Include a way for us to identify your request. Please leave health details out of the subject line.
        </p>
        <h2>Site visits</h2>
        <p>
          We count visits by broad traffic source, page views and the first page
          opened from Google. A timestamp in your browser
          tab helps us count a new visit after 30 minutes of inactivity.
          We keep these counts as daily totals.
        </p>
        <p>
          To see where checkout gets difficult, we use a random shopping code in this tab.
          It expires after 30 minutes of inactivity. We record the traffic source, landing
          page category, shopping steps reached and types of errors, without the text
          you enter. We temporarily link the code to the payment reference to check
          whether an order succeeded, failed or is still unconfirmed. We schedule
          removal of these codes and links after 14 days and keep summary reports.
          Order records are kept separately. This measurement stops if you decline
          advertising cookies or enable Global Privacy Control.
        </p>
        <h2 id="meta-cookies">Advertising cookies</h2>
        <p>
          We use the Meta Pixel and Google Ads on our home, About and Arohini pages to
          measure advertising and help personalise ads. Both services record when you open
          the Arohini checkout. Meta receives the product ID, quantity, price in INR
          and a random order reference when you view Arohini or open checkout.
          We use the reference to avoid counting the same event twice.
          Google Ads does not receive the order total through this event. In India these cookies
          can be active unless you decline. Elsewhere we ask you first. These services
          receive page views, the page address, referring site, browser and
          device information, IP address and cookie or ad click identifiers.
          They may associate visits with your account and personalise ads.
          See the <a href="https://www.facebook.com/privacy/policy/">Meta Privacy Policy</a>{" "}
          and <a href="https://policies.google.com/privacy">Google Privacy Policy</a>.
        </p>
        <p>
          If you separately opt in at checkout, we send Meta a purchase event
          with the product ID, quantity, order reference and paid total in Indian rupees
          when you return from a verified successful payment.
          Meta can receive browser and ad identifiers and your IP address. We
          exclude your name, contact details, delivery address, payment credentials,
          private receipt link and consultation responses. You can decline and still shop or
          contact us. We save your choice in this browser. To change it or
          withdraw permission for future visits, select Advertising cookie settings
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
