"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, Mail, MessageCircle, Star, X } from "lucide-react";

type Review = {
  name: string;
  source: "Facebook" | "Email" | "Amazon.in";
  quotes: string[];
  amazon?: { rating: number; date: string; text: string; id: string };
};

const reviews: Review[] = [
  {
    name: "Anu",
    source: "Amazon.in",
    quotes: ["I have noticed a positive difference in my overall well-being."],
    amazon: {
      rating: 5,
      date: "9 December 2026",
      id: "R1F5YHN6PL8LX1",
      text: "I have been using Arohini by Ellie’s Botanics for 10 days, and my experience has been wonderful so far. I have noticed a positive difference in my overall well-being. I love that it is a sugar-free Ayurvedic formula specially designed for women 40+. Easy to include in my daily routine. Very happy with the product and looking forward to continuing it!",
    },
  },
  {
    name: "Sunita",
    source: "Amazon.in",
    quotes: ["Easy to take, sugar-free, and thoughtfully formulated for women 40+."],
    amazon: {
      rating: 5,
      date: "12 December 2026",
      id: "R26XB0FW4Z5OZT",
      text: "Enjoying Arohini by Ellie’s Botanics so far! Easy to take, sugar-free, and thoughtfully formulated for women 40+. A great addition to my daily wellness routine!",
    },
  },
  {
    name: "Mohinder",
    source: "Amazon.in",
    quotes: ["It helped her a lot. She feels relaxed and energetic."],
    amazon: {
      rating: 5,
      date: "11 December 2026",
      id: "R32HKRB9H3QSCN",
      text: "I am glad to see AROHINI on Amazon. This will make it convenient for me and friends to buy it. I first read about Arohini about 15 days back and bought it for my wife. It helped her a lot. She feels relaxed and energetic. . Proven ingredients like Shatavari Moringa and 5 more in Arohini make it real good sugar free elixir for women.",
    },
  },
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

export function ArohiniReviewsLink({ rated = false }: { rated?: boolean }) {
  const fiveStar = reviews.filter(r => r.amazon?.rating === 5).length;
  if (rated && fiveStar) return (
    <a className="arohini-reviews-link rated-link" href="#arohini-reviews">
      <Star size={16} fill="currentColor" aria-hidden="true" />
      {fiveStar} five-star reviews on Amazon.in
    </a>
  );
  return (
    <a href="#arohini-reviews" className="arohini-reviews-link">
      <MessageCircle size={17} aria-hidden="true" />
      Read Arohini reviews
      <ArrowDown size={15} aria-hidden="true" />
    </a>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="review-stars" role="img" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} size={23} fill={i < rating ? "currentColor" : "none"} aria-hidden="true" />
      ))}
    </span>
  );
}

function FullReview({ name, amazon }: { name: string; amazon: NonNullable<Review["amazon"]> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button className="read-review" type="button" onClick={() => dialog.current?.showModal()}
        aria-label={`Read full review by ${name}`} aria-haspopup="dialog">
        Read full review
      </button>
      <dialog ref={dialog} className="review-dialog" aria-labelledby={amazon.id}>
        <button type="button" aria-label="Close review" onClick={() => dialog.current?.close()}>
          <X size={22} aria-hidden="true" />
        </button>
        <Stars rating={amazon.rating} />
        <h3 id={amazon.id}>{name}</h3>
        <span>Amazon.in · {amazon.date}</span>
        <blockquote>{amazon.text}</blockquote>
        <a href={`https://www.amazon.in/dp/B0HV8DZMCK#${amazon.id}`} target="_blank" rel="noopener noreferrer">
          See reviews on Amazon.in ↗
        </a>
      </dialog>
    </>
  );
}

function reviewPosition(row: HTMLDivElement) {
  const visible = Math.min(reviews.length, Number(getComputedStyle(row).getPropertyValue("--visible")));
  const last = reviews.length - visible;
  const step = last ? (row.scrollWidth - row.clientWidth) / last : 0;
  const index = step ? Math.max(0, Math.min(last, Math.round(row.scrollLeft / step))) : 0;
  return { index, visible, last, step };
}

export function ArohiniReviews() {
  const track = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState("");

  useEffect(() => {
    const row = track.current!;
    function updateRange() {
      const { index, visible } = reviewPosition(row);
      setRange(visible === 1 ? String(index + 1) : `${index + 1}–${index + visible}`);
    }
    const observer = new ResizeObserver(updateRange);
    observer.observe(row);
    observer.observe(row.children[0]);
    row.addEventListener("scroll", updateRange);
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", updateRange);
    };
  }, []);

  function move(direction: -1 | 1) {
    const row = track.current!;
    const { index, last, step } = reviewPosition(row);
    const target = (index + direction + last + 1) % (last + 1);
    row.scrollTo({ left: target * step });
  }

  return (
    <section id="arohini-reviews" aria-labelledby="arohini-reviews-title" className="arohini-reviews">
      <h2 id="arohini-reviews-title">Arohini <em>in their words</em></h2>
      <div className="review-controls">
        <button type="button" aria-label="Previous review" aria-controls="review-track" onClick={() => move(-1)}>
          <ArrowLeft size={21} aria-hidden="true" />
        </button>
        <span aria-live="polite" aria-atomic="true">{range && `${range} of ${reviews.length}`}</span>
        <button type="button" aria-label="Next review" aria-controls="review-track" onClick={() => move(1)}>
          <ArrowRight size={21} aria-hidden="true" />
        </button>
      </div>
      <div ref={track} id="review-track" className="review-track" role="group" aria-label="Customer reviews" tabIndex={0}>
        {reviews.map(({ name, source, quotes, amazon }) => {
          const Icon = source === "Email" ? Mail : MessageCircle;
          return (
            <figure key={name}>
              {amazon ? <Stars rating={amazon.rating} /> : <span className="review-mark" aria-hidden="true">“</span>}
              <div>
                {quotes.map((quote) => <blockquote key={quote}>{quote}</blockquote>)}
              </div>
              <figcaption>
                <strong>{name}</strong>
                <span>{!amazon && <Icon size={15} aria-hidden="true" />} {source}</span>
                {amazon && <FullReview name={name} amazon={amazon} />}
              </figcaption>
            </figure>
          );
        })}
      </div>
      <p>Individual experiences vary.</p>
    </section>
  );
}
