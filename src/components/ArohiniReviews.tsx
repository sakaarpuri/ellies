import { ArrowDown, MessageCircle } from "lucide-react";

const reviews = [
  {
    name: "Kamni",
    source: "Facebook",
    quotes: ["After using Arohini, I get sound sleep and feel energetic."],
  },
  {
    name: "Naveen",
    source: "Email",
    quotes: ["My wife has used Arohini and it has been very useful. We have decided to continue using it."],
  },
  {
    name: "Billo",
    source: "Facebook",
    quotes: ["Excellent women’s wellness syrup", "Used n found excellent results"],
  },
  {
    name: "Soniya",
    source: "Facebook",
    quotes: ["best one after using this feel much energetic"],
  },
  {
    name: "Subhash",
    source: "Facebook",
    quotes: ["Used and found quite effective."],
  },
  {
    name: "Ratna",
    source: "Facebook",
    quotes: ["💕🙏💕 nice 💕🙏💕"],
  },
];

export function ArohiniReviewsLink() {
  return (
    <a href="#arohini-reviews" className="arohini-reviews-link">
      <MessageCircle size={17} aria-hidden="true" />
      Read Arohini reviews
      <ArrowDown size={15} aria-hidden="true" />
    </a>
  );
}

export function ArohiniReviews() {
  return (
    <section id="arohini-reviews" aria-labelledby="arohini-reviews-title" className="arohini-reviews">
      <h2 id="arohini-reviews-title">Arohini in their words</h2>
      <div className="arohini-reviews-grid">
        {reviews.map(({ name, source, quotes }) => (
          <figure key={name}>
            {quotes.map((quote) => (
              <blockquote key={quote}>“{quote}”</blockquote>
            ))}
            <figcaption>
              <strong>{name}</strong> · {source}
            </figcaption>
          </figure>
        ))}
      </div>
      <p>Individual experiences vary.</p>
    </section>
  );
}
