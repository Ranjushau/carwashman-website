"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Banknote,
  CalendarDays,
  Phone,
  CarFront,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Flag,
  KeyRound,
  LogOut,
  MapPin,
  MessageCircle,
  Navigation,
  Plus,
  QrCode,
  ShieldCheck,
  Star,
  Ticket,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { dayLabel, formatRupees, localDay, statusNames, vehicleTypes } from "@/lib/catalog";
import { ReviewPopupModal } from "@/components/review-modal";
import {
  addGarageItem,
  cancelBooking,
  deleteGarageItem,
  getBillPdfUrl,
  logoutUser,
  rescheduleBooking,
  sendPhoneOtp,
  submitCustomerReview,
  submitRewashTicket,
  subscribeToPlan,
  useAuthSession,
  useClientReady,
  useDemoStore,
  verifyPhoneOtp,
  type BillRecord,
  type Booking,
  type GarageAddress,
  type GarageVehicle,
  type RewashTicket,
  type SubscriptionItem,
  type WashPlan,
} from "@/lib/demo-store";

interface MyServicesPayload {
  user: { id: string; name: string; phone: string; verified: boolean };
  stats: { total: number; active: number; completed: number; cancelled: number };
  bookings: Booking[];
  bills: BillRecord[];
  reviewedBookingIds: string[];
  garage?: { vehicles: GarageVehicle[]; addresses: GarageAddress[] };
  subscriptions?: SubscriptionItem[];
  tickets?: RewashTicket[];
  plans?: WashPlan[];
}

function formatDateTime(iso?: string) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function PostServiceReviewForm({ booking, onSubmitted }: { booking: Booking; onSubmitted: () => void }) {
  const [rating, setRating] = useState(5);
  const [quote, setQuote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (quote.trim().length < 6) {
      setError("Please share at least a short sentence about your wash experience.");
      return;
    }
    setBusy(true);
    const res = await submitCustomerReview({ bookingId: booking.id, rating, quote: quote.trim() });
    setBusy(false);
    if (!res.ok) {
      setError(res.error || "Could not submit your rating.");
      return;
    }
    onSubmitted();
  }

  return (
    <form className="post-service-review-box" onSubmit={submit}>
      <div className="post-service-review-head">
        <Star size={18} aria-hidden="true" />
        <strong>Rate your completed wash ({booking.id})</strong>
      </div>
      <div className="rating-picker" role="radiogroup" aria-label={"Star rating for " + booking.id}>
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={rating === value}
            className={"rating-star-btn" + (value <= rating ? " active" : "")}
            onClick={() => setRating(value)}
          >
            <Star size={16} fill={value <= rating ? "currentColor" : "none"} aria-hidden="true" />
            <span>{value}</span>
          </button>
        ))}
      </div>
      <label>
        Your review
        <textarea rows={2} value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="How was the technician, equipment, and finish?" minLength={6} maxLength={320} required />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="submit" className="button button-dark button-small" disabled={busy}>
        {busy ? "Publishing review..." : "Submit verified review"}
      </button>
    </form>
  );
}

function ServiceCard({
  order,
  bill,
  alreadyReviewed,
  existingTicket,
  slots,
  onUpdated,
}: {
  order: Booking;
  bill?: BillRecord;
  alreadyReviewed: boolean;
  existingTicket?: RewashTicket;
  slots: { id: string; label: string; active: boolean }[];
  onUpdated: () => void;
}) {
  const [showReschedule, setShowReschedule] = useState(false);
  const [newDate, setNewDate] = useState(order.date);
  const [newSlot, setNewSlot] = useState(order.slot);
  const [showTicket, setShowTicket] = useState(false);
  const [issueText, setIssueText] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState("");

  const isOnline = order.paymentMethod === "upi" || order.billType === "online" || bill?.billType === "online";
  const isPaid = bill?.paymentStatus === "paid" || order.payment === "upi" || order.payment === "cash" || order.paymentStatus === "paid";
  const billNo = bill?.billNo || order.billNo || "";
  const addons = order.addons || [];
  const isWaiting = order.status === "waiting";
  const canModify = !["completed", "cancelled", "in-service"].includes(order.status);

  async function handleReschedule(e: FormEvent) {
    e.preventDefault();
    setActionBusy(true);
    const res = await rescheduleBooking(order.id, newDate, newSlot);
    setActionBusy(false);
    if (!res.ok) { setActionMsg(res.error || "Could not reschedule."); return; }
    setShowReschedule(false);
    setActionMsg("Booking rescheduled!");
    onUpdated();
  }

  async function handleCancel() {
    setActionBusy(true);
    const res = await cancelBooking(order.id, "Cancelled by customer from My Services");
    setActionBusy(false);
    if (!res.ok) { setActionMsg(res.error || "Could not cancel."); return; }
    onUpdated();
  }

  async function handleTicket(e: FormEvent) {
    e.preventDefault();
    setActionBusy(true);
    const res = await submitRewashTicket(order.id, issueText.trim());
    setActionBusy(false);
    if (!res.ok) { setActionMsg(res.error || "Could not submit ticket."); return; }
    setShowTicket(false);
    setIssueText("");
    setActionMsg("Re-wash / issue ticket sent to Admin!");
    onUpdated();
  }

  const waText = encodeURIComponent(
    `CarWashMan Booking ${order.id}\n${order.packageName} (${order.vehicle})\nDate: ${dayLabel(order.date)}, ${order.slot}\nTotal: ${formatRupees(order.estimate)}`
  );

  return (
    <article className="paper-card my-service-card">
      <div className="track-heading">
        <div>
          <div className="service-badge-row">
            <span className="subtle">{order.id}</span>
            {isOnline ? (
              <span className="bill-type-pill bill-online"><QrCode size={13} aria-hidden="true" /> Online UPI {billNo ? `· ${billNo}` : ""}</span>
            ) : billNo ? (
              <span className="bill-type-pill bill-offline"><Banknote size={13} aria-hidden="true" /> Offline Receipt · {billNo}</span>
            ) : (
              <span className="bill-type-pill bill-offline"><Clock size={13} aria-hidden="true" /> Cash on Service · Bill Pending</span>
            )}
            {order.startOtp && canModify && (
              <span className="start-otp-pill"><KeyRound size={13} aria-hidden="true" /> Start OTP: <strong>{order.startOtp}</strong></span>
            )}
          </div>
          <h3>{order.packageName} · {order.vehicle}{order.vehicleNumber ? ` (${order.vehicleNumber})` : ""}</h3>
          <p className="summary-detail"><CalendarDays size={16} aria-hidden="true" /> Visit: {dayLabel(order.date)} · {order.slot}</p>
          <p className="summary-detail"><MapPin size={16} aria-hidden="true" /> {order.address}, {order.pin}</p>
          {order.staffAccepted && order.staffName ? (
            <p className="summary-detail">
              <UserCheck size={16} aria-hidden="true" /> Technician: <strong>{order.staffName}</strong>
              {order.staffPhone && (
                <>
                  {" · "}
                  <a className="text-link" href={`tel:+91${order.staffPhone}`} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <Phone size={13} aria-hidden="true" /> +91 {order.staffPhone} (Call)
                  </a>
                </>
              )}
            </p>
          ) : isWaiting ? (
            <p className="summary-detail" style={{ color: "var(--warn)" }}><AlertTriangle size={16} aria-hidden="true" /> Waiting List — awaiting available staff in {order.pin}</p>
          ) : !["completed", "cancelled"].includes(order.status) ? (
            <p className="summary-detail" style={{ color: "var(--warn)" }}><Clock size={15} aria-hidden="true" /> Sent to area staff &amp; Admin — awaiting acceptance</p>
          ) : null}
          <p className="subtle" style={{ fontSize: "0.84rem", marginTop: "0.3rem" }}>Booked on: {formatDateTime(order.created)}</p>

          {addons.length > 0 && (
            <div className="service-addons-tags">
              {addons.map((addon) => (
                <span key={addon.id} className="addon-chip">+ {addon.name} ({formatRupees(addon.price)})</span>
              ))}
            </div>
          )}

          <p className="payment-meta-line">
            <strong>Payment:</strong>{" "}
            {isOnline
              ? `Paid Online via UPI${order.upiRef ? ` (Ref: ${order.upiRef})` : ""}`
              : isPaid
              ? `Cash Collected (Paid)${order.collectedBy ? ` by ${order.collectedBy}` : ""}`
              : "Cash on Service — Bill unlocks once technician collects cash"}
            {order.refundStatus && (
              <span className="status status-waiting" style={{ marginLeft: 8 }}>
                {order.refundStatus === "refunded" ? "Refund Completed" : "Refund Requested"}
              </span>
            )}
          </p>
        </div>

        <div className="my-service-right">
          <span className={"status status-" + order.status}>{statusNames[order.status]}</span>
          <strong>{formatRupees(order.estimate)}</strong>
          <div className="my-service-btn-stack">
            <Link className="button button-outline button-small" href={"/track/?ref=" + order.id}>
              <Navigation size={14} aria-hidden="true" /> Track visit
            </Link>
            {billNo && (
              <a className="button button-dark button-small" href={getBillPdfUrl(billNo, "customer")}>
                <Download size={14} aria-hidden="true" /> PDF Bill
              </a>
            )}
            <a className="button button-outline button-small" href={"https://wa.me/?text=" + waText} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={14} aria-hidden="true" /> WhatsApp
            </a>
            {canModify && (
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
                <button type="button" className="button button-outline button-small" onClick={() => setShowReschedule((v) => !v)}>
                  Reschedule
                </button>
                <button type="button" className="button button-outline button-small" disabled={actionBusy} onClick={() => void handleCancel()}>
                  <XCircle size={14} aria-hidden="true" /> Cancel
                </button>
              </div>
            )}
            {order.status === "completed" && !existingTicket && (
              <button type="button" className="text-link plain-link" onClick={() => setShowTicket((v) => !v)}>
                <Flag size={13} aria-hidden="true" style={{ display: "inline", marginRight: 4 }} /> Request Free Re-Wash / Issue
              </button>
            )}
          </div>
        </div>
      </div>

      {actionMsg && <p className="form-success" style={{ marginTop: "0.65rem" }}>{actionMsg}</p>}

      {showReschedule && (
        <form className="inline-subform" onSubmit={handleReschedule}>
          <label>New date<input type="date" min={localDay()} max={localDay(14)} value={newDate} onChange={(e) => setNewDate(e.target.value)} required /></label>
          <label>New time window
            <select value={newSlot} onChange={(e) => setNewSlot(e.target.value)}>
              {slots.filter((s) => s.active).map((s) => <option key={s.id} value={s.label}>{s.label}</option>)}
            </select>
          </label>
          <button type="submit" className="button button-dark button-small" disabled={actionBusy}>Save new time</button>
        </form>
      )}

      {showTicket && (
        <form className="inline-subform" onSubmit={handleTicket}>
          <label style={{ flex: 1 }}>
            Describe the wash quality issue (24-hr re-wash guarantee)
            <input value={issueText} onChange={(e) => setIssueText(e.target.value)} placeholder="e.g. Missed spots on alloy wheels..." minLength={6} maxLength={300} required />
          </label>
          <button type="submit" className="button button-dark button-small" disabled={actionBusy}>Submit ticket</button>
        </form>
      )}

      {existingTicket && (
        <p className="waiting-banner" style={{ marginTop: "0.75rem" }}>
          <Flag size={15} aria-hidden="true" /> Re-Wash Ticket <strong>{existingTicket.id}</strong> ({existingTicket.status}): {existingTicket.issue}
        </p>
      )}

      {order.checklist && order.checklist.length > 0 && (
              <div className="track-addons-box" style={{ marginTop: "0.75rem" }}>
                <h4 style={{ margin: "0 0 0.4rem", fontSize: "0.86rem" }}>
                  5-Point Wash Quality Checklist ({order.checklist.filter((c) => c.done).length}/{order.checklist.length})
                </h4>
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
        alreadyReviewed ? (
          <p className="form-success" style={{ marginTop: "1rem" }}>
            <CheckCircle2 size={16} aria-hidden="true" /> Thank you! Your verified review for this service is live on CarWashMan.
          </p>
        ) : (
          <PostServiceReviewForm booking={order} onSubmitted={onUpdated} />
        )
      )}
    </article>
  );
}

export function MyServicesDashboard() {
  const params = useSearchParams();
  const bookedRef = params.get("booked") ?? "";
  const billRef = params.get("bill") ?? "";
  const isWaitingParam = params.get("waiting") === "1";
  const { slots } = useDemoStore();
  const ready = useClientReady();
  const auth = useAuthSession();

  const [tab, setTab] = useState<"bookings" | "garage" | "plans">("bookings");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [demoOtp, setDemoOtp] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  // Garage form states
  const [vehLabel, setVehLabel] = useState("");
  const [vehType, setVehType] = useState("hatchback");
  const [vehReg, setVehReg] = useState("");
  const [adrLabel, setAdrLabel] = useState("");
  const [adrPin, setAdrPin] = useState("");
  const [adrText, setAdrText] = useState("");
  const [adrNotes, setAdrNotes] = useState("");
  const [subNotice, setSubNotice] = useState("");

  const [data, setData] = useState<MyServicesPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [reviewModalBooking, setReviewModalBooking] = useState<Booking | null>(null);
  const [dismissedReviewIds, setDismissedReviewIds] = useState<string[]>([]);

  const loadMyServices = useCallback(async () => {
    if (!auth?.token) {
      setData(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/my-services", {
        headers: { Authorization: "Bearer " + auth.token },
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as MyServicesPayload;
        setData(json);
      } else if (res.status === 401) {
        await logoutUser();
        setData(null);
      }
    } finally {
      setLoading(false);
    }
  }, [auth]);

  useEffect(() => {
    void loadMyServices();
  }, [loadMyServices]);

  useEffect(() => {
    if (!data?.bookings?.length) return;
    const reviewedSet = new Set(data.reviewedBookingIds || []);
    const unreviewedCompleted = data.bookings.find(
      (b) => b.status === "completed" && !reviewedSet.has(b.id) && !dismissedReviewIds.includes(b.id)
    );
    if (unreviewedCompleted && !reviewModalBooking) {
      setReviewModalBooking(unreviewedCompleted);
    }
  }, [data, dismissedReviewIds, reviewModalBooking]);

  async function handleSendOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    if (name.trim().length < 2 || !/^[6-9]\d{9}$/.test(phone)) {
      setAuthError("Enter your name and a valid 10-digit Indian mobile number.");
      return;
    }
    setAuthBusy(true);
    const res = await sendPhoneOtp(name.trim(), phone);
    setAuthBusy(false);
    if (!res.ok) { setAuthError(res.error || "Could not send OTP."); return; }
    setOtpSent(true);
    setDemoOtp(res.demoOtp || "");
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    const res = await verifyPhoneOtp(name.trim(), phone, otpInput.trim());
    setAuthBusy(false);
    if (!res.ok) { setAuthError(res.error || "Invalid OTP."); return; }
    setOtpSent(false);
    setOtpInput("");
    setDemoOtp("");
  }

  async function handleAddVehicle(e: FormEvent) {
    e.preventDefault();
    const res = await addGarageItem({ kind: "vehicle", vehicleId: vehType, label: vehLabel, regNumber: vehReg });
    if (res.ok) {
      setVehLabel("");
      setVehReg("");
      await loadMyServices();
    }
  }

  async function handleAddAddress(e: FormEvent) {
    e.preventDefault();
    const res = await addGarageItem({ kind: "address", label: adrLabel, pin: adrPin, address: adrText, notes: adrNotes });
    if (res.ok) {
      setAdrLabel("");
      setAdrPin("");
      setAdrText("");
      setAdrNotes("");
      await loadMyServices();
    }
  }

  async function handleSubscribe(plan: WashPlan) {
    setSubNotice("");
    const res = await subscribeToPlan(plan.id, "UPI-SUB-" + Date.now().toString().slice(-6));
    if (res.ok) {
      setSubNotice(`Activated ${plan.name}! You now have ${plan.washesTotal} wash credits ready to use on /book/.`);
      await loadMyServices();
    }
  }

  if (!ready) {
    return (
      <div className="my-services-wrap">
        <div className="paper-card table-empty"><p>Loading your services...</p></div>
      </div>
    );
  }

  if (!auth?.user) {
    return (
      <div className="paper-card my-services-auth" data-reveal>
        <div className="otp-panel-head">
          <span className="service-emblem"><KeyRound size={22} aria-hidden="true" /></span>
          <div>
            <h2>Verify your phone to open My Services, Garage &amp; Plans</h2>
            <p className="subtle">View your bookings, Wash Start OTP, Before/After photos, PDF bills, saved vehicles, and monthly plans.</p>
          </div>
        </div>

        {!otpSent ? (
          <form className="form-group" onSubmit={handleSendOtp}>
            <div className="form-row">
              <label>Full name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" minLength={2} maxLength={80} required /></label>
              <label>Mobile number
                <div className="phone-field"><span>+91</span><input type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="10-digit number" required /></div>
              </label>
            </div>
            {authError && <p className="form-error" role="alert">{authError}</p>}
            <div className="my-services-auth-actions">
              <button type="submit" className="button button-dark" disabled={authBusy}>{authBusy ? "Sending OTP..." : "Send OTP"}</button>
              <button type="button" className="text-link plain-link" onClick={() => { setName("Ananya Sen"); setPhone("9830012345"); }}>Fill sample customer (Ananya Sen)</button>
            </div>
          </form>
        ) : (
          <form className="form-group" onSubmit={handleVerifyOtp}>
            <p>Enter the 6-digit OTP sent to <strong>+91 {phone}</strong>.</p>
            {demoOtp && <p className="otp-demo-hint">Test mode OTP: <strong>{demoOtp}</strong></p>}
            <label>6-digit OTP<input type="text" inputMode="numeric" maxLength={6} value={otpInput} onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Enter 6-digit OTP" required /></label>
            {authError && <p className="form-error" role="alert">{authError}</p>}
            <div className="my-services-auth-actions">
              <button type="submit" className="button button-dark" disabled={authBusy}>{authBusy ? "Verifying..." : "Verify & open My Services"}</button>
              <button type="button" className="button button-outline button-small" onClick={() => setOtpSent(false)}>Edit number</button>
            </div>
          </form>
        )}
      </div>
    );
  }

  const currentBookings = (data?.bookings ?? []).filter((b) => !["completed", "cancelled"].includes(b.status));
  const pastBookings = (data?.bookings ?? []).filter((b) => ["completed", "cancelled"].includes(b.status));
  const findBill = (order: Booking) => (data?.bills ?? []).find((bill) => bill.bookingId === order.id || (order.billNo && bill.billNo === order.billNo));
  const findTicket = (bookingId: string) => (data?.tickets ?? []).find((t) => t.bookingId === bookingId);

  return (
    <div className="my-services-wrap">
      {bookedRef && (
        <div className={isWaitingParam ? "waiting-banner" : "form-success"} role="status" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
            {isWaitingParam ? <AlertTriangle size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
            {isWaitingParam
              ? <>Booking <strong>{bookedRef}</strong> placed on <strong>Waiting List</strong> (no staff currently free in your area).</>
              : <>Wash booked! Reference <strong>{bookedRef}</strong>{billRef ? ` · Online Bill ${billRef} ready` : " · Cash receipt will generate after payment"}.</>}
          </span>
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            {billRef && <a className="text-link" href={getBillPdfUrl(billRef, "customer")}>Download PDF Bill</a>}
            <Link className="text-link" href={"/track/?ref=" + encodeURIComponent(bookedRef)}>Track now</Link>
          </div>
        </div>
      )}

      <div className="paper-card my-services-banner" data-reveal>
        <div>
          <span className="studio-kicker"><ShieldCheck size={17} aria-hidden="true" /> Verified account · +91 {auth.user.phone}</span>
          <h2>Welcome back, {auth.user.name}</h2>
          <p className="subtle">Track washes, reschedule or cancel, manage My Garage, and activate Monthly Wash Plans.</p>
        </div>
        <div className="my-services-banner-actions">
          <Link href="/book/" className="button button-dark button-small">Book a wash</Link>
          <button type="button" className="button button-outline button-small" onClick={() => void logoutUser()}>
            <LogOut size={15} aria-hidden="true" /> Sign out
          </button>
        </div>
      </div>

      <div className="staff-auth-tabs" role="tablist" aria-label="My Services sections">
        <button type="button" role="tab" aria-selected={tab === "bookings"} className={"button button-small " + (tab === "bookings" ? "button-dark" : "button-outline")} onClick={() => setTab("bookings")}>
          <ClipboardList size={15} aria-hidden="true" /> My Bookings ({data?.stats.total ?? 0})
        </button>
        <button type="button" role="tab" aria-selected={tab === "garage"} className={"button button-small " + (tab === "garage" ? "button-dark" : "button-outline")} onClick={() => setTab("garage")}>
          <CarFront size={15} aria-hidden="true" /> My Garage ({(data?.garage?.vehicles.length ?? 0) + (data?.garage?.addresses.length ?? 0)})
        </button>
        <button type="button" role="tab" aria-selected={tab === "plans"} className={"button button-small " + (tab === "plans" ? "button-dark" : "button-outline")} onClick={() => setTab("plans")}>
          <Ticket size={15} aria-hidden="true" /> Monthly Wash Plans ({data?.subscriptions?.length ?? 0})
        </button>
      </div>

      {tab === "bookings" && (
        loading && !data ? (
          <div className="paper-card table-empty"><p>Loading your services...</p></div>
        ) : !data?.bookings.length ? (
          <div className="paper-card table-empty" data-reveal>
            <CarFront size={34} aria-hidden="true" />
            <h3>No wash services yet</h3>
            <p>Book your first doorstep car, bike or three-wheeler wash and track it here.</p>
            <Link href="/book/" className="button button-dark" style={{ marginTop: "1rem" }}>Book your first wash</Link>
          </div>
        ) : (
          <>
            {currentBookings.length > 0 && (
              <section className="my-services-group">
                <h3 className="small-heading">Current booking{currentBookings.length > 1 ? "s" : ""}</h3>
                <div className="my-services-list">
                  {currentBookings.map((order) => (
                    <ServiceCard key={order.id} order={order} bill={findBill(order)} alreadyReviewed={data.reviewedBookingIds.includes(order.id)} existingTicket={findTicket(order.id)} slots={slots} onUpdated={() => void loadMyServices()} />
                  ))}
                </div>
              </section>
            )}
            {pastBookings.length > 0 && (
              <section className="my-services-group">
                <h3 className="small-heading" style={{ marginTop: "0.8rem" }}>Past service history</h3>
                <div className="my-services-list">
                  {pastBookings.map((order) => (
                    <ServiceCard key={order.id} order={order} bill={findBill(order)} alreadyReviewed={data.reviewedBookingIds.includes(order.id)} existingTicket={findTicket(order.id)} slots={slots} onUpdated={() => void loadMyServices()} />
                  ))}
                </div>
              </section>
            )}
                {reviewModalBooking && (
        <ReviewPopupModal
          booking={reviewModalBooking}
          onClose={() => {
            setDismissedReviewIds((prev) => [...prev, reviewModalBooking.id]);
            setReviewModalBooking(null);
          }}
          onSubmitted={() => {
            void loadMyServices();
          }}
        />
      )}
    </>
        )
      )}

      {tab === "garage" && (
        <div className="admin-settings-grid">
          <section className="paper-card admin-settings">
            <h3>Saved Vehicles (1-Click Booking)</h3>
            <ul className="setting-list">
              {(data?.garage?.vehicles || []).map((v) => (
                <li key={v.id}>
                  <div><strong>{v.label}</strong><span>{v.vehicleId} {v.regNumber ? `· ${v.regNumber}` : ""}</span></div>
                  <button type="button" className="icon-button setting-remove" onClick={async () => { await deleteGarageItem(v.id); await loadMyServices(); }}><Trash2 size={15} /></button>
                </li>
              ))}
            </ul>
            <form className="form-group" onSubmit={handleAddVehicle} style={{ marginTop: "1rem" }}>
              <label>Vehicle type<select value={vehType} onChange={(e) => setVehType(e.target.value)}>{vehicleTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
              <div className="form-row">
                <label>Model / color<input value={vehLabel} onChange={(e) => setVehLabel(e.target.value)} placeholder="e.g. Honda City (Silver)" required /></label>
                <label>Reg. number<input value={vehReg} onChange={(e) => setVehReg(e.target.value.toUpperCase())} placeholder="e.g. WB 02 CD 1234" /></label>
              </div>
              <button type="submit" className="button button-dark button-small"><Plus size={14} aria-hidden="true" /> Save vehicle</button>
            </form>
          </section>

          <section className="paper-card admin-settings">
            <h3>Saved Parking Addresses</h3>
            <ul className="setting-list">
              {(data?.garage?.addresses || []).map((a) => (
                <li key={a.id}>
                  <div><strong>{a.label} ({a.pin})</strong><span>{a.address}</span></div>
                  <button type="button" className="icon-button setting-remove" onClick={async () => { await deleteGarageItem(a.id); await loadMyServices(); }}><Trash2 size={15} /></button>
                </li>
              ))}
            </ul>
            <form className="form-group" onSubmit={handleAddAddress} style={{ marginTop: "1rem" }}>
              <div className="form-row">
                <label>Label<input value={adrLabel} onChange={(e) => setAdrLabel(e.target.value)} placeholder="Home / Office" required /></label>
                <label>PIN code<input value={adrPin} onChange={(e) => setAdrPin(e.target.value.replace(/\D/g, "").slice(0, 6))} pattern="[0-9]{6}" maxLength={6} placeholder="700019" required /></label>
              </div>
              <label>Full address<input value={adrText} onChange={(e) => setAdrText(e.target.value)} placeholder="Apartment, street, parking bay" required /></label>
              <label>Gate notes <span className="optional">optional</span><input value={adrNotes} onChange={(e) => setAdrNotes(e.target.value)} placeholder="Basement slot / security gate" /></label>
              <button type="submit" className="button button-dark button-small"><Plus size={14} aria-hidden="true" /> Save address</button>
            </form>
          </section>
        </div>
      )}

      {tab === "plans" && (
        <div style={{ display: "grid", gap: "1.2rem" }}>
          {subNotice && <p className="form-success"><CheckCircle2 size={16} aria-hidden="true" /> {subNotice}</p>}
          {(data?.subscriptions?.length ?? 0) > 0 && (
            <section className="paper-card" style={{ padding: "1.3rem" }}>
              <h3>Your Active Monthly Wash Plans</h3>
              <div className="addons-picker-grid" style={{ marginTop: "0.75rem" }}>
                {data!.subscriptions!.map((sub) => (
                  <div key={sub.id} className="addon-pick-card selected">
                    <div className="addon-pick-info">
                      <strong>{sub.planName}</strong>
                      <span className="addon-pick-price">{sub.washesRemaining} / {sub.washesTotal} washes remaining</span>
                      <p>Valid till {dayLabel(sub.expiresAt.slice(0, 10))} · Use directly on /book/</p>
                    </div>
                    <Link href="/book/" className="button button-dark button-small">Book using credit</Link>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="paper-card" style={{ padding: "1.3rem" }}>
            <h3>Available Monthly Wash Subscriptions</h3>
            <p className="subtle" style={{ marginBottom: "0.9rem" }}>Save up to 30% with monthly wash packs — apply credits with 1 click on the booking page.</p>
            <div className="addons-picker-grid">
              {(data?.plans || []).map((plan) => (
                <div key={plan.id} className="addon-pick-card">
                  <div className="addon-pick-info">
                    <strong>{plan.name}</strong>
                    <span className="addon-pick-price">{formatRupees(plan.price)} / {plan.validityDays} days</span>
                    <p>{plan.detail}</p>
                  </div>
                  <button type="button" className="button button-lime button-small" onClick={() => void handleSubscribe(plan)}>
                    Activate Plan
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
