"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, Mail, MessageCircle } from "lucide-react";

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
        {reviews.map(({ name, source, quotes }) => {
          const Icon = source === "Email" ? Mail : MessageCircle;
          return (
            <figure key={name}>
              <span className="review-mark" aria-hidden="true">“</span>
              <div>
                {quotes.map((quote) => <blockquote key={quote}>{quote}</blockquote>)}
              </div>
              <figcaption>
                <strong>{name}</strong>
                <Icon size={15} aria-hidden="true" /> {source}
              </figcaption>
            </figure>
          );
        })}
      </div>
      <p>Individual experiences vary.</p>
    </section>
  );
}
