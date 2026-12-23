"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Star, X } from "lucide-react";
import { submitCustomerReview, type Booking } from "@/lib/demo-store";

interface ReviewModalProps {
  booking: Booking;
  onClose: () => void;
  onSubmitted: () => void;
}

const quickTags = [
  "Spotless shine!",
  "On-time technician",
  "Polite & careful",
  "Great foam wash",
  "Clean interior",
];

export function ReviewPopupModal({ booking, onClose, onSubmitted }: ReviewModalProps) {
  const [rating, setRating] = useState(5);
  const [headline, setHeadline] = useState("");
  const [quote, setQuote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const combined = headline.trim()
      ? `${headline.trim()} — ${quote.trim()}`
      : quote.trim();
    if (combined.length < 6) {
      setError("Please write a short review (at least 6 characters).");
      return;
    }
    setBusy(true);
    const res = await submitCustomerReview({ bookingId: booking.id, rating, quote: combined.slice(0, 320) });
    setBusy(false);
    if (!res.ok) {
      setError(res.error || "Could not submit your review.");
      return;
    }
    setDone(true);
    onSubmitted();
  }

  return (
    <div className="cwm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="review-modal-title">
      <div className="paper-card cwm-review-modal">
        <div className="cwm-modal-head">
          <div>
            <span className="studio-kicker">Wash Completed · {booking.id}</span>
            <h2 id="review-modal-title">How was your CarWashMan wash?</h2>
          </div>
          <button type="button" className="cwm-modal-close" onClick={onClose} aria-label="Close review popup">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <p className="subtle" style={{ margin: "0 0 0.85rem", fontSize: "0.88rem" }}>
          {booking.packageName} ({booking.vehicle}{booking.vehicleNumber ? ` · ${booking.vehicleNumber}` : ""})
          {booking.staffName ? <> · Technician: <strong>{booking.staffName}</strong></> : null}
        </p>

        {done ? (
          <div className="cwm-modal-done">
            <CheckCircle2 size={36} aria-hidden="true" />
            <h3>Thank you for your review!</h3>
            <p className="subtle">Your verified rating has been published and credited to your technician.</p>
            <button type="button" className="button button-dark" onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="form-group">
            <div className="cwm-star-picker" role="radiogroup" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  role="radio"
                  aria-checked={rating === star}
                  aria-label={`${star} star${star > 1 ? "s" : ""}`}
                  className={"cwm-star-btn" + (star <= rating ? " active" : "")}
                  onClick={() => setRating(star)}
                >
                  <Star size={26} fill={star <= rating ? "currentColor" : "none"} aria-hidden="true" />
                </button>
              ))}
              <span className="cwm-star-label">{rating} / 5</span>
            </div>

            <div className="cwm-quick-tags">
              {quickTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="button button-outline button-small"
                  onClick={() => setQuote((prev) => (prev.includes(tag) ? prev : prev ? `${prev} ${tag}` : tag))}
                >
                  + {tag}
                </button>
              ))}
            </div>

            <label>
              Review title / highlight (optional)
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g. Super clean interior & shiny alloy wheels"
                maxLength={80}
              />
            </label>

            <label>
              Write your review manually
              <textarea
                rows={3}
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="Type your honest feedback about the wash quality, polish, and technician..."
                maxLength={280}
                required
              />
            </label>

            {error && <p className="form-error" role="alert">{error}</p>}

            <div className="cwm-modal-actions">
              <button type="button" className="button button-outline" onClick={onClose}>
                Maybe later
              </button>
              <button type="submit" className="button button-dark" disabled={busy}>
                {busy ? "Submitting..." : "Submit Verified Review"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
