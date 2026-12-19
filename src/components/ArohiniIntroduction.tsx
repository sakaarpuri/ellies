import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { arohini, arohiniBotanicals, arohiniPackHighlights, arohiniQualityStatement } from "@/lib/products";

export function ArohiniIntroduction({ onHomePage = false }: { onHomePage?: boolean }) {
  return (
    <div className="arohini-introduction">
      <p className="product-introduction">{arohini.description}</p>
      <ArohiniDetails onHomePage={onHomePage} />
    </div>
  );
}

export function ArohiniDetails({ onHomePage = false }: { onHomePage?: boolean }) {
  return (
    <>
      {onHomePage && <ul className="arohini-benefits" aria-label="Arohini details">
        {arohiniPackHighlights.map((highlight) => <li key={highlight}><strong>{highlight}</strong></li>)}
      </ul>}
      <p className="arohini-ingredients">
        <strong>{onHomePage ? "Inside Arohini" : "Seven key botanicals"}</strong>
        {arohiniBotanicals.map(({ name }, index) => {
          const hash = `#ingredient-${name.toLowerCase()}`;
          return (
            <span key={name}>
              {index > 0 ? ", " : ""}
              {onHomePage ? <Link href={`${arohini.path}${hash}`}>{name}</Link> : <a href={hash}>{name}</a>}
            </span>
          );
        })}.
      </p>
      <div className="arohini-quality">
        <MessageCircle size={24} aria-hidden="true" />
        <p><strong>Questions about the label?</strong>
          <a href="mailto:support@elliesbotanics.com?subject=Arohini%20ingredients">Ask us about ingredients or directions</a> before you buy. {arohiniQualityStatement}</p>
      </div>
    </>
  );
}
