"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Banknote, Phone, Check,
  Clock, Download, KeyRound, MapPin, MessageCircle, QrCode, SearchX, Sparkles, Star, Tag, UserCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { dayLabel, formatRupees, statusNames, visitStages } from "@/lib/catalog";
import { getBillPdfUrl, trackBooking, useAuthSession, useClientReady, useDemoStore, type Booking } from "@/lib/demo-store";
import { ReviewPopupModal } from "@/components/review-modal";

function normalise(reference: string) {
  return reference.trim().toUpperCase().slice(0, 30);
}

export function Tracking() {
  const params = useSearchParams();
  const reference = normalise(params.get("ref") ?? "");
  return <VisitLookup key={reference} reference={reference} />;
}

function VisitLookup({ reference }: { reference: string }) {
  const [query, setQuery] = useState(reference);
  const [lookup, setLookup] = useState(query);
  const [order, setOrder] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(Boolean(reference));
  const [showReviewPopup, setShowReviewPopup] = useState(false);
  const [reviewDismissed, setReviewDismissed] = useState(false);
  const [reviewDone, setReviewDone] = useState(false);
  const ready = useClientReady();
  const auth = useAuthSession();
  const { reviews } = useDemoStore();

  useEffect(() => {
    let active = true;
    if (!ready) return;
    if (!lookup) {
      setOrder(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const loadOrder = () => {
      void trackBooking(lookup).then((res) => {
        if (!active) return;
        setOrder(res.ok && res.booking ? res.booking : null);
        setLoading(false);
      });
    };
    loadOrder();
    const timer = window.setInterval(loadOrder, 12000);
    return () => { active = false; window.clearInterval(timer); };
  }, [lookup, ready, auth?.token]);

  const isOwner = Boolean(auth?.user?.phone && order?.phone && auth.user.phone === order.phone);
  const alreadyReviewed = Boolean(reviewDone || (order && reviews.some((r) => r.bookingId === order.id)));

  useEffect(() => {
    if (order && order.status === "completed" && isOwner && !alreadyReviewed && !reviewDismissed) {
      setShowReviewPopup(true);
    }
  }, [order, isOwner, alreadyReviewed, reviewDismissed]);

  const current = order ? visitStages.indexOf(order.status) : -1;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLookup(normalise(query));
  }

  const isOnline = order ? order.paymentMethod === "upi" || order.billType === "online" : false;
  const isPaid = order ? order.payment === "upi" || order.payment === "cash" || order.paymentStatus === "paid" : false;

  const waText = order
    ? encodeURIComponent(
        `CarWashMan Booking ${order.id}\nService: ${order.packageName} (${order.vehicle}${order.vehicleNumber ? " - " + order.vehicleNumber : ""})\nDate: ${dayLabel(order.date)}, ${order.slot}\nStatus: ${statusNames[order.status]}\nTotal: ${formatRupees(order.estimate)}`
      )
    : "";

  return (
    <>
      <div className="paper-card track-search" data-reveal>
        <form onSubmit={submit}>
          <label>Booking reference<input placeholder="e.g. CWM-DEMO1" value={query} onChange={(event) => setQuery(event.target.value.toUpperCase())} maxLength={30} required /></label>
          <button className="button button-dark" type="submit">Track visit</button>
        </form>
        <button className="text-link plain-link" type="button" onClick={() => { setQuery("CWM-DEMO1"); setLookup("CWM-DEMO1"); }}>Try a sample booking</button>
      </div>
      <div aria-live="polite">
        {!!lookup && !loading && !order && (
          <div className="paper-card track-empty" data-reveal>
            <SearchX size={37} aria-hidden="true" />
            <h2>Visit not found</h2>
            <p>Check the booking reference or sign in on My Services to view all your washes.</p>
          </div>
        )}
        {order && (
          <article className="paper-card track-order" key={order.id} data-reveal>
            <div className="track-heading">
              <div>
                <span className="subtle">{order.id}</span>
                <h2>{order.packageName}</h2>
                <p>
                  {order.vehicle || "Vehicle wash"}
                  {order.vehicleNumber ? ` · ${order.vehicleNumber}` : ""} · {dayLabel(order.date)}, {order.slot}
                </p>
                <p className="track-address"><MapPin size={17} aria-hidden="true" />{order.address}, {order.pin}</p>
                {order.staffAccepted && order.staffName ? (
                  <div className="staff-accepted-card">
                    <p className="track-address" style={{ color: "var(--ink)", margin: 0 }}>
                      <UserCheck size={17} aria-hidden="true" /> Accepted by Technician: <strong>{order.staffName}</strong>
                    </p>
                    {order.staffPhone && (
                      <div className="staff-contact-row">
                        <span className="staff-phone-badge">
                          <Phone size={14} aria-hidden="true" /> +91 {order.staffPhone}
                        </span>
                        <a className="button button-dark button-small" href={`tel:+91${order.staffPhone}`}>
                          <Phone size={14} aria-hidden="true" /> Call Technician
                        </a>
                      </div>
                    )}
                  </div>
                ) : order.status === "waiting" ? (
                  <p className="track-address" style={{ color: "var(--warn)" }}>
                    <AlertTriangle size={17} aria-hidden="true" /> <strong>Waiting List</strong> — awaiting available staff in {order.pin}
                  </p>
                ) : !["completed", "cancelled"].includes(order.status) ? (
                  <p className="track-address" style={{ color: "var(--warn)" }}>
                    <Clock size={16} aria-hidden="true" /> Sent to available staff in {order.pin} &amp; Admin — technician phone number will appear here once accepted.
                  </p>
                ) : null}
              </div>
              <div style={{ display: "grid", gap: "0.45rem", justifyItems: "end" }}>
                <span className={"status status-" + order.status}>{statusNames[order.status]}</span>
                {order.startOtp && !["completed", "cancelled", "in-service"].includes(order.status) && (
                  <span className="start-otp-pill">
                    <KeyRound size={14} aria-hidden="true" /> Wash Start OTP: <strong>{order.startOtp}</strong>
                  </span>
                )}
              </div>
            </div>

            {order.refundStatus && (
              <div className={order.refundStatus === "refunded" ? "form-success" : "waiting-banner"} style={{ marginTop: "0.9rem" }}>
                <span>
                  {order.refundStatus === "refunded"
                    ? `Online UPI Refund of ${formatRupees(order.estimate)} has been processed.`
                    : `Online UPI Refund Requested for ${formatRupees(order.estimate)} — under Admin review.`}
                </span>
              </div>
            )}

            {order.status === "waiting" && (
              <div className="waiting-banner" style={{ marginTop: "1rem" }}>
                <AlertTriangle size={18} aria-hidden="true" />
                <span>No technician is free in {order.pin} right now. Your visit is on the Waiting List and will be confirmed as soon as a staff member becomes available.</span>
              </div>
            )}

            {order.status !== "cancelled" && order.status !== "waiting" && (
              <ol className="tracking-steps" data-stagger>
                {visitStages.map((status, index) => (
                  <li className={index <= current ? "reached" : ""} key={status} aria-current={index === current ? "step" : undefined}>
                    <span aria-hidden="true">{index < current ? <Check size={15} /> : ""}</span>
                    {statusNames[status]}
                  </li>
                ))}
              </ol>
            )}

                        {order.checklist && order.checklist.length > 0 && (
              <div className="track-addons-box">
                <h3>5-Point Wash Quality Checklist ({order.checklist.filter((c) => c.done).length}/{order.checklist.length})</h3>
                <ul>
                  {order.checklist.map((item) => (
                    <li key={item.id}>
                      <span>{item.done ? "✓ " : "○ "}{item.label}</span>
                      <strong>{item.done ? "Done" : "Pending"}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}

                        {order.status === "completed" && (
              <div className="track-review-banner">
                {alreadyReviewed ? (
                  <p className="form-success" style={{ margin: 0 }}>
                    Thank you! Your verified review for this wash is live on CarWashMan.
                  </p>
                ) : isOwner ? (
                  <div className="track-review-row">
                    <div>
                      <strong>Your wash is complete!</strong>
                      <p className="subtle" style={{ margin: "0.15rem 0 0", fontSize: "0.88rem" }}>
                        Rate your technician and share a quick review to help other vehicle owners.
                      </p>
                    </div>
                    <button type="button" className="button button-dark button-small" onClick={() => setShowReviewPopup(true)}>
                      <Star size={14} aria-hidden="true" /> Rate &amp; Review Wash
                    </button>
                  </div>
                ) : (
                  <div className="track-review-row">
                    <div>
                      <strong>Wash completed — want to leave a review?</strong>
                      <p className="subtle" style={{ margin: "0.15rem 0 0", fontSize: "0.88rem" }}>
                        Sign in with your booking mobile number on My Services to submit a verified rating.
                      </p>
                    </div>
                    <Link className="button button-dark button-small" href="/my-services/">
                      <Star size={14} aria-hidden="true" /> Sign in to Review
                    </Link>
                  </div>
                )}
              </div>
            )}



            <div className="track-services-box">
              <h3><Sparkles size={16} aria-hidden="true" /> Services included in this visit</h3>
              <ul className="track-services-list">
                <li>
                  <span>{order.packageName} ({order.vehicle})</span>
                  <strong>{formatRupees(order.basePrice || order.estimate)}</strong>
                </li>
                {(order.addons || []).map((addon) => (
                  <li key={addon.id}>
                    <span>+ {addon.name} <em className="subtle">(Extra care / polish)</em></span>
                    <strong>+{formatRupees(addon.price)}</strong>
                  </li>
                ))}
                {Number(order.discount) > 0 && (
                  <li style={{ color: "var(--success)" }}>
                    <span><Tag size={13} aria-hidden="true" style={{ display: "inline", marginRight: 4 }} /> Discount ({order.couponCode || "Promo"})</span>
                    <strong>−{formatRupees(order.discount || 0)}</strong>
                  </li>
                )}
              </ul>
            </div>

            <div className="order-price">
              <div>
                <span>Total visit amount</span>
                <p className="subtle" style={{ fontSize: "0.86rem", marginTop: "0.2rem" }}>
                  {isOnline ? (
                    <><QrCode size={14} aria-hidden="true" style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} /> Paid Online via UPI{order.upiRef ? ` (${order.upiRef})` : ""}</>
                  ) : isPaid ? (
                    <><Banknote size={14} aria-hidden="true" style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} /> Cash Collected by <strong>{order.collectedBy || "Technician"}</strong></>
                  ) : (
                    <><Banknote size={14} aria-hidden="true" style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} /> Cash on Service — Bill unlocks once technician collects cash</>
                  )}
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                <strong>{formatRupees(order.estimate)}</strong>
                {order.billNo && (
                  <a className="button button-dark button-small" href={getBillPdfUrl(order.billNo, "track", order.pdfSig)}>
                    <Download size={14} aria-hidden="true" /> PDF Bill
                  </a>
                )}
                <a className="button button-outline button-small" href={"https://wa.me/?text=" + waText} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={14} aria-hidden="true" /> WhatsApp
                </a>
              </div>
            </div>

            <div className="track-log">
              <h3>Booking updates</h3>
              <ul data-stagger>
                {[...order.events].reverse().map((item, i) => (
                  <li key={item.at + i}>
                    <span>{item.text}</span>
                    <time dateTime={item.at}>
                      {new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(item.at))}
                    </time>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        )}
      </div>
      <p className="subtle tracking-note">Live booking updates sync with the CarWashMan backend. <Link className="text-link" href="/book/">Book a wash</Link></p>
          {showReviewPopup && order && (
        <ReviewPopupModal
          booking={order}
          onClose={() => {
            setReviewDismissed(true);
            setShowReviewPopup(false);
          }}
          onSubmitted={() => {
            setReviewDone(true);
          }}
        />
      )}
    </>
  );
}
