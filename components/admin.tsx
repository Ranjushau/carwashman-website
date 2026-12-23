"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Banknote, CalendarDays, CarFront, Check, ClipboardList, Coins, Download, ExternalLink, Eye, EyeOff, FileText, Flag, Grid2X2, ListFilter, Lock, LogOut, Mail, MapPin, Power, QrCode, Scale, Search, Settings2, ShieldCheck, Sparkles, Star, Tag, Trash2, UserCheck, UsersRound, X } from "lucide-react";
import { Brand } from "@/components/site-shell";
import { ThemeToggle } from "@/components/theme-toggle";
import { RevealText } from "@/components/reveal-text";
import { dayLabel, formatRupees, nextVisitStatus, packages, statusNames, type Payment, type Status } from "@/lib/catalog";
import {
  addAddon,
  addReview,
  addStaff,
  approveRefund,
  changeAdminPassword,
  getBillPdfUrl,
  getAdminExportCsvUrl,
  assignStaff,
  collectCashPayment,
  createCoupon,
  deleteCoupon,
  loginAdmin,
  logoutAdmin,
  refreshBackendState,
  removeAddon,
  removeArea,
  removeContactMessage,
  removeReview,
  removeStaff,
  resolveRewashTicket,
  setArea,
  setBookingStatus,
  setPayment,
  setRate,
  setSlot,
  setStaffApproval,
  setStaffAvailability,
  settleStaffAccount,
  toggleCoupon,
  toggleMessageResolved,
  toggleReviewVisibility,
  updateBusinessProfile,
  useAdminToken,
  useClientReady,
  useDemoStore,
  type Booking,
} from "@/lib/demo-store";

const tabs = [
  { id: "overview", label: "Overview", icon: Grid2X2 },
  { id: "bookings", label: "Bookings", icon: ClipboardList },
  { id: "staff", label: "Staff & Cash", icon: UsersRound },
  { id: "bills", label: "Bills / PDF", icon: FileText },
  { id: "customers", label: "Customers", icon: UserCheck },
  { id: "reviews", label: "Reviews", icon: Star },
  { id: "messages", label: "Messages", icon: Mail },
  { id: "pricing", label: "Pricing", icon: Settings2 },
  { id: "addons", label: "Extra polish", icon: Sparkles },
  { id: "coupons", label: "Coupons", icon: Tag },
  { id: "support", label: "Refunds & Tickets", icon: Flag },
  { id: "areas", label: "Areas & slots", icon: MapPin },
  { id: "payments", label: "Payments", icon: Coins },
  { id: "legal", label: "Legal & info", icon: Scale },
  { id: "audit", label: "Security & Audit", icon: ShieldCheck },
] as const;
type Tab = (typeof tabs)[number]["id"];
const visitActions: Partial<Record<Status, string>> = {
  confirmed: "Confirm visit",
  "on-the-way": "Mark team on the way",
  "in-service": "Start on-site wash",
  completed: "Complete wash",
};

const legalPages = [
  { href: "/privacy-policy/", title: "Privacy Policy", summary: "Data collection, storage, and customer privacy rules." },
  { href: "/terms-and-conditions/", title: "Terms & Conditions", summary: "Booking rules, vehicle inspection, and payment terms." },
  { href: "/refund-policy/", title: "Refund & Cancellation Policy", summary: "2-hour free cancellation window and re-wash guarantee." },
  { href: "/disclaimer/", title: "Disclaimer", summary: "Service estimates, 3D visuals, and pre-existing wear notice." },
  { href: "/cookie-policy/", title: "Cookie Policy", summary: "Theme preference and browser local storage notice." },
  { href: "/contact/", title: "Contact Us Page", summary: "Customer inquiry form connected to Admin Messages." },
];

function StatusPill({ status }: { status: Status }) {
  return <span className={"status status-" + status}>{statusNames[status]}</span>;
}

function BookingRows({ orders, onOpen }: { orders: Booking[]; onOpen: (id: string) => void }) {
  if (!orders.length) return <div className="table-empty"><ClipboardList size={32} /><h3>No bookings found</h3><p>Change your filters to see more requests.</p></div>;
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Bookings table">
      <table className="admin-table">
        <thead><tr><th scope="col">Booking</th><th scope="col">Customer</th><th scope="col">Staff</th><th scope="col">Appointment</th><th scope="col">Status</th><th scope="col">Total</th></tr></thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id}>
              <th scope="row"><button type="button" className="table-open" onClick={() => onOpen(order.id)}>{order.id}</button><span className="table-detail">{order.packageName}{order.vehicle && " · " + order.vehicle}</span></th>
              <td>{order.customer}<span className="table-detail">{order.pin}</span></td>
              <td>{order.staffName || (order.status === "waiting" ? "Waiting list" : "Unassigned")}</td>
              <td>{dayLabel(order.date)}<span className="table-detail">{order.slot}</span></td>
              <td><StatusPill status={order.status} /></td>
              <td>{formatRupees(order.estimate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PaymentSelect({ order }: { order: Booking }) {
  return (
    <select aria-label={"Payment for " + order.id} value={order.payment} disabled={order.status === "cancelled"} onChange={(event) => setPayment(order.id, event.target.value as Payment)}>
      <option value="unpaid">Unpaid</option><option value="cash">Paid by cash</option><option value="upi">Paid by UPI</option>
    </select>
  );
}

function OrderDialog({ order, onClose }: { order: Booking; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { staff } = useDemoStore();
  const next = nextVisitStatus(order.status);
  const finished = order.status === "cancelled" || order.status === "completed";

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  return (
    <dialog ref={ref} className="order-dialog" onCancel={(event) => { event.preventDefault(); onClose(); }} aria-labelledby="order-title"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="order-dialog-body">
        <header className="dialog-head"><div><p className="subtle">{order.id}</p><h2 id="order-title">{order.packageName}</h2></div><button type="button" className="icon-button" aria-label="Close booking" onClick={onClose}><X size={23} /></button></header>
        <StatusPill status={order.status} />
        <dl className="detail-list">
          <div><dt>Customer</dt><dd>{order.customer}</dd></div>
          <div><dt>Mobile</dt><dd>+91 {order.phone}</dd></div>
          <div><dt>Appointment</dt><dd>{dayLabel(order.date)} · {order.slot}</dd></div>
          <div><dt>Parking address</dt><dd>{order.address}, {order.pin}</dd></div>
          <div><dt>Vehicle</dt><dd>{order.vehicle || "—"}{order.vehicleNumber ? ` (${order.vehicleNumber})` : ""}</dd></div>
          <div><dt>Estimate</dt><dd>{formatRupees(order.estimate)}</dd></div>
          {order.addons && order.addons.length > 0 && (
            <div><dt>Extra services</dt><dd>{order.addons.map((a) => `${a.name} (${formatRupees(a.price)})`).join(", ")}</dd></div>
          )}
          <div><dt>Staff acceptance</dt><dd>{order.staffAccepted ? `Accepted by ${order.staffName || "Technician"}` : "Pending Staff / Admin Acceptance"}</dd></div>
          {order.collectedBy && <div><dt>Payment collected by</dt><dd>{order.collectedBy} (Paid)</dd></div>}
          {order.notes && <div><dt>Access instructions</dt><dd>{order.notes}</dd></div>}
        </dl>
        <div className="waiting-banner" style={{ margin: "0.75rem 0" }}>
          <ShieldCheck size={16} aria-hidden="true" />
          <span><strong>Admin Live Monitor (View-Only):</strong> Staff technician manages service acceptance, wash completion, proof photos, and COD payment collection.</span>
        </div>
        <div className="dialog-actions">
          {order.billNo && <a className="button button-dark button-small" href={getBillPdfUrl(order.billNo, "admin")}><Download size={14} aria-hidden="true" /> Download PDF Bill</a>}
          <Link className="text-link" href={"/track/?ref=" + order.id}>Open customer tracking</Link>
        </div>
        {order.checklist && order.checklist.length > 0 && (
          <div className="track-addons-box" style={{ marginTop: "0.75rem" }}>
            <h4 style={{ margin: "0 0 0.4rem", fontSize: "0.86rem" }}>
              5-Point Technician SOP ({order.checklist.filter((c) => c.done).length}/{order.checklist.length})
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
        {(order.beforePhoto || order.afterPhoto) && (<div className="before-after-box" style={{ marginBottom: "0.9rem" }}><h4 style={{ margin: "0 0 0.5rem", fontSize: "0.88rem" }}>Wash Completion Proof Photos (Admin-Only · Hidden from Customer)</h4><div className="before-after-grid">{order.beforePhoto && <figure><img src={order.beforePhoto} alt="Before" /><figcaption>Before Wash</figcaption></figure>}{order.afterPhoto && <figure><img src={order.afterPhoto} alt="After" /><figcaption>After Wash (Done Proof)</figcaption></figure>}</div></div>)}
        <div className="track-log"><h3>History</h3><ul>{[...order.events].reverse().map((entry, i) => <li key={entry.at + i}>{entry.text}<time dateTime={entry.at}>{new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(entry.at))}</time></li>)}</ul></div>
      </div>
    </dialog>
  );
}

function BookingFilters({ onOpen }: { onOpen: (id: string) => void }) {
  const { bookings } = useDemoStore();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [date, setDate] = useState("");
  const term = query.trim().toLowerCase();
  const orders = bookings.filter((item) =>
    (filter === "all" || filter === item.status) &&
    (!date || date === item.date) &&
    (!term || [item.id, item.customer, item.phone, item.vehicle ?? "", item.staffName ?? ""].some((value) => value.toLowerCase().includes(term)))
  );
  return (
    <div className="admin-card" data-reveal>
      <div className="filter-row">
        <label className="admin-search"><Search size={20} aria-hidden="true" /><input aria-label="Search visits by reference, customer or vehicle" placeholder="Search reference, customer, staff or vehicle" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <label><span className="sr-only">Filter by status</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All statuses</option>{Object.entries(statusNames).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        <input aria-label="Filter by appointment date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </div>
      <BookingRows orders={orders} onOpen={onOpen} />
    </div>
  );
}

function VerifiedCustomers() {
  const { users } = useDemoStore();
  return (
    <section className="admin-card" data-reveal>
      <div className="admin-card-title">
        <h2>Verified customers ({users.length})</h2>
        <span className="admin-mode">Synced with backend DB</span>
      </div>
      {!users.length ? (
        <div className="table-empty"><UserCheck size={30} /><h3>No verified customers yet</h3><p>Customers who verify their phone via OTP will appear here.</p></div>
      ) : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Verified customers table">
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Customer</th>
                <th scope="col">Phone</th>
                <th scope="col">Status</th>
                <th scope="col">Total services</th>
                <th scope="col">Completed</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <th scope="row">{user.name}</th>
                  <td>+91 {user.phone}</td>
                  <td><span className="status status-completed"><ShieldCheck size={13} aria-hidden="true" style={{ marginRight: 4 }} /> Verified</span></td>
                  <td><strong>{user.totalServices ?? 0}</strong></td>
                  <td>{user.completedServices ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ReviewsManager() {
  const { reviews } = useDemoStore();
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [rating, setRating] = useState(5);
  const [quote, setQuote] = useState("");
  const [added, setAdded] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!addReview({ name, area, rating, quote })) return;
    setName("");
    setArea("");
    setRating(5);
    setQuote("");
    setAdded(true);
    setTimeout(() => setAdded(false), 3000);
  }

  return (
    <div className="admin-settings-grid" data-stagger>
      <section className="admin-card admin-settings">
        <div className="admin-section-head">
          <h2>Customer reviews ({reviews.length})</h2>
          <Link className="text-link" href="/#reviews">View live</Link>
        </div>
        <p>Toggle visibility to show or hide any review on the live website immediately.</p>
        {!reviews.length ? (
          <div className="table-empty"><Star size={28} /><h3>No reviews yet</h3><p>Add a review on the right or submit one on the homepage.</p></div>
        ) : (
          <ul className="setting-list admin-review-list">
            {reviews.map((review) => (
              <li key={review.id} className="admin-review-item">
                <div className="admin-review-copy">
                  <div className="admin-review-top">
                    <strong>{review.name}</strong>
                    <span className="admin-stars" aria-label={`${review.rating} out of 5 stars`}>
                      {Array.from({ length: review.rating }, (_, i) => <Star key={i} size={13} fill="currentColor" aria-hidden="true" />)}
                    </span>
                  </div>
                  <span>{review.area}</span>
                  <p className="admin-review-quote">“{review.quote}”</p>
                </div>
                <div className="setting-actions">
                  <button
                    type="button"
                    className={"button button-small " + (review.visible ? "button-lightgreen" : "button-outline")}
                    aria-pressed={review.visible}
                    onClick={() => toggleReviewVisibility(review.id)}
                  >
                    {review.visible ? <><Eye size={15} aria-hidden="true" /> Live</> : <><EyeOff size={15} aria-hidden="true" /> Hidden</>}
                  </button>
                  <button type="button" className="icon-button setting-remove" aria-label={"Delete review by " + review.name} onClick={() => removeReview(review.id)}>
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="admin-card admin-settings">
        <h2>Publish a live review</h2>
        <p>Reviews added here appear directly in the homepage Reviews section.</p>
        <form className="form-group" onSubmit={submit}>
          <label>Customer name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Arnab Ghosh" maxLength={60} required /></label>
          <label>Area &amp; vehicle<input value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g. Salt Lake · SUV" maxLength={60} required /></label>
          <label>
            Rating
            <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
              <option value={5}>5 Stars — Excellent</option>
              <option value={4}>4 Stars — Very good</option>
              <option value={3}>3 Stars — Good</option>
              <option value={2}>2 Stars — Fair</option>
              <option value={1}>1 Star — Needs work</option>
            </select>
          </label>
          <label>Review text<textarea rows={3} value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="Write customer feedback..." maxLength={320} required /></label>
          {added && <p className="form-success"><Check size={16} aria-hidden="true" /> Review published live on the website.</p>}
          <button className="button button-dark" type="submit">Publish review live</button>
        </form>
      </section>
    </div>
  );
}

function ContactMessages() {
  const { messages } = useDemoStore();
  return (
    <section className="admin-card admin-settings" data-reveal>
      <div className="admin-section-head">
        <h2>Contact inquiries ({messages.length})</h2>
        <Link className="text-link" href="/contact/">Open Contact page</Link>
      </div>
      <p>Messages submitted from the website Contact Us form appear here in real time.</p>
      {!messages.length ? (
        <div className="table-empty"><Mail size={30} /><h3>No messages yet</h3><p>Customer inquiries from /contact/ will show up here.</p></div>
      ) : (
        <ul className="setting-list admin-review-list">
          {messages.map((msg) => (
            <li key={msg.id} className="admin-review-item">
              <div className="admin-review-copy">
                <div className="admin-review-top">
                  <strong>{msg.name}</strong>
                  <span className={"status " + (msg.resolved ? "status-completed" : "status-requested")}>{msg.resolved ? "Resolved" : "Open"}</span>
                </div>
                <span>{msg.topic} · {msg.contact}</span>
                <p className="admin-review-quote">{msg.message}</p>
              </div>
              <div className="setting-actions">
                <button
                  type="button"
                  className={"button button-small " + (msg.resolved ? "button-outline" : "button-lightgreen")}
                  onClick={() => toggleMessageResolved(msg.id)}
                >
                  {msg.resolved ? "Reopen" : "Mark resolved"}
                </button>
                <button type="button" className="icon-button setting-remove" aria-label={"Delete message from " + msg.name} onClick={() => removeContactMessage(msg.id)}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BillsManager() {
  const { bills } = useDemoStore();
  const [filter, setFilter] = useState<"all" | "online" | "offline">("all");
  const filtered = bills.filter((b) => filter === "all" || b.billType === filter);
  const onlineCount = bills.filter((b) => b.billType === "online").length;
  const offlineCount = bills.filter((b) => b.billType === "offline").length;

  return (
    <section className="admin-card" data-reveal>
      <div className="admin-card-title">
        <div>
          <h2>Generated Bills &amp; Invoices ({filtered.length})</h2>
          <p className="subtle" style={{ fontSize: "0.9rem" }}>Online UPI Invoices (INV-ONL-...) generate on booking; Offline Cash Receipts (INV-OFF-...) generate once staff collects cash.</p>
        </div>
        <div className="bill-filter-pills">
          <button type="button" className={"button button-small " + (filter === "all" ? "button-dark" : "button-outline")} onClick={() => setFilter("all")}>All ({bills.length})</button>
          <button type="button" className={"button button-small " + (filter === "online" ? "button-dark" : "button-outline")} onClick={() => setFilter("online")}><QrCode size={14} aria-hidden="true" /> Online UPI ({onlineCount})</button>
          <button type="button" className={"button button-small " + (filter === "offline" ? "button-dark" : "button-outline")} onClick={() => setFilter("offline")}><Banknote size={14} aria-hidden="true" /> Offline Cash ({offlineCount})</button>
        </div>
      </div>
      {!filtered.length ? (
        <div className="table-empty"><FileText size={30} /><h3>No bills found</h3><p>Generated Online UPI Invoices and Offline Cash Receipts will appear here.</p></div>
      ) : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Bills table">
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Bill No.</th>
                <th scope="col">Customer</th>
                <th scope="col">Type</th>
                <th scope="col">Services</th>
                <th scope="col">Status / Collected By</th>
                <th scope="col">Total</th>
                <th scope="col">PDF</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((bill) => {
                const isOnline = bill.billType === "online";
                const isPaid = bill.paymentStatus === "paid";
                return (
                  <tr key={bill.billNo}>
                    <th scope="row">{bill.billNo}<span className="table-detail">{bill.bookingId}</span></th>
                    <td>{bill.customer}<span className="table-detail">+91 {bill.phone}</span></td>
                    <td>
                      <span className={"bill-type-pill " + (isOnline ? "bill-online" : "bill-offline")}>
                        {isOnline ? "Online UPI" : "Offline Cash"}
                      </span>
                    </td>
                    <td>{bill.packageName}<span className="table-detail">{bill.addons?.length ? `+${bill.addons.length} extra service(s)` : bill.vehicle}</span></td>
                    <td>
                      <span className={"status " + (isPaid ? "status-completed" : "status-requested")}>
                        {isPaid ? "Paid" : "Pending"}
                      </span>
                      <span className="table-detail">
                        {isOnline ? (bill.upiRef || "UPI") : (bill.collectedBy ? "By " + bill.collectedBy : "Staff pending")}
                      </span>
                    </td>
                    <td><strong>{formatRupees(bill.total)}</strong></td>
                    <td>
                      <a className="button button-dark button-small" href={getBillPdfUrl(bill.billNo, "admin")}>
                        <Download size={14} aria-hidden="true" /> PDF
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function AddonsManager() {
  const { addons } = useDemoStore();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [detail, setDetail] = useState("");
  const [saved, setSaved] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const numeric = Math.round(Number(price));
    if (!name.trim() || !numeric || numeric < 1) return;
    addAddon({ name: name.trim(), price: numeric, detail: detail.trim(), categories: ["four-wheeler", "bike", "three-wheeler"] });
    setName("");
    setPrice("");
    setDetail("");
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <div className="admin-settings-grid" data-stagger>
      <section className="admin-card admin-settings">
        <h2>Extra care &amp; polish services ({addons.length})</h2>
        <p>These services appear during booking so customers can add or remove them for any vehicle.</p>
        <ul className="setting-list">
          {addons.map((addon) => (
            <li key={addon.id}>
              <div>
                <strong>{addon.name} · {formatRupees(addon.price)}</strong>
                <span>{addon.detail}</span>
              </div>
              <button type="button" className="icon-button setting-remove" aria-label={"Delete " + addon.name} onClick={() => removeAddon(addon.id)}>
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="admin-card admin-settings">
        <h2>Add new extra service</h2>
        <form className="form-group" onSubmit={submit}>
          <label>Service name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ceramic Coat Polish" maxLength={70} required /></label>
          <label>Price (₹)<input type="number" min={1} max={99999} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 249" required /></label>
          <label>Short description<textarea rows={2} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Explain what this polish/service covers..." maxLength={180} /></label>
          {saved && <p className="form-success"><Check size={16} aria-hidden="true" /> Extra service added and synced to /book/.</p>}
          <button type="submit" className="button button-dark">Add extra service</button>
        </form>
      </section>
    </div>
  );
}

function LegalAndBusinessInfo() {
  const { profile } = useDemoStore();
  const [brandName, setBrandName] = useState(profile.brandName);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [hours, setHours] = useState(profile.hours);
  const [address, setAddress] = useState(profile.address);
  const [upiId, setUpiId] = useState(profile.upiId || "carwashman@upi");
  const [upiName, setUpiName] = useState(profile.upiName || "CarWashMan");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setBrandName(profile.brandName);
    setEmail(profile.email);
    setPhone(profile.phone);
    setHours(profile.hours);
    setAddress(profile.address);
    setUpiId(profile.upiId || "carwashman@upi");
    setUpiName(profile.upiName || "CarWashMan");
  }, [profile]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateBusinessProfile({ brandName, email, phone, hours, address, upiId, upiName });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <div className="admin-settings-grid" data-stagger>
      <section className="admin-card admin-settings">
        <h2>Business &amp; legal contact info</h2>
        <p>Updates here reflect live across the Contact Us page and all Legal Policy pages.</p>
        <form className="form-group" onSubmit={submit}>
          <label>Website / Brand name<input value={brandName} onChange={(e) => setBrandName(e.target.value)} maxLength={60} required /></label>
          <div className="form-row">
            <label>Support email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={80} required /></label>
            <label>Support phone<input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} required /></label>
          </div>
          <label>Service hours<input value={hours} onChange={(e) => setHours(e.target.value)} maxLength={80} required /></label>
          <label>Service hub address<input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={120} required /></label>
          <div className="form-row">
            <label>Merchant UPI ID (for online QR)<input value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="carwashman@upi" maxLength={80} required /></label>
            <label>UPI Payee Name<input value={upiName} onChange={(e) => setUpiName(e.target.value)} placeholder="CarWashMan" maxLength={60} required /></label>
          </div>
          {saved && <p className="form-success"><Check size={16} aria-hidden="true" /> Business profile saved and synced to legal &amp; contact pages.</p>}
          <button className="button button-dark" type="submit">Save business details</button>
        </form>
      </section>

      <section className="admin-card admin-settings">
        <h2>Published legal &amp; support pages</h2>
        <p>All footer legal pages are live and responsive across desktop, tablet, and mobile.</p>
        <ul className="setting-list">
          {legalPages.map((page) => (
            <li key={page.href}>
              <div>
                <strong>{page.title}</strong>
                <span>{page.summary}</span>
              </div>
              <Link className="button button-outline button-small" href={page.href}>
                Open <ExternalLink size={14} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function RateEditor({ item }: { item: (typeof packages)[number] }) {
  const { rates } = useDemoStore();
  const currentRate = rates[item.id];
  const [price, setPrice] = useState(String(currentRate));
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setPrice(String(currentRate));
  }, [currentRate]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number(price);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    setRate(item.id, Math.round(parsed));
    setSaved(true);
  }
  return (
    <form className="admin-card rate-editor" onSubmit={submit}>
      <div><CarFront size={23} aria-hidden="true" /><h2>{item.name}</h2></div>
      <p>{item.description}</p>
      <label>Base hatchback rate (₹)<input type="number" min={1} max={999999} value={price} onChange={(event) => { setPrice(event.target.value); setSaved(false); }} required /></label>
      <button type="submit" className="button button-dark button-small">{saved ? "Saved" : "Save rate"}</button>
    </form>
  );
}

function SettingsAreas() {
  const { areas, slots } = useDemoStore();
  const [pin, setPin] = useState("");
  const [name, setName] = useState("");
  function createArea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setArea(pin, name);
    setPin("");
    setName("");
  }
  return (
    <div className="admin-settings-grid" data-stagger>
      <section className="admin-card admin-settings"><h2>Service areas</h2><p>Enable or pause booking for each PIN code.</p>
        <ul className="setting-list">{areas.map((area) => <li key={area.pin}><div><strong>{area.name}</strong><span>{area.pin}</span></div><div className="setting-actions"><button type="button" className={"button button-small " + (area.active ? "button-lightgreen" : "button-outline")} aria-label={(area.active ? "Disable " : "Enable ") + area.name} aria-pressed={area.active} onClick={() => setArea(area.pin, area.name, !area.active)}>{area.active ? "Active" : "Paused"}</button><button type="button" className="icon-button setting-remove" aria-label={"Remove " + area.name} onClick={() => removeArea(area.pin)}><Trash2 size={16} aria-hidden="true" /></button></div></li>)}</ul>
        <form className="inline-settings" onSubmit={createArea}><label>Neighbourhood<input value={name} onChange={(event) => setName(event.target.value)} required maxLength={40} /></label><label>PIN code<input value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} pattern="[0-9]{6}" maxLength={6} inputMode="numeric" required /></label><button className="button button-dark button-small" type="submit">Save area</button></form>
      </section>
      <section className="admin-card admin-settings"><h2>Appointment windows</h2><p>Only open windows appear in the customer booking form.</p>
        <ul className="setting-list">{slots.map((slot) => <li key={slot.id}><div><strong>{slot.label}</strong></div><button type="button" className={"button button-small " + (slot.active ? "button-lightgreen" : "button-outline")} aria-label={(slot.active ? "Close " : "Open ") + slot.label} aria-pressed={slot.active} onClick={() => setSlot(slot.id, !slot.active)}>{slot.active ? "Open" : "Closed"}</button></li>)}</ul>
      </section>
    </div>
  );
}

function StaffKycAndCash() {
  const { staff } = useDemoStore();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [aadhaar, setAadhaar] = useState("");
  const [pinCode, setPinCode] = useState("1234");
  const [added, setAdded] = useState(false);

  const pendingStaff = staff.filter((s) => s.approvalStatus === "pending");
  const availableCount = staff.filter((s) => (s.approvalStatus || "approved") === "approved" && s.available !== false).length;
  const totalCashCollected = staff.reduce((sum, s) => sum + Number(s.cashCollected || 0), 0);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    addStaff(name, role, { phone, email, aadhaar, pinCode });
    setName("");
    setRole("");
    setPhone("");
    setEmail("");
    setAadhaar("");
    setPinCode("1234");
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  }

  return (
    <div style={{ display: "grid", gap: "1.2rem" }}>
      <div className="my-services-stats" data-stagger>
        <div className="admin-card metric">
          <span className="service-emblem"><UsersRound size={20} aria-hidden="true" /></span>
          <strong>{staff.length}</strong>
          <span>Total staff ({pendingStaff.length} pending KYC)</span>
        </div>
        <div className="admin-card metric">
          <span className="service-emblem"><Power size={20} aria-hidden="true" /></span>
          <strong>{availableCount}</strong>
          <span>Approved &amp; available now</span>
        </div>
        <div className="admin-card metric">
          <span className="service-emblem"><Banknote size={20} aria-hidden="true" /></span>
          <strong>{formatRupees(totalCashCollected)}</strong>
          <span>Total cash collected by staff</span>
        </div>
      </div>

      <section className="admin-card" data-reveal>
        <div className="admin-card-title">
          <div>
            <h2>Staff KYC Approval, Earnings &amp; Cash Collection Ledger</h2>
            <p className="subtle" style={{ fontSize: "0.9rem" }}>Approve new staff after verifying live photo, Phone/Email OTP &amp; Aadhaar. Only approved staff receive bookings.</p>
          </div>
          <Link className="button button-outline button-small" href="/staff/">
            Staff Onboarding Portal <ExternalLink size={14} aria-hidden="true" />
          </Link>
        </div>

        {!staff.length ? (
          <div className="table-empty"><UsersRound size={30} /><h3>No staff registered</h3><p>Staff can join with live camera KYC at /staff/ or be added below.</p></div>
        ) : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Staff KYC and cash collection table">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Staff (KYC)</th>
                  <th scope="col">Verified Contact &amp; Aadhaar</th>
                  <th scope="col">Approval &amp; Duty</th>
                  <th scope="col">Washes</th>
                  <th scope="col">Cash / Online</th>
                  <th scope="col">Earnings (70%)</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((person) => {
                  const isAvail = person.available !== false;
                  const approval = person.approvalStatus || "approved";
                  return (
                    <tr key={person.id}>
                      <th scope="row">
                        <div className="staff-table-person">
                          {person.photo ? (
                            <img src={person.photo} alt={person.legalName || person.name} className="staff-avatar" />
                          ) : (
                            <span className="staff-avatar staff-avatar-placeholder">{(person.legalName || person.name).slice(0, 1).toUpperCase()}</span>
                          )}
                          <div>
                            <strong>{person.legalName || person.name}</strong>
                            <span className="table-detail">{person.role} · {(person.areas || []).join(", ") || "All"}</span>
                          </div>
                        </div>
                      </th>
                      <td>
                        <span>{person.phone ? `+91 ${person.phone}` : "—"}{person.phoneVerified !== false ? " ✓" : ""}</span>
                        <span className="table-detail">{person.email || "No email"}{person.emailVerified !== false ? " ✓" : ""}</span>
                        <span className="table-detail">Aadhaar: {person.aadhaar || "Not provided"}</span>
                      </td>
                      <td>
                        <div style={{ display: "grid", gap: "0.35rem", justifyItems: "start" }}>
                          <span className={"status " + (approval === "approved" ? "status-completed" : approval === "rejected" ? "status-cancelled" : "status-waiting")}>
                            {approval === "approved" ? "Approved" : approval === "rejected" ? "Rejected" : "Pending Approval"}
                          </span>
                          {approval === "approved" && (
                            <button
                              type="button"
                              className={"button button-small " + (isAvail ? "button-lightgreen" : "button-outline")}
                              onClick={() => void setStaffAvailability(person.id, !isAvail, true)}
                            >
                              {isAvail ? "Available" : "Busy"}
                            </button>
                          )}
                        </div>
                      </td>
                      <td>
                        <strong>{person.assignedCount ?? 0} total</strong>
                        <span className="table-detail">{person.todayWashes ?? 0} today · {person.completedWashes ?? 0} done</span>
                      </td>
                      <td>
                        <strong>Cash: {formatRupees(person.cashCollected ?? 0)}</strong>
                        <span className="table-detail">UPI: {formatRupees(person.onlineAmount ?? 0)}</span>
                      </td>
                      <td>
                        <strong style={{ color: "var(--success)" }}>{formatRupees(person.totalEarnings ?? 0)}</strong>
                      </td>
                      <td>
                        <div className="setting-actions">
                          {approval !== "approved" && (
                            <button type="button" className="button button-lime button-small" onClick={() => void setStaffApproval(person.id, "approved")}>
                              Approve
                            </button>
                          )}
                          {approval === "pending" && (
                            <button type="button" className="button button-outline button-small" onClick={() => void setStaffApproval(person.id, "rejected", "KYC verification rejected by Admin")}>
                              Reject
                            </button>
                          )}
                          <button type="button" className="icon-button setting-remove" aria-label={"Remove " + person.name} onClick={() => removeStaff(person.id)}>
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <StaffSettlementPanel />

      <section className="admin-card admin-settings">
        <h2>Add staff member manually</h2>
        <p className="subtle">For live camera KYC photo capture, technicians can also self-register at <Link className="text-link" href="/staff/">/staff/</Link>.</p>
        <form className="form-group" onSubmit={submit}>
          <div className="form-row">
            <label>Legal Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={70} required /></label>
            <label>Role<input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Doorstep wash technician" maxLength={65} required /></label>
          </div>
          <div className="form-row">
            <label>Mobile (10 digits)<input value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} maxLength={10} placeholder="9830100003" /></label>
            <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={90} placeholder="staff@carwashman.example" /></label>
          </div>
          <div className="form-row">
            <label>Aadhaar (12 digits)<input value={aadhaar} onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, "").slice(0, 12))} maxLength={12} placeholder="12-digit Aadhaar" /></label>
            <label>Login PIN (4-6 digits)<input value={pinCode} onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))} maxLength={6} placeholder="1234" /></label>
          </div>
          {added && <p className="form-success"><Check size={16} aria-hidden="true" /> Staff member added.</p>}
          <button className="button button-dark" type="submit">Add staff member</button>
        </form>
      </section>
    </div>
  );
}


function StaffSettlementPanel() {
  const { staff, settlements } = useDemoStore();
  const [staffId, setStaffId] = useState("");
  const [type, setType] = useState<"cash-deposit" | "payout">("cash-deposit");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const targetId = staffId || staff[0]?.id;
    const amt = Math.round(Number(amount));
    if (!targetId || !amt) return;
    const res = await settleStaffAccount(targetId, type, amt, note.trim());
    if (res.ok) {
      setAmount("");
      setNote("");
      setSaved("Settlement recorded and staff balance updated!");
      setTimeout(() => setSaved(""), 3000);
    }
  }

  return (
    <div className="admin-settings-grid">
      <section className="admin-card admin-settings">
        <h2>Record Staff Cash Deposit / Payout Settlement</h2>
        <p className="subtle">When a technician hands over collected cash or receives their earnings payout, record it here to clear their balance.</p>
        <form className="form-group" onSubmit={submit}>
          <div className="form-row">
            <label>Staff member
              <select value={staffId || staff[0]?.id || ""} onChange={(e) => setStaffId(e.target.value)}>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.legalName || s.name} (Cash in hand: {formatRupees(s.unsettledCashInHand ?? s.cashCollected ?? 0)})</option>
                ))}
              </select>
            </label>
            <label>Settlement type
              <select value={type} onChange={(e) => setType(e.target.value as "cash-deposit" | "payout")}>
                <option value="cash-deposit">Staff deposited Cash to Office</option>
                <option value="payout">Company sent Earnings Payout to Staff</option>
              </select>
            </label>
          </div>
          <div className="form-row">
            <label>Amount (₹)<input type="number" min={1} max={999999} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 548" required /></label>
            <label>Reference / Note<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Cash handover / UPI ref" maxLength={120} /></label>
          </div>
          {saved && <p className="form-success"><Check size={15} aria-hidden="true" /> {saved}</p>}
          <button type="submit" className="button button-dark button-small">Record Settlement</button>
        </form>
      </section>

      <section className="admin-card admin-settings">
        <h2>Settlement History ({settlements.length})</h2>
        {!settlements.length ? (
          <div className="table-empty"><Banknote size={26} /><h3>No settlements yet</h3><p>Cash deposits and payouts will appear here.</p></div>
        ) : (
          <ul className="setting-list">
            {settlements.map((st) => (
              <li key={st.id}>
                <div>
                  <strong>{st.staffName} · {formatRupees(st.amount)}</strong>
                  <span>{st.type === "payout" ? "Company Payout" : "Cash Deposit"} · {st.note}</span>
                </div>
                <span className="status status-completed">{st.id}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function CouponsManager() {
  const { coupons } = useDemoStore();
  const [code, setCode] = useState("");
  const [type, setType] = useState<"flat" | "percent">("flat");
  const [value, setValue] = useState("100");
  const [minAmount, setMinAmount] = useState("399");
  const [maxDiscount, setMaxDiscount] = useState("200");

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (code.trim().length < 3) return;
    createCoupon({ code: code.trim().toUpperCase(), type, value: Number(value), minAmount: Number(minAmount), maxDiscount: Number(maxDiscount) });
    setCode("");
  }

  return (
    <div className="admin-settings-grid">
      <section className="admin-card admin-settings">
        <h2>Active Promo Coupons ({coupons.length})</h2>
        <ul className="setting-list">
          {coupons.map((c) => (
            <li key={c.code}>
              <div><strong>{c.code}</strong><span>{c.label}</span></div>
              <div className="setting-actions">
                <button type="button" className={"button button-small " + (c.active ? "button-lightgreen" : "button-outline")} onClick={() => toggleCoupon(c.code, !c.active)}>
                  {c.active ? "Active" : "Paused"}
                </button>
                <button type="button" className="icon-button setting-remove" onClick={() => deleteCoupon(c.code)}><Trash2 size={16} /></button>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="admin-card admin-settings">
        <h2>Create Promo Coupon</h2>
        <form className="form-group" onSubmit={submit}>
          <div className="form-row">
            <label>Coupon code<input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. FESTIVE150" maxLength={20} required /></label>
            <label>Discount type
              <select value={type} onChange={(e) => setType(e.target.value as "flat" | "percent")}>
                <option value="flat">Flat ₹ Off</option>
                <option value="percent">Percentage % Off</option>
              </select>
            </label>
          </div>
          <div className="form-row">
            <label>{type === "flat" ? "Discount (₹)" : "Discount (%)"}<input type="number" min={1} value={value} onChange={(e) => setValue(e.target.value)} required /></label>
            <label>Min order (₹)<input type="number" min={0} value={minAmount} onChange={(e) => setMinAmount(e.target.value)} required /></label>
            <label>Max cap (₹)<input type="number" min={1} value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} required /></label>
          </div>
          <button type="submit" className="button button-dark">Save coupon</button>
        </form>
      </section>
    </div>
  );
}

function RefundsAndTicketsManager() {
  const { bookings, tickets, subscriptions } = useDemoStore();
  const refundOrders = bookings.filter((b) => b.refundStatus === "requested" || b.refundStatus === "refunded");

  return (
    <div style={{ display: "grid", gap: "1.2rem" }}>
      <section className="admin-card admin-settings">
        <h2>Online UPI Refund Queue ({refundOrders.length})</h2>
        {!refundOrders.length ? (
          <div className="table-empty"><Banknote size={28} /><h3>No refund requests</h3><p>Cancelled Online UPI bookings appear here automatically.</p></div>
        ) : (
          <ul className="setting-list">
            {refundOrders.map((order) => (
              <li key={order.id}>
                <div>
                  <strong>{order.id} · {order.customer} (+91 {order.phone}) · {formatRupees(order.estimate)}</strong>
                  <span>UPI Ref: {order.upiRef || "Online"} · {order.cancelReason || "Cancelled by customer"}</span>
                </div>
                {order.refundStatus === "requested" ? (
                  <button type="button" className="button button-lime button-small" onClick={() => void approveRefund(order.id)}>Approve &amp; Mark Refunded</button>
                ) : (
                  <span className="status status-completed">Refunded</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="admin-card admin-settings">
        <h2>Re-Wash &amp; Quality Issue Tickets ({tickets.length})</h2>
        {!tickets.length ? (
          <div className="table-empty"><Flag size={28} /><h3>No quality tickets</h3><p>Customer re-wash requests appear here.</p></div>
        ) : (
          <ul className="setting-list">
            {tickets.map((t) => (
              <li key={t.id}>
                <div>
                  <strong>{t.id} · {t.bookingId} ({t.customer})</strong>
                  <span>Staff: {t.staffName || "—"} · Issue: {t.issue}</span>
                </div>
                <button
                  type="button"
                  className={"button button-small " + (t.status === "resolved" ? "button-outline" : "button-lightgreen")}
                  onClick={() => resolveRewashTicket(t.id, t.status === "resolved" ? "open" : "resolved")}
                >
                  {t.status === "resolved" ? "Resolved" : "Mark Resolved"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="admin-card admin-settings">
        <h2>Active Monthly Wash Subscriptions ({subscriptions.length})</h2>
        {!subscriptions.length ? (
          <p className="subtle">No monthly plans purchased yet.</p>
        ) : (
          <ul className="setting-list">
            {subscriptions.map((sub) => (
              <li key={sub.id}>
                <div><strong>{sub.customer} (+91 {sub.phone}) · {sub.planName}</strong><span>{sub.washesRemaining}/{sub.washesTotal} washes left · Paid {formatRupees(sub.price)}</span></div>
                <span className="status status-completed">{sub.id}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Payments() {
  const { bookings } = useDemoStore();
  function escapeCsvCell(value: string | number) {
    const text = String(value ?? "");
    const safe = /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
    return '"' + safe.replace(/"/g, '""') + '"';
  }
  function exportPayments() {
    const csv = [
      ["Reference", "Vehicle", "Amount INR", "Method", "Payment", "Collected By", "Status"],
      ...bookings.map((order) => [order.id, order.vehicle, order.estimate, order.paymentMethod || "", order.payment, order.collectedBy || "", statusNames[order.status]]),
    ];
    const file = new Blob([csv.map((row) => row.map(escapeCsvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "carwashman-payments.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="admin-card" data-reveal><div className="admin-card-title"><h2>Payment records</h2><button onClick={exportPayments} type="button" className="button button-outline button-small"><Download size={17} /> Export CSV</button></div>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Payments table"><table className="admin-table"><thead><tr><th scope="col">Reference</th><th scope="col">Service</th><th scope="col">Collected by</th><th scope="col">Total</th><th scope="col">Payment</th></tr></thead><tbody>
        {bookings.map((order) => (
          <tr key={order.id}>
            <th scope="row">{order.id}</th>
            <td>{order.packageName}</td>
            <td>{order.collectedBy || (order.payment === "upi" ? "Online UPI" : "—")}</td>
            <td>{formatRupees(order.estimate)}</td>
            <td><PaymentSelect order={order} /></td>
          </tr>
        ))}
      </tbody></table></div>
    </section>
  );
}

function MetricValue({ value, currency = false }: { value: number; currency?: boolean }) {
  const display = useRef<HTMLSpanElement>(null);
  const previous = useRef(0);
  const exact = currency ? formatRupees(value) : String(value);

  useEffect(() => {
    const target = display.current;
    if (!target) return;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const from = previous.current;
    let frame = 0;
    const finish = () => {
      cancelAnimationFrame(frame);
      previous.current = value;
      target.textContent = exact;
    };
    if (!motion.matches || from === value) {
      finish();
      return;
    }

    const started = performance.now();
    const draw = (time: number) => {
      const progress = Math.min(1, Math.max(0, (time - started) / 560));
      const shown = Math.round(from + (value - from) * (1 - (1 - progress) ** 3));
      previous.current = shown;
      target.textContent = currency ? formatRupees(shown) : String(shown);
      if (progress < 1) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    motion.addEventListener("change", finish);
    return () => {
      motion.removeEventListener("change", finish);
      cancelAnimationFrame(frame);
    };
  }, [value, currency, exact]);

  return <strong><span className="sr-only">{exact}</span><span ref={display} aria-hidden="true">{exact}</span></strong>;
}

function AdminLoginGate() {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const res = await loginAdmin(password);
    setBusy(false);
    if (!res.ok) {
      setError(res.error || "Invalid admin password.");
    }
  }

  return (
    <div className="admin-login-wrap">
      <div className="paper-card admin-login-card">
        <div className="admin-login-head">
          <Brand />
          <ThemeToggle />
        </div>
        <span className="studio-kicker"><Lock size={16} aria-hidden="true" /> Protected Admin Panel</span>
        <h1>CarWashMan Admin Login</h1>
        <p className="subtle">Only authorized administrators can view Staff KYC, Aadhaar records, Cash Collection totals, and business settings.</p>
        <form className="form-group" onSubmit={submit}>
          <label>
            Admin password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              autoFocus
              required
            />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="button button-dark" disabled={busy}>
            {busy ? "Verifying..." : "Unlock Admin Dashboard"}
          </button>
        </form>
        <p className="subtle" style={{ fontSize: "0.84rem", marginTop: "0.75rem" }}>
          Staff technicians should use the <Link className="text-link" href="/staff/">Staff Portal</Link> instead.
        </p>
        <p style={{ marginTop: "0.5rem" }}>
          <Link className="text-link" href="/">← Back to CarWashMan website</Link>
        </p>
      </div>
    </div>
  );
}


function AdminPasswordChangeForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess(false);
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    setBusy(true);
    const res = await changeAdminPassword(currentPassword, newPassword);
    setBusy(false);
    if (!res.ok) {
      setError(res.error || "Could not update the password.");
      return;
    }
    setSuccess(true);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  return (
    <form className="form-group" onSubmit={submit} style={{ maxWidth: 420 }}>
      <label>
        Current password
        <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required autoComplete="current-password" />
      </label>
      <label>
        New password
        <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
      </label>
      <label>
        Confirm new password
        <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {success && <p className="subtle" style={{ color: "var(--action)" }}>Password updated. You've been kept signed in here; every other admin session was signed out.</p>}
      <button type="submit" className="button button-dark button-small" disabled={busy} style={{ justifySelf: "start" }}>
        {busy ? "Updating..." : "Update admin password"}
      </button>
    </form>
  );
}

function SecurityAuditTab() {
  const { auditLogs = [] } = useDemoStore();
  return (
    <section className="admin-card" data-reveal>
      <div className="admin-card-title">
        <h2>Security &amp; Activity Audit Log ({auditLogs.length})</h2>
        <a className="button button-dark button-small" href={getAdminExportCsvUrl()}>
          <Download size={15} aria-hidden="true" /> Export Bookings Ledger CSV
        </a>
      </div>
      <p className="subtle" style={{ marginBottom: "1rem", fontSize: "0.9rem" }}>
        Immutable security trail of admin sign-ins, password changes, staff approvals, cash collections, settlements, refunds, and on-site add-ons.
      </p>
      <h3 style={{ display: "flex", alignItems: "center", gap: ".4rem", fontSize: "1.05rem", marginBottom: ".6rem" }}>
        <Lock size={16} aria-hidden="true" /> Change admin password
      </h3>
      <AdminPasswordChangeForm />
      {auditLogs.length === 0 ? (
        <p className="subtle">No audit events recorded yet.</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td style={{ whiteSpace: "nowrap" }}>{new Date(log.at).toLocaleString("en-IN")}</td>
                  <td><strong>{log.actor}</strong></td>
                  <td><span className="status status-confirmed">{log.action}</span></td>
                  <td>{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function AdminDashboard() {
  const ready = useClientReady();
  const adminToken = useAdminToken();
  const [tab, setTab] = useState<Tab>("overview");
  const [selectedId, setSelectedId] = useState("");
  const { bookings, staff, messages } = useDemoStore();

  useEffect(() => {
    if (!adminToken) return;
    void refreshBackendState(true);
    const timer = window.setInterval(() => {
      void refreshBackendState(true);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [adminToken]);

  if (!ready) {
    return (
      <div className="admin-login-wrap">
        <div className="admin-card admin-login-card" style={{ textAlign: "center" }}>
          <p className="subtle">Loading Admin Dashboard...</p>
        </div>
      </div>
    );
  }

  if (!adminToken) {
    return <AdminLoginGate />;
  }

  const order = bookings.find((booking) => booking.id === selectedId);
  const waitingCount = bookings.filter((item) => item.status === "waiting" || item.status === "requested").length;
  const inProgress = bookings.filter((item) => !["waiting", "requested", "completed", "cancelled"].includes(item.status)).length;
  const availableStaff = staff.filter((s) => (s.approvalStatus || "approved") === "approved" && s.available !== false).length;
  const pendingStaffCount = staff.filter((s) => s.approvalStatus === "pending").length;
  const staffCashTotal = staff.reduce((sum, s) => sum + Number(s.cashCollected || 0), 0);
  const onlineUpiTotal = bookings.filter((item) => item.status !== "cancelled" && item.payment === "upi").reduce((sum, item) => sum + item.estimate, 0);
  const openMessages = messages.filter((item) => !item.resolved).length;

  const metrics = [
    { label: "Total bookings", value: bookings.length, icon: ClipboardList },
    { label: "Waiting / pending", value: waitingCount, icon: CalendarDays },
    { label: "Active visits", value: inProgress, icon: ListFilter },
    { label: "Available staff", value: availableStaff, icon: UsersRound },
    { label: "Staff cash collected", value: staffCashTotal, currency: true, icon: Banknote },
    { label: "Online UPI revenue", value: onlineUpiTotal, currency: true, icon: QrCode },
  ];
  const heading = tab === "overview" ? "Operations dashboard" : tabs.find((item) => item.id === tab)?.label ?? "Operations dashboard";

  return (
    <div className="admin-shell">
      <a href="#admin-main" className="skip-link">Skip to content</a>
      <aside className="admin-sidebar">
        <div className="admin-sidebar-top">
          <Brand />
          <Link href="/" className="button button-outline button-small admin-site-btn">View website</Link>
        </div>
        <nav aria-label="Admin navigation">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button type="button" key={id} aria-current={tab === id ? "page" : undefined} onClick={() => setTab(id)}>
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
              {id === "messages" && openMessages > 0 && <em className="nav-badge">{openMessages}</em>}
              {id === "staff" && pendingStaffCount > 0 && <em className="nav-badge">{pendingStaffCount}</em>}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-footer-btns">
          <Link href="/" className="button button-outline button-small admin-site-btn-desktop">View website</Link>
          <button type="button" className="button button-outline button-small admin-site-btn-desktop" onClick={() => void logoutAdmin()}>
            <LogOut size={15} aria-hidden="true" /> Sign out
          </button>
        </div>
      </aside>
      <main className="admin-main" id="admin-main">
        <header className="admin-header">
          <div key={tab} data-reveal="text"><span className="admin-mode">CarWashMan Admin</span><h1><RevealText>{heading}</RevealText></h1><p>Full visibility into bookings, staff KYC, availability, cash collections, PDF bills, reviews and pricing.</p></div>
          <div className="admin-header-actions">
            <ThemeToggle />
            <button type="button" className="button button-outline button-small" onClick={() => void logoutAdmin()}>
              <LogOut size={15} aria-hidden="true" /> Logout
            </button>
          </div>
        </header>
        {tab === "overview" && (
          <>
            <div className="metrics-grid metrics-grid-6" data-stagger>{metrics.map(({ label, value, icon: Icon, currency }) => <div className="admin-card metric" key={label} data-pointer-surface="tilt3d"><span className="service-emblem"><Icon size={20} aria-hidden="true" /></span><MetricValue value={value} currency={currency} /><span>{label}</span></div>)}</div>
            <section className="admin-card" data-reveal>
              <div className="admin-card-title">
                <h2>Staff cash collection summary ({staff.length} staff)</h2>
                <button className="button button-outline button-small" type="button" onClick={() => setTab("staff")}>Full Staff KYC</button>
              </div>
              <div className="table-scroll" tabIndex={0} role="region" aria-label="Staff cash summary">
                <table className="admin-table">
                  <thead><tr><th scope="col">Staff</th><th scope="col">Areas</th><th scope="col">Status</th><th scope="col">Cash jobs</th><th scope="col">Cash collected</th></tr></thead>
                  <tbody>
                    {staff.map((person) => (
                      <tr key={person.id}>
                        <th scope="row">
                          <div className="staff-table-person">
                            {person.photo ? <img src={person.photo} alt="" className="staff-avatar" /> : <span className="staff-avatar staff-avatar-placeholder">{(person.legalName || person.name).slice(0, 1).toUpperCase()}</span>}
                            <div><strong>{person.legalName || person.name}</strong><span className="table-detail">{person.phone ? `+91 ${person.phone}` : person.role}</span></div>
                          </div>
                        </th>
                        <td>{(person.areas || []).join(", ") || "All"}</td>
                        <td><span className={"status " + (person.available === false ? "status-waiting" : "status-completed")}>{person.available === false ? "Busy" : "Available"}</span></td>
                        <td>{person.cashJobsCount ?? 0}</td>
                        <td><strong>{formatRupees(person.cashCollected ?? 0)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="admin-card" data-reveal><div className="admin-card-title"><h2>Recent bookings</h2><button className="button button-outline button-small" type="button" onClick={() => setTab("bookings")}>View bookings</button></div><BookingRows orders={bookings.slice(0, 5)} onOpen={setSelectedId} /></section>
          </>
        )}
        {tab === "bookings" && <BookingFilters onOpen={setSelectedId} />}
        {tab === "customers" && <VerifiedCustomers />}
        {tab === "reviews" && <ReviewsManager />}
        {tab === "messages" && <ContactMessages />}
        {tab === "pricing" && <div className="admin-rate-grid" data-stagger>{packages.map((item) => <RateEditor item={item} key={item.id} />)}</div>}
        {tab === "areas" && <SettingsAreas />}
        {tab === "staff" && <StaffKycAndCash />}
        {tab === "addons" && <AddonsManager />}
        {tab === "coupons" && <CouponsManager />}
        {tab === "support" && <RefundsAndTicketsManager />}
        {tab === "bills" && <BillsManager />}
        {tab === "payments" && <Payments />}
        {tab === "legal" && <LegalAndBusinessInfo />}
        {tab === "audit" && <SecurityAuditTab />}
        {order && <OrderDialog order={order} onClose={() => setSelectedId("")} key={order.id} />}
      </main>
    </div>
  );
}
