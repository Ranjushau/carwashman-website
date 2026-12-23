"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import QRCode from "qrcode";
import { AlertTriangle, Banknote, CalendarDays, CarFront, Check, Copy, KeyRound, MapPin, Plus, QrCode, ShieldCheck, Sparkles, Star, Tag, Ticket, Trash2, UserCheck, UsersRound } from "lucide-react";
import { dayLabel, estimateVehicleWash, findPackage, findVehicle, formatRupees, getVehicleWashCopy, localDay, packages, vehicleTypes, type PackageId, type VehicleId } from "@/lib/catalog";
import {
  addBooking,
  logoutUser,
  sendPhoneOtp,
  useAuthSession,
  useDemoStore,
  validateCoupon,
  verifyPhoneOtp,
  type GarageAddress,
  type GarageVehicle,
  type SelectedAddon,
  type SubscriptionItem,
} from "@/lib/demo-store";

const steps = ["Verify phone", "Wash & extras", "Location & payment"];
const headings = ["Verify your phone number", "Choose wash & extra polish", "Location, staff & payment"];

interface AvailableStaffResponse {
  totalAvailable: number;
  areaCount: number;
  staff: { id: string; name: string; role: string; photo?: string; areas?: string[]; rating?: number; completedWashes?: number }[];
}

export function BookingForm() {
  const params = useSearchParams();
  return <BookingWizard key={params.toString()} params={params} />;
}

function BookingWizard({ params }: { params: Pick<URLSearchParams, "get"> }) {
  const router = useRouter();
  const state = useDemoStore();
  const auth = useAuthSession();

  const [step, setStep] = useState(0);
  const [customer, setCustomer] = useState("");
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [demoOtp, setDemoOtp] = useState("");
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpNotice, setOtpNotice] = useState("");

  const [packageId, setPackageId] = useState<PackageId>(() => findPackage(params.get("package")).id);
  const [vehicleId, setVehicleId] = useState<VehicleId>(() => findVehicle(params.get("vehicle")).id);
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);

  const [pin, setPin] = useState(() => (params.get("pin") ?? "").replace(/\D/g, "").slice(0, 6));
  const [dateBounds, setDateBounds] = useState<{ min: string; max: string }>({ min: "", max: "" });
  const [date, setDate] = useState("");
  const [slotId, setSlotId] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");

  // Garage & Subscriptions
  const [savedVehicles, setSavedVehicles] = useState<GarageVehicle[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<GarageAddress[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [selectedSubId, setSelectedSubId] = useState("");

  // Coupons
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; label: string } | null>(null);
  const [couponMsg, setCouponMsg] = useState("");

  const [paymentMethod, setPaymentMethod] = useState<"upi" | "cash">("cash");
  const [upiRef, setUpiRef] = useState("");
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [staffAvail, setStaffAvail] = useState<AvailableStaffResponse | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [checkingStaff, setCheckingStaff] = useState(false);

  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const lock = useRef(false);
  const focusTarget = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setDateBounds({ min: localDay(), max: localDay(14) });
    setDate((current) => current || localDay(1));
  }, []);

  useEffect(() => {
    if (auth?.user) {
      setCustomer((prev) => prev || auth.user.name);
      setPhone((prev) => prev || auth.user.phone);
      void fetch("/api/my-services", { headers: { Authorization: "Bearer " + auth.token }, cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) {
            setSavedVehicles(d.garage?.vehicles || []);
            setSavedAddresses(d.garage?.addresses || []);
            setSubscriptions((d.subscriptions || []).filter((s: SubscriptionItem) => s.washesRemaining > 0));
          }
        })
        .catch(() => {});
    }
  }, [auth]);

  const isPhoneVerified = Boolean(auth?.user && auth.user.phone === phone);

  const selected = findPackage(packageId);
  const vehicle = findVehicle(vehicleId);
  const copy = getVehicleWashCopy(selected, vehicle);
  const slot = state.slots.find((item) => item.id === slotId && item.active);
  const area = state.areas.find((item) => item.pin === pin && item.active);
  const baseEstimate = estimateVehicleWash(state.rates[selected.id], vehicle);

  useEffect(() => {
    if (pin.length !== 6 || !area) {
      setStaffAvail(null);
      setSelectedStaffId("");
      return;
    }
    let cancelled = false;
    setCheckingStaff(true);
    void fetch("/api/staff/available?pin=" + encodeURIComponent(pin), { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AvailableStaffResponse | null) => {
        if (!cancelled) {
          setStaffAvail(data);
          setSelectedStaffId((prev) => {
            if (data?.staff?.some((s) => s.id === prev)) return prev;
            return data?.staff?.[0]?.id || "";
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStaffAvail(null);
          setSelectedStaffId("");
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingStaff(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pin, area]);

  const selectedStaffObj = staffAvail?.staff?.find((s) => s.id === selectedStaffId) || null;

  const availableAddons = state.addons.filter((addon) =>
    !addon.categories?.length || addon.categories.includes(vehicle.category)
  );
  const chosenAddons: SelectedAddon[] = selectedAddonIds
    .map((id) => availableAddons.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a))
    .map((a) => ({ id: a.id, name: a.name, price: a.price }));
  const addonsTotal = chosenAddons.reduce((sum, a) => sum + a.price, 0);
  const subtotal = baseEstimate + addonsTotal;

  const activeSub = subscriptions.find((s) => s.id === selectedSubId);
  const discountAmount = activeSub ? baseEstimate : (appliedCoupon ? Math.min(subtotal, appliedCoupon.discount) : 0);
  const totalEstimate = Math.max(0, subtotal - discountAmount);

  const upiId = state.profile.upiId || "carwashman@upi";
  const upiName = state.profile.upiName || "CarWashMan";
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiName)}&am=${totalEstimate}&cu=INR&tn=${encodeURIComponent("CarWashMan " + copy.name)}`;

  // Generated locally in the browser (lib/qrcode) instead of calling a third-party
  // QR API: that previously sent the UPI payee ID and the exact payment amount for
  // every checkout to api.qrserver.com, an unrelated external server.
  const [qrDataUrl, setQrDataUrl] = useState("");
  useEffect(() => {
    let cancelled = false;
    if (!upiUri) return;
    QRCode.toDataURL(upiUri, { width: 200, margin: 1 })
      .then((url) => { if (!cancelled) setQrDataUrl(url); })
      .catch(() => { if (!cancelled) setQrDataUrl(""); });
    return () => { cancelled = true; };
  }, [upiUri]);

  function toggleAddon(id: string) {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function removeAddonById(id: string) {
    setSelectedAddonIds((prev) => prev.filter((item) => item !== id));
  }

  async function handleApplyCoupon() {
    setCouponMsg("");
    if (!couponInput.trim()) return;
    const res = await validateCoupon(couponInput.trim(), subtotal);
    if (!res.ok || !res.coupon) {
      setAppliedCoupon(null);
      setCouponMsg(res.error || "Invalid promo code.");
      return;
    }
    setSelectedSubId("");
    setAppliedCoupon({ code: res.coupon.code, discount: res.discount || 0, label: res.coupon.label });
    setCouponMsg(`Applied ${res.coupon.code}: Saved ${formatRupees(res.discount || 0)}!`);
  }

  function copyUpiId() {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    }
  }

  function move(next: number, error = "") {
    setStep(next);
    setMessage(error);
    requestAnimationFrame(() => focusTarget.current?.focus());
  }

  async function handleSendOtp() {
    setMessage("");
    setOtpNotice("");
    if (customer.trim().length < 2 || !/^[6-9]\d{9}$/.test(phone)) {
      setMessage("Enter your full name and a valid 10-digit mobile number first.");
      return;
    }
    setOtpBusy(true);
    const res = await sendPhoneOtp(customer.trim(), phone);
    setOtpBusy(false);
    if (!res.ok) {
      setMessage(res.error || "Failed to send OTP.");
      return;
    }
    setOtpSent(true);
    setDemoOtp(res.demoOtp || "");
    setOtpNotice("6-digit OTP sent to +91 " + phone + ".");
  }

  async function handleVerifyOtp() {
    setMessage("");
    if (otpInput.trim().length !== 6) {
      setMessage("Enter the 6-digit OTP code to verify your number.");
      return;
    }
    setOtpBusy(true);
    const res = await verifyPhoneOtp(customer.trim(), phone, otpInput.trim());
    setOtpBusy(false);
    if (!res.ok) {
      setMessage(res.error || "Invalid OTP code.");
      return;
    }
    setOtpSent(false);
    setOtpInput("");
    setDemoOtp("");
    setOtpNotice("Phone verified! Proceeding to wash & extra polish selection.");
    move(1);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (step === 0) {
      if (customer.trim().length < 2 || !/^[6-9]\d{9}$/.test(phone)) {
        setMessage("Enter your name and a valid 10-digit mobile number.");
        return;
      }
      if (!isPhoneVerified) {
        setMessage("Please verify your mobile number with OTP first to book a service.");
        return;
      }
      move(1);
      return;
    }
    if (step === 1) {
      move(2);
      return;
    }
    if (!isPhoneVerified) {
      move(0, "Please verify your mobile number first.");
      return;
    }
    if (!area) {
      setMessage("Enter a PIN code in the service area to request a visit.");
      return;
    }
    if (address.trim().length < 8) {
      setMessage("Enter the complete address where the vehicle will be parked.");
      return;
    }
    if (!slot || date < localDay() || date > localDay(14)) {
      setMessage("Choose an available time window within the next two weeks.");
      return;
    }
    if (paymentMethod === "upi" && totalEstimate > 0 && upiRef.trim().length < 4) {
      setMessage("Enter your UPI Transaction ID / UTR reference after paying to generate your Online Invoice.");
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setSubmitting(true);
    const res = await addBooking({
      packageId: selected.id,
      packageName: copy.name,
      basePrice: baseEstimate,
      addons: chosenAddons,
      estimate: totalEstimate,
      vehicle: vehicle.name,
      vehicleNumber: vehicleNumber.trim().toUpperCase(),
      date,
      slot: slot.label,
      customer: customer.trim(),
      phone,
      pin,
      address: address.trim(),
      notes: notes.trim(),
      paymentMethod,
      upiRef: paymentMethod === "upi" ? (totalEstimate === 0 ? "PLAN-CREDIT" : upiRef.trim()) : "",
      preferredStaffId: selectedStaffId || undefined,
      couponCode: !activeSub && appliedCoupon ? appliedCoupon.code : undefined,
      subscriptionId: activeSub ? activeSub.id : undefined,
    });
    if (!res.ok || !res.booking) {
      lock.current = false;
      setSubmitting(false);
      setMessage(res.error || "We couldn’t save your booking. Please try again.");
      return;
    }
    const q = new URLSearchParams({ booked: res.booking.id });
    if (res.bill?.billNo) q.set("bill", res.bill.billNo);
    if (res.waiting) q.set("waiting", "1");
    router.push("/my-services/?" + q.toString());
  }

  return (
    <div className="booking-layout">
      <form className="paper-card booking-form" onSubmit={submit} data-reveal>
        <ol className="form-steps" aria-label="Booking steps">
          {steps.map((label, i) => (
            <li key={label} aria-current={i === step ? "step" : undefined} className={i === step ? "current" : i < step ? "done" : ""}>
              <span>{i < step ? <Check size={15} /> : i + 1}</span>
              {label}
            </li>
          ))}
        </ol>
        <h2 tabIndex={-1} ref={focusTarget}>{headings[step]}</h2>

        {step === 0 && (
          <div className="form-group booking-step-enter" key="verify">
            <p>Verify your mobile number via OTP first — then choose your vehicle, extra polish, preferred staff, promo code, and payment mode.</p>
            <div className="form-row">
              <label>Full name
                <input autoComplete="name" value={customer} onChange={(event) => setCustomer(event.target.value)} placeholder="Your name" minLength={2} maxLength={80} required />
              </label>
              <label>Mobile number
                <div className="phone-field">
                  <span>+91</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    pattern="[6-9][0-9]{9}"
                    value={phone}
                    disabled={isPhoneVerified}
                    onChange={(event) => {
                      setPhone(event.target.value.replace(/\D/g, "").slice(0, 10));
                      setOtpSent(false);
                      setDemoOtp("");
                    }}
                    placeholder="10-digit number"
                    required
                  />
                </div>
              </label>
            </div>

            {isPhoneVerified ? (
              <div className="otp-verified-box">
                <div>
                  <ShieldCheck size={20} aria-hidden="true" />
                  <span><strong>Phone verified:</strong> {customer || auth?.user.name} (+91 {phone})</span>
                </div>
                <button
                  type="button"
                  className="text-link plain-link"
                  onClick={() => {
                    void logoutUser();
                    setPhone("");
                    setOtpSent(false);
                    setOtpNotice("");
                  }}
                >
                  Change number
                </button>
              </div>
            ) : (
              <div className="otp-panel">
                <div className="otp-panel-head">
                  <KeyRound size={18} aria-hidden="true" />
                  <strong>Verify mobile number to continue</strong>
                </div>
                {!otpSent ? (
                  <button type="button" className="button button-dark button-small" disabled={otpBusy} onClick={handleSendOtp}>
                    {otpBusy ? "Sending OTP..." : "Send verification OTP"}
                  </button>
                ) : (
                  <div className="otp-verify-row">
                    <label>
                      Enter 6-digit OTP
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="6-digit OTP"
                      />
                    </label>
                    <button type="button" className="button button-dark button-small" disabled={otpBusy} onClick={handleVerifyOtp}>
                      {otpBusy ? "Verifying..." : "Verify & Continue"}
                    </button>
                    <button type="button" className="text-link plain-link" disabled={otpBusy} onClick={handleSendOtp}>
                      Resend OTP
                    </button>
                  </div>
                )}
                {demoOtp && (
                  <p className="otp-demo-hint">
                    Test mode OTP: <strong>{demoOtp}</strong> (also logged in backend terminal)
                  </p>
                )}
                {otpNotice && <p className="form-success">{otpNotice}</p>}
              </div>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="form-group booking-step-enter" key="wash">
            {savedVehicles.length > 0 && (
              <div className="garage-quick-bar">
                <span className="subtle" style={{ fontSize: "0.84rem", fontWeight: 700 }}>Quick pick from My Garage:</span>
                <div className="garage-quick-pills">
                  {savedVehicles.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className="button button-outline button-small"
                      onClick={() => {
                        setVehicleId(findVehicle(v.vehicleId).id);
                        setVehicleNumber(v.regNumber || "");
                      }}
                    >
                      <CarFront size={14} aria-hidden="true" /> {v.label} {v.regNumber ? `(${v.regNumber})` : ""}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="form-row">
              <label>Vehicle type
                <select value={vehicleId} onChange={(event) => setVehicleId(findVehicle(event.target.value).id)}>
                  {vehicleTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label>Vehicle registration no. <span className="optional">optional</span>
                <input
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. WB 02 AB 4521"
                  maxLength={20}
                />
              </label>
            </div>
            <label>Wash package
              <select value={selected.id} onChange={(event) => setPackageId(findPackage(event.target.value).id)}>
                {packages.map((item) => <option key={item.id} value={item.id}>{getVehicleWashCopy(item, vehicle).name} · {formatRupees(estimateVehicleWash(state.rates[item.id], vehicle))}</option>)}
              </select>
            </label>
            <ul className="booking-inclusions">{copy.includes.map((item) => <li key={item}><Check size={16} aria-hidden="true" />{item}</li>)}</ul>

            <div className="addons-picker">
              <div className="addons-picker-head">
                <Sparkles size={18} aria-hidden="true" />
                <div>
                  <h3>Extra care &amp; polish services <span className="optional">optional</span></h3>
                  <p className="subtle">Add or remove polish, oil polish, underbody wash &amp; detailing for your {vehicle.name.toLowerCase()}.</p>
                </div>
              </div>
              <div className="addons-picker-grid">
                {availableAddons.map((addon) => {
                  const active = selectedAddonIds.includes(addon.id);
                  return (
                    <div key={addon.id} className={"addon-pick-card" + (active ? " selected" : "")}>
                      <div className="addon-pick-info">
                        <strong>{addon.name}</strong>
                        <span className="addon-pick-price">+{formatRupees(addon.price)}</span>
                        <p>{addon.detail}</p>
                      </div>
                      <button
                        type="button"
                        className={"button button-small " + (active ? "button-outline addon-btn-remove" : "button-dark")}
                        onClick={() => toggleAddon(addon.id)}
                      >
                        {active ? <><Trash2 size={14} aria-hidden="true" /> Remove</> : <><Plus size={14} aria-hidden="true" /> Add</>}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="form-group booking-step-enter" key="visit">
            {savedAddresses.length > 0 && (
              <div className="garage-quick-bar">
                <span className="subtle" style={{ fontSize: "0.84rem", fontWeight: 700 }}>Quick pick saved address:</span>
                <div className="garage-quick-pills">
                  {savedAddresses.map((adr) => (
                    <button
                      key={adr.id}
                      type="button"
                      className="button button-outline button-small"
                      onClick={() => {
                        setPin(adr.pin);
                        setAddress(adr.address);
                        setNotes(adr.notes || "");
                      }}
                    >
                      <MapPin size={14} aria-hidden="true" /> {adr.label} ({adr.pin})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="form-row">
              <label>Service PIN code
                <input type="text" inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{6}" maxLength={6} placeholder="e.g. 700019" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} required />
                {pin.length === 6 && <span className={area ? "input-hint area-available" : "input-hint"}>{area ? area.name : "Outside the current service area"}</span>}
              </label>
              <label>Visit date
                <input type="date" min={dateBounds.min || undefined} max={dateBounds.max || undefined} value={date} onChange={(event) => setDate(event.target.value)} required />
              </label>
            </div>

            {pin.length === 6 && area && (
              <div className={"staff-availability-box " + (staffAvail && staffAvail.areaCount === 0 ? "is-waiting" : "is-ready")} role="status">
                {checkingStaff ? (
                  <span>Checking approved CarWashMan staff in {area.name} ({pin})...</span>
                ) : staffAvail && staffAvail.areaCount > 0 ? (
                  <>
                    <div className="staff-avail-head">
                      <UsersRound size={18} aria-hidden="true" />
                      <div>
                        <strong>{staffAvail.areaCount} approved staff available in {area.name} ({pin})</strong>
                        <p className="subtle" style={{ fontSize: "0.84rem", margin: "0.15rem 0 0" }}>
                          Select your preferred technician — your booking &amp; details go directly to their Staff Dashboard.
                        </p>
                      </div>
                    </div>
                    <div className="staff-select-grid" role="radiogroup" aria-label="Select wash technician">
                      {staffAvail.staff.map((person) => {
                        const isSelected = selectedStaffId === person.id;
                        return (
                          <button
                            key={person.id}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            className={"staff-select-card" + (isSelected ? " selected" : "")}
                            onClick={() => setSelectedStaffId(person.id)}
                          >
                            {person.photo ? (
                              <img src={person.photo} alt={person.name} className="staff-avatar" />
                            ) : (
                              <span className="staff-avatar staff-avatar-placeholder">{person.name.slice(0, 1).toUpperCase()}</span>
                            )}
                            <div className="staff-select-copy">
                              <strong>{person.name}</strong>
                              <span>{person.role}</span>
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "#d97706", fontWeight: 700 }}>
                                <Star size={12} fill="currentColor" aria-hidden="true" /> {person.rating ?? 4.9} · {person.completedWashes ?? 0} washes
                              </span>
                            </div>
                            <span className="staff-select-badge">
                              {isSelected ? <><Check size={14} aria-hidden="true" /> Selected</> : "Select"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="staff-avail-head">
                    <AlertTriangle size={18} aria-hidden="true" />
                    <div>
                      <strong>No approved staff currently available in {area.name} ({pin})</strong>
                      <p style={{ margin: "0.2rem 0 0", fontSize: "0.88rem" }}>
                        You can still confirm your booking — it will be placed on the <strong>Waiting List</strong> and assigned as soon as an approved technician is free.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            <label>Parking address
              <textarea autoComplete="street-address" value={address} onChange={(event) => setAddress(event.target.value)} minLength={8} maxLength={250} placeholder="Building, street and parking location" rows={2} required />
            </label>
            <label>Access instructions <span className="optional">optional</span>
              <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={350} placeholder="Gate, basement, parking bay or society rules" rows={2} />
            </label>
              <div className="garage-quick-picks" style={{ marginTop: "0.35rem" }}>
                <span className="subtle" style={{ fontSize: "0.8rem" }}>Quick site instructions:</span>
                {["Water tap available", "Self-powered wash", "Basement parking", "Call on arrival (DND)"].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className="button button-outline button-small"
                    onClick={() => setNotes((prev) => (prev.includes(tag) ? prev : prev ? `${prev}; ${tag}` : tag))}
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            <fieldset className="slot-set">
              <legend>Preferred time window</legend>
              <div className="slot-grid">
                {state.slots.filter((item) => item.active).map((item) => (
                  <label key={item.id} className={slotId === item.id ? "selected-slot" : ""}>
                    <input type="radio" name="slot" value={item.id} checked={slotId === item.id} onChange={() => setSlotId(item.id)} required />
                    {item.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {/* Promo Code & Active Monthly Plan Credit */}
            <div className="promo-apply-box">
              <div className="promo-apply-head">
                <Tag size={16} aria-hidden="true" />
                <strong>Promo Code or Monthly Wash Plan</strong>
              </div>
              {subscriptions.length > 0 && (
                <div className="sub-credit-list">
                  {subscriptions.map((sub) => (
                    <label key={sub.id} className={"sub-credit-pill" + (selectedSubId === sub.id ? " active" : "")}>
                      <input
                        type="checkbox"
                        checked={selectedSubId === sub.id}
                        onChange={() => {
                          setSelectedSubId((prev) => (prev === sub.id ? "" : sub.id));
                          setAppliedCoupon(null);
                          setCouponMsg("");
                        }}
                      />
                      <Ticket size={15} aria-hidden="true" />
                      <span>Use <strong>{sub.planName}</strong> ({sub.washesRemaining}/{sub.washesTotal} left) — Base wash ₹0</span>
                    </label>
                  ))}
                </div>
              )}
              {!activeSub && (
                <div className="promo-input-row">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Try WELCOME100 or WASH15"
                    maxLength={20}
                  />
                  <button type="button" className="button button-outline button-small" onClick={() => void handleApplyCoupon()}>
                    Apply
                  </button>
                  {appliedCoupon && (
                    <button type="button" className="text-link plain-link" onClick={() => { setAppliedCoupon(null); setCouponInput(""); setCouponMsg(""); }}>
                      Remove
                    </button>
                  )}
                </div>
              )}
              {couponMsg && <p className={appliedCoupon ? "form-success" : "form-error"} style={{ margin: 0, fontSize: "0.86rem" }}>{couponMsg}</p>}
            </div>

            <fieldset className="payment-set">
              <legend>Payment method</legend>
              <div className="payment-mode-grid">
                <label className={"payment-mode-card" + (paymentMethod === "cash" ? " active" : "")}>
                  <input type="radio" name="paymentMethod" value="cash" checked={paymentMethod === "cash"} onChange={() => setPaymentMethod("cash")} />
                  <Banknote size={22} aria-hidden="true" />
                  <div>
                    <strong>Offline · Cash on Service</strong>
                    <span>Pay the service technician after wash. Bill generates once cash is collected.</span>
                  </div>
                </label>
                <label className={"payment-mode-card" + (paymentMethod === "upi" ? " active" : "")}>
                  <input type="radio" name="paymentMethod" value="upi" checked={paymentMethod === "upi"} onChange={() => setPaymentMethod("upi")} />
                  <QrCode size={22} aria-hidden="true" />
                  <div>
                    <strong>Online · UPI Payment</strong>
                    <span>Pay {formatRupees(totalEstimate)} via QR / UPI app for an instant Paid Online Invoice.</span>
                  </div>
                </label>
              </div>

              {paymentMethod === "upi" && totalEstimate > 0 && (
                <div className="upi-pay-box">
                  <div className="upi-qr-wrap">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} alt={"UPI QR code for " + formatRupees(totalEstimate)} width={160} height={160} />
                    ) : (
                      <div className="upi-qr-fallback" aria-hidden="true" style={{ width: 160, height: 160 }} />
                    )}
                  </div>
                  <div className="upi-pay-details">
                    <strong>Scan &amp; pay {formatRupees(totalEstimate)}</strong>
                    <div className="upi-id-row">
                      <span>UPI ID: <code>{upiId}</code></span>
                      <button type="button" className="button button-outline button-small" onClick={copyUpiId}>
                        <Copy size={14} aria-hidden="true" /> {copiedUpi ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <a href={upiUri} className="button button-lime button-small">Open UPI app (GPay / PhonePe / Paytm)</a>
                    <label>
                      UPI Transaction ID / UTR Reference
                      <input
                        value={upiRef}
                        onChange={(e) => setUpiRef(e.target.value)}
                        placeholder="e.g. 435198201122"
                        maxLength={48}
                        required
                      />
                    </label>
                  </div>
                </div>
              )}

              {paymentMethod === "cash" && (
                <p className="cash-mode-note">
                  <strong>No bill is generated at booking for Cash on Service.</strong> Once you pay cash to the technician, your official <strong>Offline Cash Receipt (INV-OFF-...)</strong> unlocks in <em>My Services</em>.
                </p>
              )}
            </fieldset>
          </div>
        )}

        {message && <p className="form-error" role="alert">{message}</p>}
        <div className="booking-form-footer">
          {step > 0 && <button type="button" className="button button-outline" onClick={() => move(step - 1)}>Back</button>}
          <button type="submit" className="button button-dark" disabled={(step === 0 && !isPhoneVerified) || submitting}>
            {step === 0
              ? "Continue to wash & extras"
              : step === 1
              ? "Continue to location & payment"
              : submitting
              ? "Confirming..."
              : paymentMethod === "upi"
              ? "Verify UPI & Generate Bill"
              : "Confirm Cash Booking"}
          </button>
        </div>
      </form>

      <aside className="booking-summary paper-card" data-reveal>
        <h2>Visit &amp; bill summary</h2>
        <div className="summary-service">
          <div className="service-emblem"><CarFront size={24} aria-hidden="true" /></div>
          <div>
            <strong>{copy.name}</strong>
            <span>{vehicle.name}{vehicleNumber ? ` (${vehicleNumber})` : ""} · {formatRupees(baseEstimate)}</span>
          </div>
        </div>

        {chosenAddons.length > 0 && (
          <div className="summary-addons">
            <span className="summary-addons-title">Added extra services</span>
            <ul>
              {chosenAddons.map((addon) => (
                <li key={addon.id}>
                  <span>{addon.name}</span>
                  <div>
                    <strong>+{formatRupees(addon.price)}</strong>
                    <button
                      type="button"
                      className="summary-addon-del"
                      aria-label={"Remove " + addon.name}
                      onClick={() => removeAddonById(addon.id)}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {discountAmount > 0 && (
          <p className="summary-detail" style={{ color: "var(--success)", fontWeight: 700 }}>
            <Tag size={16} aria-hidden="true" /> Discount ({activeSub ? activeSub.planName : appliedCoupon?.code}): −{formatRupees(discountAmount)}
          </p>
        )}

        {isPhoneVerified && <p className="summary-detail"><ShieldCheck size={18} aria-hidden="true" />Verified · +91 {phone}</p>}
        {area && <p className="summary-detail"><MapPin size={18} aria-hidden="true" />{address.trim() ? address.trim() + ", " : ""}{area.name}, {pin}</p>}
        {selectedStaffObj && <p className="summary-detail"><UserCheck size={18} aria-hidden="true" />Selected staff: <strong>{selectedStaffObj.name}</strong></p>}
        {slot && date && <p className="summary-detail"><CalendarDays size={18} aria-hidden="true" />{dayLabel(date)} · {slot.label}</p>}

        <div className="estimate">
          <div><span>Total bill amount</span><strong className="summary-price" key={totalEstimate}>{formatRupees(totalEstimate)}</strong></div>
          <p>
            {paymentMethod === "upi"
              ? "Instant Online Payment Invoice (INV-ONL-...) PDF"
              : "Offline Cash Receipt generates after technician collects cash"}
          </p>
        </div>
        <p className="preview-caption">Includes a 4-digit Wash Start OTP for secure doorstep handover.</p>
      </aside>
    </div>
  );
}
