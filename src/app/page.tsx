import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { BotanicalCollage } from "@/components/BotanicalCollage";
import { BotanicalRibbon } from "@/components/BotanicalRibbon";
import { Leaf, Check } from "lucide-react";
import { ArohiniReviews, ArohiniReviewsLink } from "@/components/ArohiniReviews";
import { JsonLdScript } from "@/components/JsonLd";
import { getFeaturedPosts } from "@/lib/wisdom";
import { consultation, doctor, site } from "@/lib/site";
import { ArohiniShowcase } from "@/components/ArohiniShowcase";
import { breadcrumbJsonLd, pageMetadata, webPageJsonLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Ellie's Botanics | Arohini & Ayurvedic Wellness",
  socialTitle: site.name,
  description:
    "Discover Arohini for women's wellness 40+ around menopause, Ayurvedic herbal education and free consultations from Ellie's Botanics in India.",
  path: "/",
});

const ancientPoints = [
  { text: "Simple daily routines that fit real life" },
  { text: "Home preparations — teas, powders, and oils" },
  { text: "Care that suits your age, season, and routine" },
];

const modernPoints = [
  "Which herb, how much, and how to use it — in plain words",
  "No miracle claims or exaggerated promises",
  "Clear advice on when to see a doctor",
];

export default function Home() {
  const featuredPosts = getFeaturedPosts(3);

  return (
    <>
      <section className="hero-shell">
        <div className="hero-copy">
          <p className="eyebrow">Ellie’s Botanics · Ayurveda</p>
          <h1>
            Ayurvedic wellness for women <span>40+</span>
          </h1>
          <p>
            Explore Arohini, our seven-botanical elixir, or speak with an Ayurvedic doctor about the changes you’re experiencing.
          </p>
          <div className="hero-actions">
            <Link className="button primary" href="/products/arohini">
              Shop Arohini
            </Link>
            <a className="button secondary" href="/consultation">
              Free consultation
            </a>
          </div>
          <ArohiniReviewsLink />
        </div>
        <BotanicalCollage />
      </section>

      <ArohiniReviews />
      <ArohiniShowcase />

      <section className="knowing-panel" aria-labelledby="knowing-title">
        <h2 id="knowing-title" className="sr-only">
          Two ways of knowing
        </h2>
        <div>
          <p className="eyebrow sage">The Ancient</p>
          <h3>Wisdom from generations of daily practice.</h3>
          <ul>
            {ancientPoints.map((point) => (
              <li key={point.text}>
                <span aria-hidden="true"><Leaf size={16} /></span>
                {point.text}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="eyebrow">The Modern</p>
          <h3>Plain answers, honest advice.</h3>
          <ul>
            {modernPoints.map((point) => (
              <li key={point}>
                <span aria-hidden="true"><Check size={16} /></span>
                {point}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <BotanicalRibbon />

      <section className="journal-section" aria-labelledby="journal-title">
        <div className="journal-heading">
          <div>
            <p className="eyebrow">The Journal</p>
            <h2 id="journal-title">Menopause and everyday health.</h2>
          </div>
          <Link href="/education" className="text-link">
            All articles →
          </Link>
        </div>
        <div className="journal-row-grid">
          {featuredPosts.map((post, index) => (
            <Link
              key={post.slug}
              href={`/education/${post.slug}`}
              className="journal-card"
              style={{ "--index": index } as CSSProperties}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{post.title}</strong>
              <small>
                {post.category} · {post.readingTime.replace(" read", "")}
              </small>
            </Link>
          ))}
        </div>
      </section>

      <section id="joint-comfort-check-in" className="consult-card" aria-labelledby="consult-card-title">
        <div>
          <p className="eyebrow">Free consultation</p>
          <h2 id="consult-card-title">
            Speak with a qualified Ayurvedic doctor.
          </h2>
          <p>
            Request a callback from our team or start a conversation on WhatsApp.
          </p>
        </div>
        <div>
          <div className="doctor-row">
            <div className="doctor-photo">
              <Image
                src={doctor.image}
                alt={doctor.name}
                width={72}
                height={72}
              />
            </div>
            <div>
              <p>{doctor.name}</p>
              <small>
                {doctor.credentials} · {doctor.title}
              </small>
            </div>
          </div>
          <div className="consult-actions">
            <a className="button primary" href="/consultation">
              Request a consultation
            </a>
            <a className="button secondary" href={consultation.whatsapp}>
              WhatsApp
            </a>
          </div>
        </div>
      </section>

      <a className="floating-whatsapp" href={consultation.whatsapp}>
        <span>Chat on WhatsApp</span>
        <span aria-hidden="true">→</span>
      </a>

      <JsonLdScript
        data={[
          webPageJsonLd({
            path: "/",
            name: "Ellie's Botanics | Arohini Women's Wellness & Ayurvedic Care in India",
            description: metadata.description as string,
          }),
          breadcrumbJsonLd([{ name: "Home", path: "/" }]),
        ]}
      />
    </>
  );
}
