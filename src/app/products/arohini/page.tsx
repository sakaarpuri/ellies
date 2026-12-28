import Image from "next/image";
import Link from "next/link";
import { ProductOrder } from "@/components/BottleQuantity";
import { ProductGallery } from "@/components/ProductGallery";
import { arohini, arohiniBotanicals, arohiniFaqs, arohiniPhotos } from "@/lib/products";
import { absoluteUrl, breadcrumbJsonLd, faqJsonLd, pageMetadata, webPageJsonLd } from "@/lib/seo";
import { ArohiniReviews, ArohiniReviewsLink } from "@/components/ArohiniReviews";
import { JsonLdScript } from "@/components/JsonLd";
import { ArohiniDetails } from "@/components/ArohiniIntroduction";
import { ArohiniHerbs } from "@/components/ArohiniHerbs";

export const metadata = pageMetadata({
  title: "Arohini Ayurvedic Elixir for Women 40+",
  description:
    `${arohini.description} ${arohini.size}, Rs.${arohini.price} with free delivery in India.`,
  path: arohini.path,
  image: arohini.image,
  imageAlt: "Arohini 200 ml bottle and packaging",
});

export default function ArohiniPage() {
  return (
    <>
      <section className="product-layout product-light">
        <div className="product-copy">
          <div className="product-title">
            <Image className="arohini-pack" src={arohini.image} alt="Arohini bottle and box" width={84} height={105} priority />
            <p className="eyebrow sage">
              Women&apos;s wellness · 40+
            </p>
            <h1>Arohini</h1>
            <ArohiniReviewsLink rated />
          </div>
          <div className="product-order">
            <p className="product-introduction">A sugar-free Ayurvedic elixir with seven botanicals for women in perimenopause, menopause and beyond.</p>
            <div className="product-price">
              <strong>₹{arohini.price}</strong>
              <span>per 200 ml bottle</span>
            </div>
            <p className="product-small"><strong>Free delivery in India</strong> · Typically 7 days</p>
            <ProductOrder />

          </div>
          <div className="product-details">
            <ArohiniDetails />
            <dl className="product-facts">
              <div>
                <dt>Format</dt>
                <dd>Botanical elixir</dd>
              </div>
              <div>
                <dt>Pack size</dt>
                <dd>{arohini.size}</dd>
              </div>
              <div>
                <dt>Botanicals</dt>
                <dd>Seven</dd>
              </div>
              <div className="product-formulation">
                <dt>Formulation</dt>
                <dd>{arohini.formulation}</dd>
              </div>
            </dl>
          </div>
        </div>
        <div className="product-media">
          <ProductGallery />
        </div>
        <ArohiniReviews />
        <ArohiniHerbs />
      </section>
      <section className="product-guidance">
        <div>
          <p className="eyebrow sage">A thoughtful routine</p>
          <h2>Before you take Arohini</h2>
          <p>
            Read the directions and warnings on the bottle. If you take medicines or have a health condition, ask your doctor before use. Do not replace prescribed treatment with Arohini.
          </p>
          <Link href="/education/menopause-appointment" className="text-link">
            Prepare for a menopause appointment
          </Link>
          <div className="menopause-guidance">
            <h3>Questions before or after menopause?</h3>
            <p>
              Talk to a qualified practitioner about changes you have noticed and whether a herbal product fits your routine.
            </p>
            <a href="/consultation" className="text-link">
              Request a consultation
            </a>
          </div>
        </div>
        <div className="product-questions" aria-labelledby="arohini-questions-title">
          <h2 id="arohini-questions-title">Arohini, at a glance.</h2>
          {arohiniFaqs.map(({ question, answer }, index) => (
            <details key={question} open={index === 0}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
          <p><Link href="/shipping-returns">Shipping, returns and refunds</Link></p>
          <Link href="/contact" className="text-link">Ask us about Arohini</Link>
        </div>
      </section>
      <JsonLdScript
        data={[
          {
            ...webPageJsonLd({ path: arohini.path, name: "Arohini Women's Wellness 40+", description: arohini.description }),
            mainEntity: { "@id": `${absoluteUrl(arohini.path)}#product` },
            dateModified: arohini.updatedAt,
          },
          faqJsonLd([...arohiniFaqs]),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Arohini", path: arohini.path },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "Product",
            "@id": `${absoluteUrl(arohini.path)}#product`,
            url: absoluteUrl(arohini.path),
            name: "Arohini Women's Wellness 40+ 200 ml",
            description: arohini.description,
            image: [absoluteUrl(arohini.image), ...arohiniPhotos.map((photo) => absoluteUrl(photo.src))],
            sku: "AROHINI-200",
            size: "200 ml",
            category: "Ayurvedic botanical elixir",
            additionalProperty: [
              { "@type": "PropertyValue", name: "Botanicals", value: arohiniBotanicals.map(({ name }) => name).join(", ") },
              { "@type": "PropertyValue", name: "Formulation", value: arohini.formulation },
            ],
            brand: { "@type": "Brand", name: "Ellie's Botanics" },
            offers: {
              "@type": "Offer",
              url: absoluteUrl(arohini.path),
              price: arohini.price,
              priceCurrency: "INR",
              availability: "https://schema.org/InStock",
              itemCondition: "https://schema.org/NewCondition",
              seller: { "@id": `${absoluteUrl()}/#organization` },
              shippingDetails: {
                "@type": "OfferShippingDetails",
                shippingRate: {
                  "@type": "MonetaryAmount",
                  value: 0,
                  currency: "INR",
                },
                shippingDestination: {
                  "@type": "DefinedRegion",
                  addressCountry: "IN",
                },
              },
            },
          },
        ]}
      />
    </>
  );
}
