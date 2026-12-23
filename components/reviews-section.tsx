"use client";

import Link from "next/link";
import { ShieldCheck, Star } from "lucide-react";
import { RevealText } from "@/components/reveal-text";
import { useDemoStore } from "@/lib/demo-store";

export function ReviewsSection() {
  const { reviews } = useDemoStore();
  const visibleReviews = reviews.filter((item) => item.visible);

  return (
    <section className="studio-section wrap reviews-section" id="reviews" aria-labelledby="reviews-heading">
      <div className="studio-section-heading" data-reveal="text">
        <div>
          <div className="studio-kicker"><Star size={18} aria-hidden="true" /> Verified customer reviews</div>
          <h2 id="reviews-heading"><RevealText>Trusted where you park.</RevealText></h2>
        </div>
        <p>Every rating comes from a verified CarWashMan customer after their wash service is completed.</p>
      </div>

      <div className="reviews-grid" data-stagger>
        {visibleReviews.map((review) => (
          <article className="review-card paper-card" key={review.id} data-pointer-surface="tilt3d">
            <div className="review-stars depth-layer-1" aria-label={review.rating + " out of 5 stars"}>
              {Array.from({ length: 5 }, (_, i) => (
                <Star
                  key={i}
                  size={15}
                  fill={i < review.rating ? "currentColor" : "none"}
                  aria-hidden="true"
                />
              ))}
            </div>
            <p className="review-quote depth-layer-1">“{review.quote}”</p>
            <div className="review-author depth-layer-2">
              <strong>{review.name}</strong>
              <span>{review.area}</span>
            </div>
          </article>
        ))}
      </div>

      <div className="verified-review-cta paper-card" data-reveal>
        <div className="verified-review-cta-copy">
          <span className="service-emblem"><ShieldCheck size={22} aria-hidden="true" /></span>
          <div>
            <h3>Completed a wash with CarWashMan?</h3>
            <p>Ratings unlock automatically after your service is completed. Open your My Services page to rate your visit and view your service count.</p>
          </div>
        </div>
        <Link href="/my-services/" className="button button-dark" data-pointer-surface="magnet">
          Open My Services
        </Link>
      </div>
    </section>
  );
}
