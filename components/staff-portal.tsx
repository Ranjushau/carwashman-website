"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertTriangle,
  Banknote,
  CalendarDays,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coins,
  Download,
  KeyRound,
  LogOut,
  Menu,
  X,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Power,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Upload,
  UserPlus,
  Wrench,
} from "lucide-react";
import { dayLabel, formatRupees, nextVisitStatus, statusNames } from "@/lib/catalog";
import {
  collectCashPayment,
  loginStaffAccount,
  logoutStaffAccount,
  registerStaffAccount,
  respondToBookingRequest,
  sendStaffOtp,
  setBookingStatus,
  setStaffAvailability,
  uploadWashPhoto,
  getBillPdfUrl,
  toggleBookingChecklist,
  addOnsiteAddon,
  useDemoStore,
  useClientReady,
  useStaffSession,
  verifyStaffOtp,
  type SettlementRecord,
  type BillRecord,
  type Booking,
  type StaffMember,
} from "@/lib/demo-store";

interface StaffSummary {
  todayDate: string;
  todayWashes: number;
  todayCompleted: number;
  todayOnlineCount: number;
  todayOnlineAmount: number;
  todayCodCount: number;
  todayCodCollectedAmount: number;
  todayEarnings: number;
  totalWashes: number;
  completedWashes: number;
  activeWashes: number;
  onlineJobsCount: number;
  onlineAmount: number;
  codJobsCount: number;
  codPaidCount: number;
  codPendingCount: number;
  cashCollected: number;
  grossRevenue: number;
  commissionRate: number;
  totalEarnings: number;
  platformShare: number;
  unsettledCashInHand?: number;
  netSettlement: number;
}

interface DailyRow {
  date: string;
  totalWashes: number;
  completedWashes: number;
  onlineCount: number;
  onlineAmount: number;
  codCount: number;
  codPaidCount: number;
  cashCollected: number;
  grossAmount: number;
  earnings: number;
}

interface StaffTransaction {
  id: string;
  bookingId: string;
  billNo: string;
  date: string;
  timestamp: string;
  customer: string;
  phone: string;
  vehicle: string;
  packageName: string;
  addonsCount: number;
  paymentMethod: "upi" | "cash";
  paymentStatus: "paid" | "pending";
  status: string;
  grossAmount: number;
  earnings: number;
  collectedBy: string;
}

interface StaffDashboardData {
  staff: StaffMember;
  incomingRequests?: Booking[];
  bookings: Booking[];
  bills: BillRecord[];
  cashCollected: number;
  cashJobsCount: number;
  summary: StaffSummary;
  settlements?: SettlementRecord[];
  dailyBreakdown: DailyRow[];
  transactions: StaffTransaction[];
}

function formatDateTime(iso?: string) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function StaffCollectionPortal() {
  const { areas } = useDemoStore();
  const ready = useClientReady();
  const session = useStaffSession();
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [dashTab, setDashTab] = useState<"jobs" | "daily" | "transactions">("jobs");
  const [staffDrawerOpen, setStaffDrawerOpen] = useState(false);

  // Login state
  const [loginPhone, setLoginPhone] = useState("");
  const [loginPin, setLoginPin] = useState("");

  // Registration state
  const [legalName, setLegalName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneOtpInput, setPhoneOtpInput] = useState("");
  const [phoneDemoOtp, setPhoneDemoOtp] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(false);

  const [email, setEmail] = useState("");
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpInput, setEmailOtpInput] = useState("");
  const [emailDemoOtp, setEmailDemoOtp] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);

  const [otpBusy, setOtpBusy] = useState<"phone" | "email" | "">("");

  const [aadhaar, setAadhaar] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [role, setRole] = useState("Doorstep wash technician");
  const [selectedAreas, setSelectedAreas] = useState<string[]>(["700019", "700020"]);
  const [photoDataUrl, setPhotoDataUrl] = useState("");

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  // Dashboard state
  const [dashboard, setDashboard] = useState<StaffDashboardData | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [startOtpInputs, setStartOtpInputs] = useState<Record<string, string>>({});
  const [addonPicks, setAddonPicks] = useState<Record<string, string>>({});
  const { addons: catalogAddons } = useDemoStore();

  async function handleToggleChecklist(bookingId: string, itemId: string, done: boolean) {
    const res = await toggleBookingChecklist(bookingId, itemId, done, false);
    if (!res.ok) {
      setNotice(res.error || "Could not update SOP checklist.");
      return;
    }
    await loadDashboard();
  }

  async function handleAddOnsiteExtra(bookingId: string) {
    const addonId = addonPicks[bookingId] || "";
    if (!addonId) return;
    const res = await addOnsiteAddon(bookingId, addonId, false);
    if (!res.ok) {
      setNotice(res.error || "Could not add on-site extra.");
      return;
    }
    setAddonPicks((prev) => ({ ...prev, [bookingId]: "" }));
    setNotice("On-site extra added to booking & total updated.");
    await loadDashboard();
  }

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const loadDashboard = useCallback(async () => {
    if (!session?.token) {
      setDashboard(null);
      return;
    }
    setLoadingDash(true);
    try {
      const res = await fetch("/api/staff/dashboard", {
        headers: { Authorization: "Bearer " + session.token },
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as StaffDashboardData;
        setDashboard(json);
      } else if (res.status === 401) {
        await logoutStaffAccount();
        setDashboard(null);
      }
    } finally {
      setLoadingDash(false);
    }
  }, [session?.token]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleSendOtp(type: "phone" | "email") {
    setAuthError("");
    const target = type === "phone" ? regPhone : email.trim().toLowerCase();
    if (type === "phone" && !/^[6-9]\d{9}$/.test(target)) {
      setAuthError("Enter a valid 10-digit Indian mobile number first.");
      return;
    }
    if (type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      setAuthError("Enter a valid email address first.");
      return;
    }
    setOtpBusy(type);
    const res = await sendStaffOtp(type, target);
    setOtpBusy("");
    if (!res.ok) {
      setAuthError(res.error || "Failed to send OTP.");
      return;
    }
    if (type === "phone") {
      setPhoneOtpSent(true);
      setPhoneDemoOtp(res.demoOtp || "");
    } else {
      setEmailOtpSent(true);
      setEmailDemoOtp(res.demoOtp || "");
    }
  }

  async function handleVerifyOtp(type: "phone" | "email") {
    setAuthError("");
    const target = type === "phone" ? regPhone : email.trim().toLowerCase();
    const otp = type === "phone" ? phoneOtpInput.trim() : emailOtpInput.trim();
    if (otp.length !== 6) {
      setAuthError(`Enter the 6-digit ${type} OTP.`);
      return;
    }
    setOtpBusy(type);
    const res = await verifyStaffOtp(type, target, otp);
    setOtpBusy("");
    if (!res.ok) {
      setAuthError(res.error || "Invalid OTP.");
      return;
    }
    if (type === "phone") {
      setPhoneVerified(true);
      setPhoneOtpSent(false);
      setPhoneDemoOtp("");
      setPhoneOtpInput("");
    } else {
      setEmailVerified(true);
      setEmailOtpSent(false);
      setEmailDemoOtp("");
      setEmailOtpInput("");
    }
  }

  async function startCamera() {
    setCameraError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("Live camera is not supported in this browser. Use photo upload below.");
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError("Could not open camera (permission denied or no webcam found). You can upload a live photo below.");
    }
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    const maxW = 480;
    const scale = Math.min(1, maxW / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setPhotoDataUrl(canvas.toDataURL("image/jpeg", 0.78));
    stopCamera();
  }

  function handleFileFallback(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setCameraError("Please select an image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxW = 480;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setPhotoDataUrl(canvas.toDataURL("image/jpeg", 0.78));
        setCameraError("");
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  }

  function toggleAreaPin(pin: string) {
    setSelectedAreas((prev) =>
      prev.includes(pin) ? prev.filter((p) => p !== pin) : [...prev, pin]
    );
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    const res = await loginStaffAccount(loginPhone.trim(), loginPin.trim());
    setAuthBusy(false);
    if (!res.ok) {
      setAuthError(res.error || "Invalid mobile number or PIN.");
      return;
    }
    setLoginPhone("");
    setLoginPin("");
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    if (legalName.trim().length < 2) {
      setAuthError("Enter your full legal name (as on Aadhaar).");
      return;
    }
    if (!phoneVerified) {
      setAuthError("Please verify your mobile number via OTP first.");
      return;
    }
    if (!emailVerified) {
      setAuthError("Please verify your email address via OTP first.");
      return;
    }
    if (!/^\d{12}$/.test(aadhaar)) {
      setAuthError("Enter a valid 12-digit Aadhaar card number.");
      return;
    }
    if (!/^\d{4,6}$/.test(pinCode)) {
      setAuthError("Set a 4 to 6 digit Staff Login PIN.");
      return;
    }
    if (!photoDataUrl.startsWith("data:image/")) {
      setAuthError("Please capture your live camera photo before submitting KYC.");
      return;
    }
    if (!selectedAreas.length) {
      setAuthError("Select at least one service area PIN code.");
      return;
    }

    setAuthBusy(true);
    const res = await registerStaffAccount({
      legalName: legalName.trim(),
      phone: regPhone,
      email: email.trim().toLowerCase(),
      aadhaar,
      pinCode,
      role: role.trim() || "Doorstep wash technician",
      areas: selectedAreas,
      photo: photoDataUrl,
    });
    setAuthBusy(false);
    if (!res.ok) {
      setAuthError(res.error || "Could not complete staff registration.");
      return;
    }
    stopCamera();
  }

  async function handleRespondRequest(bookingId: string, action: "accept" | "decline") {
    setNotice("");
    setBusyId(bookingId);
    const res = await respondToBookingRequest(bookingId, action);
    setBusyId("");
    if (!res.ok) {
      setNotice(res.error || "Could not update booking request.");
      return;
    }
    setNotice(
      action === "accept"
        ? `Service ${bookingId} accepted! Your phone number is now visible to the customer on their Track page.`
        : `Booking ${bookingId} declined — it remains open for other area staff or Admin.`
    );
    await loadDashboard();
  }

  async function handleCollectCash(bookingId: string) {
    const activeStaff = dashboard?.staff || session?.staff;
    if (!activeStaff) return;
    setNotice("");
    setBusyId(bookingId);
    const res = await collectCashPayment(
      bookingId,
      activeStaff.id,
      activeStaff.legalName || activeStaff.name,
      false
    );
    setBusyId("");
    if (!res.ok) {
      setNotice(res.error || "Could not mark cash collected.");
      return;
    }
    setNotice(
      `Marked as Paid! Official Offline Cash Bill ${res.bill?.billNo || ""} generated and automatically synced to Admin Panel.`
    );
    await loadDashboard();
  }

  async function handleToggleAvailability() {
    const activeStaff = dashboard?.staff || session?.staff;
    if (!activeStaff) return;
    const nextAvail = activeStaff.available === false ? true : false;
    await setStaffAvailability(activeStaff.id, nextAvail, false);
    await loadDashboard();
  }

  async function handleAdvanceStatus(bookingId: string, currentStatus: Booking["status"]) {
    const next = nextVisitStatus(currentStatus);
    if (!next) return;
    setNotice("");
    const otp = next === "in-service" ? (startOtpInputs[bookingId] || "") : undefined;
    const res = await setBookingStatus(bookingId, next, false, otp);
    if (!res.ok) {
      setNotice(res.error || "Could not update status.");
      return;
    }
    setNotice(`Status updated to: ${statusNames[next]}`);
    await loadDashboard();
  }

  function handleJobPhotoUpload(bookingId: string, kind: "before" | "after", event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 640 / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
        const res = await uploadWashPhoto(bookingId, kind, dataUrl, false);
        if (res.ok) {
          setNotice(`${kind === "before" ? "Before-wash" : "After-wash"} photo uploaded for ${bookingId}!`);
          await loadDashboard();
        }
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  }

  // Unauthenticated view: Staff Login or Join as Staff (with Phone + Email OTP)
  if (!ready) {
    return (
      <div className="my-services-wrap">
        <div className="paper-card table-empty"><p>Loading Staff Portal...</p></div>
      </div>
    );
  }

  if (!session?.staff) {
    return (
      <div className="my-services-wrap">
        <div className="paper-card my-services-auth" data-reveal>
          <div className="staff-auth-tabs" role="tablist" aria-label="Staff portal access">
            <button
              type="button"
              role="tab"
              aria-selected={authMode === "login"}
              className={"button button-small " + (authMode === "login" ? "button-dark" : "button-outline")}
              onClick={() => { setAuthMode("login"); setAuthError(""); stopCamera(); }}
            >
              <KeyRound size={15} aria-hidden="true" /> Staff Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === "register"}
              className={"button button-small " + (authMode === "register" ? "button-dark" : "button-outline")}
              onClick={() => { setAuthMode("register"); setAuthError(""); }}
            >
              <UserPlus size={15} aria-hidden="true" /> Join as Staff (KYC)
            </button>
          </div>

          {authMode === "login" ? (
            <form className="form-group" onSubmit={handleLogin}>
              <h2>Technician Sign In</h2>
              <p className="subtle">Sign in with your registered mobile number and Staff PIN to view your assigned customers, daily washes, earnings &amp; cash transactions.</p>
              <div className="form-row">
                <label>
                  Registered mobile number
                  <div className="phone-field">
                    <span>+91</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      pattern="[6-9][0-9]{9}"
                      value={loginPhone}
                      onChange={(e) => setLoginPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder="10-digit mobile"
                      required
                    />
                  </div>
                </label>
                <label>
                  Staff PIN (4-6 digits)
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={loginPin}
                    onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="e.g. 1111"
                    required
                  />
                </label>
              </div>
              {authError && <p className="form-error" role="alert">{authError}</p>}
              <div className="my-services-auth-actions">
                <button type="submit" className="button button-dark" disabled={authBusy}>
                  {authBusy ? "Signing in..." : "Sign in to Staff Portal"}
                </button>
                <button
                  type="button"
                  className="text-link plain-link"
                  onClick={() => {
                    setLoginPhone("9830100001");
                    setLoginPin("1111");
                  }}
                >
                  Fill demo staff (Sudipto · 9830100001 / 1111)
                </button>
              </div>
            </form>
          ) : (
            <form className="form-group" onSubmit={handleRegister}>
              <h2>Join CarWashMan as Service Staff</h2>
              <p className="subtle">Verify your Mobile &amp; Email via OTP, enter Aadhaar &amp; capture a live camera photo. Once Admin approves your KYC, you will start receiving wash bookings.</p>

              <label>
                Legal full name (as on Aadhaar)
                <input value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="e.g. Subhajit Mondal" minLength={2} maxLength={70} required />
              </label>

              {/* Phone OTP Verification Box */}
              <div className="staff-otp-card">
                <div className="staff-otp-row">
                  <label style={{ flex: 1 }}>
                    Mobile number (OTP required)
                    <div className="phone-field">
                      <span>+91</span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        pattern="[6-9][0-9]{9}"
                        value={regPhone}
                        disabled={phoneVerified}
                        onChange={(e) => {
                          setRegPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                          setPhoneOtpSent(false);
                          setPhoneDemoOtp("");
                        }}
                        placeholder="10-digit mobile"
                        required
                      />
                    </div>
                  </label>
                  {phoneVerified ? (
                    <span className="status status-completed" style={{ alignSelf: "flex-end", marginBottom: 4 }}>
                      <ShieldCheck size={14} aria-hidden="true" style={{ marginRight: 4 }} /> Phone Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="button button-dark button-small"
                      style={{ alignSelf: "flex-end" }}
                      disabled={otpBusy === "phone"}
                      onClick={() => void handleSendOtp("phone")}
                    >
                      {otpBusy === "phone" ? "Sending..." : phoneOtpSent ? "Resend OTP" : "Send Phone OTP"}
                    </button>
                  )}
                </div>
                {phoneOtpSent && !phoneVerified && (
                  <div className="otp-verify-row" style={{ marginTop: "0.65rem" }}>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={phoneOtpInput}
                      onChange={(e) => setPhoneOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="6-digit Phone OTP"
                    />
                    <button type="button" className="button button-lime button-small" disabled={otpBusy === "phone"} onClick={() => void handleVerifyOtp("phone")}>
                      Verify Phone
                    </button>
                    {phoneDemoOtp && <span className="otp-demo-hint" style={{ margin: 0 }}>Test OTP: <strong>{phoneDemoOtp}</strong></span>}
                  </div>
                )}
              </div>

              {/* Email OTP Verification Box */}
              <div className="staff-otp-card">
                <div className="staff-otp-row">
                  <label style={{ flex: 1 }}>
                    Email address (OTP required)
                    <input
                      type="email"
                      value={email}
                      disabled={emailVerified}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setEmailOtpSent(false);
                        setEmailDemoOtp("");
                      }}
                      placeholder="name@example.com"
                      maxLength={90}
                      required
                    />
                  </label>
                  {emailVerified ? (
                    <span className="status status-completed" style={{ alignSelf: "flex-end", marginBottom: 4 }}>
                      <Mail size={14} aria-hidden="true" style={{ marginRight: 4 }} /> Email Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="button button-dark button-small"
                      style={{ alignSelf: "flex-end" }}
                      disabled={otpBusy === "email"}
                      onClick={() => void handleSendOtp("email")}
                    >
                      {otpBusy === "email" ? "Sending..." : emailOtpSent ? "Resend OTP" : "Send Email OTP"}
                    </button>
                  )}
                </div>
                {emailOtpSent && !emailVerified && (
                  <div className="otp-verify-row" style={{ marginTop: "0.65rem" }}>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={emailOtpInput}
                      onChange={(e) => setEmailOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="6-digit Email OTP"
                    />
                    <button type="button" className="button button-lime button-small" disabled={otpBusy === "email"} onClick={() => void handleVerifyOtp("email")}>
                      Verify Email
                    </button>
                    {emailDemoOtp && <span className="otp-demo-hint" style={{ margin: 0 }}>Test OTP: <strong>{emailDemoOtp}</strong></span>}
                  </div>
                )}
              </div>

              <div className="form-row">
                <label>
                  Aadhaar card number (12 digits)
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{12}"
                    maxLength={12}
                    value={aadhaar}
                    onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, "").slice(0, 12))}
                    placeholder="12-digit Aadhaar number"
                    required
                  />
                </label>
                <label>
                  Create Staff Login PIN (4-6 digits)
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="e.g. 4321"
                    required
                  />
                </label>
              </div>

              <label>
                Specialty / role
                <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Doorstep wash technician" maxLength={60} />
              </label>

              <fieldset className="slot-set">
                <legend>Service area PIN codes you cover</legend>
                <div className="staff-area-checks">
                  {areas.filter((a) => a.active).map((area) => {
                    const checked = selectedAreas.includes(area.pin);
                    return (
                      <label key={area.pin} className={checked ? "selected-slot" : ""}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAreaPin(area.pin)}
                        />
                        {area.name} ({area.pin})
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="staff-camera-box">
                <div className="staff-camera-head">
                  <Camera size={18} aria-hidden="true" />
                  <div>
                    <strong>Live Real Photo Capture (Mandatory)</strong>
                    <p className="subtle" style={{ fontSize: "0.84rem" }}>Open your camera to take a real-time selfie for Admin KYC approval.</p>
                  </div>
                </div>

                {cameraActive && (
                  <div className="staff-camera-preview">
                    <video ref={videoRef} autoPlay playsInline muted className="staff-video-feed" />
                    <div className="staff-camera-actions">
                      <button type="button" className="button button-lime button-small" onClick={capturePhoto}>
                        <Camera size={15} aria-hidden="true" /> Capture Real Photo
                      </button>
                      <button type="button" className="button button-outline button-small" onClick={stopCamera}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {!cameraActive && photoDataUrl && (
                  <div className="staff-captured-wrap">
                    <img src={photoDataUrl} alt="Captured live staff photo" className="staff-captured-img" />
                    <div className="staff-camera-actions">
                      <span className="status status-completed"><CheckCircle2 size={14} aria-hidden="true" style={{ marginRight: 4 }} /> Live photo ready</span>
                      <button type="button" className="button button-outline button-small" onClick={() => { setPhotoDataUrl(""); void startCamera(); }}>
                        <RefreshCw size={14} aria-hidden="true" /> Retake with camera
                      </button>
                    </div>
                  </div>
                )}

                {!cameraActive && !photoDataUrl && (
                  <div className="staff-camera-actions">
                    <button type="button" className="button button-dark button-small" onClick={() => void startCamera()}>
                      <Camera size={15} aria-hidden="true" /> Open Live Camera
                    </button>
                    <label className="button button-outline button-small staff-upload-fallback">
                      <Upload size={14} aria-hidden="true" /> Upload / Mobile Camera
                      <input type="file" accept="image/*" capture="user" onChange={handleFileFallback} hidden />
                    </label>
                  </div>
                )}

                {cameraError && <p className="form-error" style={{ marginTop: "0.5rem" }}>{cameraError}</p>}
              </div>

              {authError && <p className="form-error" role="alert">{authError}</p>}
              <button type="submit" className="button button-dark" disabled={authBusy || !phoneVerified || !emailVerified}>
                {authBusy ? "Submitting KYC..." : "Submit KYC for Admin Approval"}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const staffProfile = dashboard?.staff || session.staff;
  const approvalStatus = staffProfile.approvalStatus || "approved";
  const isApproved = approvalStatus === "approved";
  const isAvailable = staffProfile.available !== false;
  const incomingRequests = dashboard?.incomingRequests ?? [];
  const staffBookings = dashboard?.bookings ?? [];
  const staffBills = dashboard?.bills ?? [];
  const summary = dashboard?.summary;
  const dailyBreakdown = dashboard?.dailyBreakdown ?? [];
  const transactions = dashboard?.transactions ?? [];

  return (
    <div className="my-services-wrap">
      {/* Staff Portal Sticky Navbar with Right Offcanvas Menu */}
      <div className="paper-card staff-portal-navbar">
        <div className="staff-navbar-left">
          <span className={"staff-status-dot " + (isAvailable ? "online" : "offline")} aria-hidden="true" />
          <div style={{ minWidth: 0 }}>
            <strong>{staffProfile.legalName || staffProfile.name}</strong>
            <span className="subtle">
              {dashTab === "jobs" ? `Assigned Jobs (${staffBookings.length}${incomingRequests.length ? ` · ${incomingRequests.length} New` : ""})` : dashTab === "daily" ? "Per-Day Report" : "Transactions & Settlements"}
            </span>
          </div>
        </div>
        <div className="staff-navbar-right">
          {isApproved && (
            <button
              type="button"
              className={"button button-small " + (isAvailable ? "button-lightgreen" : "button-outline")}
              onClick={() => void handleToggleAvailability()}
            >
              <Power size={14} aria-hidden="true" /> {isAvailable ? "On Duty" : "Busy"}
            </button>
          )}
          <button
            type="button"
            className="button button-dark button-small"
            onClick={() => setStaffDrawerOpen(true)}
            aria-label="Open Staff Portal navigation drawer"
            aria-expanded={staffDrawerOpen}
          >
            <Menu size={16} aria-hidden="true" /> Staff Menu
          </button>
        </div>
      </div>

      {/* Right Offcanvas Drawer for Staff Portal */}
      {staffDrawerOpen && (
        <div className="staff-offcanvas-backdrop" onClick={() => setStaffDrawerOpen(false)} role="presentation">
          <aside
            className="staff-offcanvas-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Staff Portal menu"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="staff-offcanvas-head">
              <div>
                <span className="studio-kicker" style={{ fontSize: "0.74rem" }}>Staff Portal Menu</span>
                <strong>{staffProfile.legalName || staffProfile.name}</strong>
                <span className="subtle" style={{ display: "block", fontSize: "0.8rem" }}>+91 {staffProfile.phone}</span>
              </div>
              <button type="button" className="cwm-modal-close" onClick={() => setStaffDrawerOpen(false)} aria-label="Close staff menu">
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {isApproved && (
              <nav className="staff-offcanvas-nav" aria-label="Staff sections">
                <button
                  type="button"
                  className={"staff-offcanvas-link" + (dashTab === "jobs" ? " active" : "")}
                  onClick={() => { setDashTab("jobs"); setStaffDrawerOpen(false); }}
                >
                  <Wrench size={16} aria-hidden="true" />
                  <span>Customer Jobs ({staffBookings.length}{incomingRequests.length ? ` · ${incomingRequests.length} New` : ""})</span>
                </button>
                <button
                  type="button"
                  className={"staff-offcanvas-link" + (dashTab === "daily" ? " active" : "")}
                  onClick={() => { setDashTab("daily"); setStaffDrawerOpen(false); }}
                >
                  <CalendarDays size={16} aria-hidden="true" />
                  <span>Per-Day Report ({dailyBreakdown.length})</span>
                </button>
                <button
                  type="button"
                  className={"staff-offcanvas-link" + (dashTab === "transactions" ? " active" : "")}
                  onClick={() => { setDashTab("transactions"); setStaffDrawerOpen(false); }}
                >
                  <Receipt size={16} aria-hidden="true" />
                  <span>Transaction History ({transactions.length})</span>
                </button>
              </nav>
            )}

            <div className="staff-offcanvas-footer">
              {isApproved && (
                <button
                  type="button"
                  className={"button button-small " + (isAvailable ? "button-lightgreen" : "button-outline")}
                  onClick={() => { void handleToggleAvailability(); setStaffDrawerOpen(false); }}
                >
                  <Power size={15} aria-hidden="true" /> {isAvailable ? "Available for duty" : "Marked Busy"}
                </button>
              )}
              <button
                type="button"
                className="button button-outline button-small"
                onClick={() => { void loadDashboard(); setStaffDrawerOpen(false); }}
              >
                <RefreshCw size={14} aria-hidden="true" /> Refresh Dashboard
              </button>
              <button
                type="button"
                className="button button-outline button-small"
                onClick={() => { setStaffDrawerOpen(false); void logoutStaffAccount(); }}
              >
                <LogOut size={15} aria-hidden="true" /> Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="paper-card my-services-banner" data-reveal>
        <div className="staff-profile-head">
          {staffProfile.photo ? (
            <img src={staffProfile.photo} alt={staffProfile.legalName || staffProfile.name} className="staff-avatar staff-avatar-lg" />
          ) : (
            <span className="service-emblem" style={{ width: 58, height: 58 }}><Wrench size={24} aria-hidden="true" /></span>
          )}
          <div>
            <span className="studio-kicker">
              <ShieldCheck size={16} aria-hidden="true" />{" "}
              {isApproved ? "Admin Approved Staff" : approvalStatus === "rejected" ? "KYC Rejected" : "KYC Pending Approval"} · +91 {staffProfile.phone}
            </span>
            <h2>{staffProfile.legalName || staffProfile.name}</h2>
            <p className="subtle">
              {staffProfile.role} · {staffProfile.email || "Verified Email"} · Areas: {(staffProfile.areas || []).join(", ") || "All"}
            </p>
          </div>
        </div>
        <div className="my-services-banner-actions">
          {isApproved && (
            <button
              type="button"
              className={"button button-small " + (isAvailable ? "button-lightgreen" : "button-outline")}
              onClick={() => void handleToggleAvailability()}
            >
              <Power size={15} aria-hidden="true" /> {isAvailable ? "Available for duty" : "Marked Busy"}
            </button>
          )}
          <button type="button" className="button button-outline button-small" onClick={() => void loadDashboard()}>
            <RefreshCw size={14} aria-hidden="true" /> Refresh
          </button>
          <button type="button" className="button button-outline button-small" onClick={() => void logoutStaffAccount()}>
            <LogOut size={15} aria-hidden="true" /> Sign out
          </button>
        </div>
      </div>

      {/* Pending / Rejected Gate */}
      {!isApproved ? (
        <div className="paper-card staff-approval-gate" data-reveal>
          <AlertTriangle size={34} aria-hidden="true" style={{ color: approvalStatus === "rejected" ? "var(--danger, #dc2626)" : "#d97706" }} />
          <h2>{approvalStatus === "rejected" ? "Your Staff KYC Application Was Rejected" : "Waiting for Admin KYC Approval"}</h2>
          <p className="subtle" style={{ maxWidth: 560, margin: "0 auto" }}>
            {approvalStatus === "rejected"
              ? (staffProfile.approvalNote || "Please contact the CarWashMan operations team for details about your KYC documents.")
              : "Your Verified Phone, Verified Email, Aadhaar, and Live Camera Photo have been submitted. Once Admin approves your account, customers in your area will see your name and you will start receiving wash bookings here."}
          </p>
          <button type="button" className="button button-dark button-small" onClick={() => void loadDashboard()}>
            <RefreshCw size={15} aria-hidden="true" /> Check approval status
          </button>
        </div>
      ) : (
        <>
          {/* Rich Staff Earnings, Today & Payment Summary */}
          <div className="metrics-grid metrics-grid-6" data-stagger>
            <div className="paper-card metric" data-pointer-surface="tilt3d">
              <span className="service-emblem"><CalendarDays size={20} aria-hidden="true" /></span>
              <strong>{summary?.todayWashes ?? 0}</strong>
              <span>Today&apos;s washes ({summary?.todayCompleted ?? 0} done)</span>
            </div>
            <div className="paper-card metric" data-pointer-surface="tilt3d">
              <span className="service-emblem"><TrendingUp size={20} aria-hidden="true" /></span>
              <strong>{formatRupees(summary?.todayEarnings ?? 0)}</strong>
              <span>Earned today ({summary?.commissionRate ?? 70}%)</span>
            </div>
            <div className="paper-card metric" data-pointer-surface="tilt3d">
              <span className="service-emblem"><Coins size={20} aria-hidden="true" /></span>
              <strong>{formatRupees(summary?.totalEarnings ?? 0)}</strong>
              <span>Total earnings ({summary?.commissionRate ?? 70}%)</span>
            </div>
            <div className="paper-card metric" data-pointer-surface="tilt3d">
              <span className="service-emblem"><Banknote size={20} aria-hidden="true" /></span>
              <strong>{formatRupees(summary?.cashCollected ?? 0)}</strong>
              <span>Cash collected ({summary?.codPaidCount ?? 0} COD)</span>
            </div>
            <div className="paper-card metric" data-pointer-surface="tilt3d">
              <span className="service-emblem"><QrCode size={20} aria-hidden="true" /></span>
              <strong>{formatRupees(summary?.onlineAmount ?? 0)}</strong>
              <span>Online UPI ({summary?.onlineJobsCount ?? 0} jobs)</span>
            </div>
            <div className="paper-card metric" data-pointer-surface="tilt3d">
              <span className="service-emblem"><CheckCircle2 size={20} aria-hidden="true" /></span>
              <strong>{summary?.completedWashes ?? 0} / {summary?.totalWashes ?? 0}</strong>
              <span>Completed / total washes</span>
            </div>
          </div>

          {/* Earnings & Cash Settlement Strip */}
          {summary && (
            <div className="paper-card staff-settlement-strip" data-reveal>
              <div>
                <span className="subtle">Gross paid service value</span>
                <strong>{formatRupees(summary.grossRevenue)}</strong>
              </div>
              <div>
                <span className="subtle">Your earnings ({summary.commissionRate}%)</span>
                <strong style={{ color: "var(--success)" }}>{formatRupees(summary.totalEarnings)}</strong>
              </div>
              <div>
                <span className="subtle">Platform fee ({100 - summary.commissionRate}%)</span>
                <strong>{formatRupees(summary.platformShare)}</strong>
              </div>
              <div>
                <span className="subtle">Cash in hand (COD)</span>
                <strong>{formatRupees(summary.cashCollected)}</strong>
              </div>
              <div>
                <span className="subtle">{summary.netSettlement >= 0 ? "Company payout due to you" : "Cash to deposit to company"}</span>
                <strong style={{ color: summary.netSettlement >= 0 ? "var(--success)" : "#d97706" }}>
                  {formatRupees(Math.abs(summary.netSettlement))}
                </strong>
              </div>
            </div>
          )}

          {notice && (
            <p className="form-success" role="status">
              <CheckCircle2 size={17} aria-hidden="true" /> {notice}
            </p>
          )}

          {/* Staff Dashboard Navigation Tabs */}
          <div className="staff-auth-tabs" role="tablist" aria-label="Staff dashboard sections">
            <button
              type="button"
              role="tab"
              aria-selected={dashTab === "jobs"}
              className={"button button-small " + (dashTab === "jobs" ? "button-dark" : "button-outline")}
              onClick={() => setDashTab("jobs")}
            >
              <ClipboardList size={15} aria-hidden="true" /> Customer Jobs ({staffBookings.length}{incomingRequests.length ? ` · ${incomingRequests.length} New` : ""})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dashTab === "daily"}
              className={"button button-small " + (dashTab === "daily" ? "button-dark" : "button-outline")}
              onClick={() => setDashTab("daily")}
            >
              <CalendarDays size={15} aria-hidden="true" /> Daily Wash &amp; Earnings ({dailyBreakdown.length} days)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dashTab === "transactions"}
              className={"button button-small " + (dashTab === "transactions" ? "button-dark" : "button-outline")}
              onClick={() => setDashTab("transactions")}
            >
              <Receipt size={15} aria-hidden="true" /> Transaction History ({transactions.length})
            </button>
          </div>

          {dashTab === "jobs" && (
            loadingDash && !dashboard ? (
              <div className="paper-card table-empty"><p>Loading your customer bookings...</p></div>
            ) : (
              <div className="my-services-list" data-stagger>
                {incomingRequests.length > 0 && (
                  <section className="staff-incoming-section">
                    <div className="staff-incoming-head">
                      <h3><AlertTriangle size={18} aria-hidden="true" /> New Area Booking Requests ({incomingRequests.length})</h3>
                      <p className="subtle">Accept a request to lock it to your account and share your phone number on the customer&apos;s Track page, or Cancel to release it to other available staff / Admin.</p>
                    </div>
                    {incomingRequests.map((reqOrder) => {
                      const reqOnline = reqOrder.paymentMethod === "upi" || reqOrder.billType === "online";
                      return (
                        <article className="paper-card my-service-card staff-request-card" key={"req-" + reqOrder.id}>
                          <div className="track-heading">
                            <div>
                              <div className="service-badge-row">
                                <span className="status status-waiting">New Request</span>
                                <span className="subtle">{reqOrder.id}</span>
                                <span className={"bill-type-pill " + (reqOnline ? "bill-online" : "bill-offline")}>
                                  {reqOnline ? "Online UPI · Paid" : "Cash on Delivery"}
                                </span>
                              </div>
                              <h3>{reqOrder.customer}</h3>
                              <p className="summary-detail"><Wrench size={15} aria-hidden="true" /> <strong>{reqOrder.packageName}</strong> ({reqOrder.vehicle}{reqOrder.vehicleNumber ? ` · ${reqOrder.vehicleNumber}` : ""}) · {dayLabel(reqOrder.date)}, {reqOrder.slot}</p>
                              <p className="summary-detail"><MapPin size={15} aria-hidden="true" /> {reqOrder.address}, PIN {reqOrder.pin}</p>
                              {reqOrder.notes && (
                                <p className="summary-detail"><strong>Notes:</strong> {reqOrder.notes}</p>
                              )}
                              {(reqOrder.addons?.length ?? 0) > 0 && (
                                <div className="service-addons-tags">
                                  {reqOrder.addons!.map((a) => (
                                    <span key={a.id} className="addon-chip">+ {a.name} ({formatRupees(a.price)})</span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="my-service-right">
                              <strong>{formatRupees(reqOrder.estimate)}</strong>
                              <span className="subtle" style={{ fontSize: "0.8rem" }}>
                                Your share: {formatRupees(Math.round((reqOrder.estimate * (summary?.commissionRate ?? 70)) / 100))}
                              </span>
                              <div className="my-service-btn-stack">
                                <button
                                  type="button"
                                  className="button button-dark button-small"
                                  disabled={busyId === reqOrder.id}
                                  onClick={() => void handleRespondRequest(reqOrder.id, "accept")}
                                >
                                  <CheckCircle2 size={14} aria-hidden="true" />
                                  {busyId === reqOrder.id ? "Processing..." : "Accept Service"}
                                </button>
                                <button
                                  type="button"
                                  className="button button-outline button-small"
                                  disabled={busyId === reqOrder.id}
                                  onClick={() => void handleRespondRequest(reqOrder.id, "decline")}
                                >
                                  <X size={14} aria-hidden="true" /> Cancel / Decline
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </section>
                )}
                {!staffBookings.length && !incomingRequests.length && (
                  <div className="paper-card table-empty">
                    <Wrench size={32} aria-hidden="true" />
                    <h3>No customer bookings assigned yet</h3>
                    <p>When a customer books in your PIN area, the full request will appear here instantly for you to Accept or Cancel.</p>
                  </div>
                )}
                {staffBookings.map((order) => {
                  const bill = staffBills.find((b) => b.bookingId === order.id || b.billNo === order.billNo);
                  const billNo = bill?.billNo || order.billNo || "";
                  const isOnline = order.paymentMethod === "upi" || order.billType === "online";
                  const isCollected = order.payment === "cash" || order.payment === "upi" || order.paymentStatus === "paid";
                  const nextStatus = nextVisitStatus(order.status);

                  return (
                    <article className="paper-card my-service-card" key={order.id}>
                      <div className="track-heading">
                        <div>
                          <div className="service-badge-row">
                            <span className="subtle">{order.id}</span>
                            <span className={"bill-type-pill " + (isOnline ? "bill-online" : "bill-offline")}>
                              {isOnline ? <><QrCode size={13} aria-hidden="true" /> Online UPI · Paid</> : billNo ? <><Banknote size={13} aria-hidden="true" /> COD Paid · {billNo}</> : <><Clock size={13} aria-hidden="true" /> Cash on Delivery · Pending</>}
                            </span>
                          </div>
                          <h3>{order.customer}</h3>
                          <p className="summary-detail">
                            <Phone size={15} aria-hidden="true" />
                            <a className="text-link" href={"tel:+91" + order.phone}>+91 {order.phone} (Call customer)</a>
                          </p>
                          <p className="summary-detail"><Wrench size={15} aria-hidden="true" /> <strong>{order.packageName}</strong> ({order.vehicle}) · {dayLabel(order.date)}, {order.slot}</p>
                          <p className="summary-detail">
                            <MapPin size={15} aria-hidden="true" /> {order.address}, PIN {order.pin}
                          </p>
                          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.35rem" }}>
                            <a
                              className="button button-outline button-small"
                              href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${order.address}, ${order.pin}`)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Navigation size={13} aria-hidden="true" /> Navigate in Maps
                            </a>
                            <a
                              className="button button-outline button-small"
                              href={"https://wa.me/91" + order.phone + "?text=" + encodeURIComponent(`Hi ${order.customer}, this is ${staffProfile.legalName || staffProfile.name} from CarWashMan regarding your wash (${order.id}).`)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <MessageCircle size={13} aria-hidden="true" /> WhatsApp Customer
                            </a>
                          </div>
                          {order.notes && (
                            <p className="summary-detail" style={{ color: "var(--ink)" }}>
                              <strong>Gate / Parking Notes:</strong> {order.notes}
                            </p>
                          )}
                          {(order.addons?.length ?? 0) > 0 && (
                            <div className="service-addons-tags">
                              {order.addons!.map((a) => (
                                <span key={a.id} className="addon-chip">+ {a.name} ({formatRupees(a.price)})</span>
                              ))}
                            </div>
                          )}
                          {!isOnline && isCollected && (
                            <p className="payment-meta-line" style={{ color: "var(--success)" }}>
                              <ShieldCheck size={15} aria-hidden="true" style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} />
                              Cash collected by <strong>{order.collectedBy || staffProfile.legalName || staffProfile.name}</strong>
                            </p>
                          )}
                        </div>
                        <div className="my-service-right">
                          <span className={"status status-" + order.status}>{statusNames[order.status]}</span>
                          <strong>{formatRupees(order.estimate)}</strong>
                          <span className="subtle" style={{ fontSize: "0.8rem" }}>
                            Your share: {formatRupees(Math.round((order.estimate * (summary?.commissionRate ?? 70)) / 100))}
                          </span>
                          <div className="my-service-btn-stack">
                            {!isOnline && !isCollected && order.status !== "cancelled" && (
                              <button
                                type="button"
                                className="button button-lime button-small"
                                disabled={busyId === order.id}
                                onClick={() => void handleCollectCash(order.id)}
                              >
                                <Banknote size={15} aria-hidden="true" />
                                {busyId === order.id ? "Updating Admin..." : "Mark as Paid (Cash Collected)"}
                              </button>
                            )}
                            {nextStatus === "in-service" && !order.otpVerified ? (
                              <div className="staff-start-otp-box">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  maxLength={4}
                                  placeholder="4-digit Start OTP"
                                  value={startOtpInputs[order.id] || ""}
                                  onChange={(e) => setStartOtpInputs((prev) => ({ ...prev, [order.id]: e.target.value.replace(/\D/g, "").slice(0, 4) }))}
                                />
                                <button
                                  type="button"
                                  className="button button-dark button-small"
                                  onClick={() => void handleAdvanceStatus(order.id, order.status)}
                                >
                                  Verify OTP &amp; Start Wash
                                </button>
                              </div>
                            ) : nextStatus && order.status !== "cancelled" ? (
                              <button
                                type="button"
                                className="button button-outline button-small"
                                onClick={() => void handleAdvanceStatus(order.id, order.status)}
                              >
                                {nextStatus === "completed" ? "Mark as Done & Send Photo to Admin" : `Mark: ${statusNames[nextStatus]}`}
                              </button>
                            ) : null}
                            {order.status !== "cancelled" && (
                              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
                                <label className="button button-outline button-small staff-upload-fallback">
                                  <Camera size={13} aria-hidden="true" /> {order.beforePhoto ? "Retake Before (Admin)" : "Before Photo (Admin)"}
                                  <input type="file" accept="image/*" capture="environment" onChange={(e) => handleJobPhotoUpload(order.id, "before", e)} hidden />
                                </label>
                                <label className="button button-outline button-small staff-upload-fallback">
                                  <Camera size={13} aria-hidden="true" /> {order.afterPhoto ? "Retake Done Photo (Admin)" : "Done Photo (Admin Only)"}
                                  <input type="file" accept="image/*" capture="environment" onChange={(e) => handleJobPhotoUpload(order.id, "after", e)} hidden />
                                </label>
                              </div>
                            )}
                            {billNo && (
                              <a className="button button-dark button-small" href={getBillPdfUrl(billNo, "staff")}>
                                <Download size={14} aria-hidden="true" /> PDF Bill
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                                            {order.status !== "cancelled" && (
                        <div className="staff-sop-upsell-row" style={{ marginTop: "0.85rem", display: "grid", gap: "0.75rem" }}>
                          {order.checklist && order.checklist.length > 0 && (
                            <div className="track-addons-box" style={{ margin: 0 }}>
                              <h4 style={{ margin: "0 0 0.45rem", fontSize: "0.88rem" }}>
                                5-Point Wash Quality SOP ({order.checklist.filter((c) => c.done).length}/{order.checklist.length})
                              </h4>
                              <div style={{ display: "grid", gap: "0.3rem" }}>
                                {order.checklist.map((item) => (
                                  <label key={item.id} style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem", cursor: "pointer" }}>
                                    <input
                                      type="checkbox"
                                      checked={item.done}
                                      onChange={(e) => void handleToggleChecklist(order.id, item.id, e.target.checked)}
                                    />
                                    <span style={{ textDecoration: item.done ? "line-through" : "none", opacity: item.done ? 0.7 : 1 }}>{item.label}</span>
                                  </label>
                                ))}
                              </div>
                            </div>
                          )}
                          {!isCollected && catalogAddons.length > 0 && (
                            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                              <select
                                value={addonPicks[order.id] || ""}
                                onChange={(e) => setAddonPicks((prev) => ({ ...prev, [order.id]: e.target.value }))}
                                style={{ flex: "1 1 200px", maxWidth: "320px" }}
                              >
                                <option value="">+ Add on-site customer requested polish/extra...</option>
                                {catalogAddons
                                  .filter((a) => !(order.addons || []).some((oa) => oa.id === a.id))
                                  .map((a) => (
                                    <option key={a.id} value={a.id}>{a.name} (+{formatRupees(a.price)})</option>
                                  ))}
                              </select>
                              <button
                                type="button"
                                className="button button-outline button-small"
                                disabled={!addonPicks[order.id]}
                                onClick={() => void handleAddOnsiteExtra(order.id)}
                              >
                                Add Extra
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                      {(order.beforePhoto || order.afterPhoto) && (
                        <div className="before-after-box" style={{ marginTop: "0.8rem" }}>
                          <div className="before-after-grid">
                            {order.beforePhoto && <figure><img src={order.beforePhoto} alt="Before wash" /><figcaption>Before Wash</figcaption></figure>}
                            {order.afterPhoto && <figure><img src={order.afterPhoto} alt="After wash" /><figcaption>After Wash</figcaption></figure>}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )
          )}

          {dashTab === "daily" && (
            <section className="paper-card" style={{ padding: "1.4rem" }} data-reveal>
              <h3 style={{ marginBottom: "0.35rem" }}>Per-Day Wash, Payment &amp; Earnings Report</h3>
              <p className="subtle" style={{ marginBottom: "1rem", fontSize: "0.9rem" }}>Day-by-day summary of total washes, online UPI payments, Cash on Delivery (COD) collections, and your earnings.</p>
              {!dailyBreakdown.length ? (
                <div className="table-empty"><CalendarDays size={28} /><h3>No daily records yet</h3><p>Your day-wise wash counts and earnings will appear here.</p></div>
              ) : (
                <div className="table-scroll" tabIndex={0} role="region" aria-label="Daily staff performance table">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Washes (Done)</th>
                        <th scope="col">Online UPI</th>
                        <th scope="col">Cash on Delivery</th>
                        <th scope="col">Gross Paid</th>
                        <th scope="col">Your Earnings ({summary?.commissionRate ?? 70}%)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dailyBreakdown.map((row) => (
                        <tr key={row.date}>
                          <th scope="row">{dayLabel(row.date)}<span className="table-detail">{row.date}</span></th>
                          <td><strong>{row.totalWashes}</strong><span className="table-detail">{row.completedWashes} completed</span></td>
                          <td>{row.onlineCount} job(s)<span className="table-detail">{formatRupees(row.onlineAmount)}</span></td>
                          <td>{row.codCount} job(s)<span className="table-detail">{row.codPaidCount} paid · {formatRupees(row.cashCollected)}</span></td>
                          <td>{formatRupees(row.grossAmount)}</td>
                          <td><strong style={{ color: "var(--success)" }}>{formatRupees(row.earnings)}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {dashTab === "transactions" && (
            <section className="paper-card" style={{ padding: "1.4rem" }} data-reveal>
              <h3 style={{ marginBottom: "0.35rem" }}>Complete Transaction &amp; Payout History</h3>
              <p className="subtle" style={{ marginBottom: "1rem", fontSize: "0.9rem" }}>Every Online UPI and Cash on Delivery booking assigned to you, with payment status, your earnings, and PDF bill.</p>
              {!transactions.length ? (
                <div className="table-empty"><Receipt size={28} /><h3>No transactions yet</h3><p>Transactions will appear here once customers book your washes.</p></div>
              ) : (
                <div className="table-scroll" tabIndex={0} role="region" aria-label="Staff transaction history table">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">TXN / Booking</th>
                        <th scope="col">Customer</th>
                        <th scope="col">Mode</th>
                        <th scope="col">Status</th>
                        <th scope="col">Bill Amount</th>
                        <th scope="col">Your Earning</th>
                        <th scope="col">Receipt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.map((txn) => (
                        <tr key={txn.id}>
                          <th scope="row">{txn.id}<span className="table-detail">{txn.bookingId} · {formatDateTime(txn.timestamp)}</span></th>
                          <td>{txn.customer}<span className="table-detail">{txn.packageName}{txn.addonsCount ? ` +${txn.addonsCount} extra` : ""}</span></td>
                          <td>
                            <span className={"bill-type-pill " + (txn.paymentMethod === "upi" ? "bill-online" : "bill-offline")}>
                              {txn.paymentMethod === "upi" ? "Online UPI" : "Cash (COD)"}
                            </span>
                          </td>
                          <td>
                            <span className={"status " + (txn.paymentStatus === "paid" ? "status-completed" : "status-waiting")}>
                              {txn.paymentStatus === "paid" ? "Paid" : "Cash Pending"}
                            </span>
                          </td>
                          <td><strong>{formatRupees(txn.grossAmount)}</strong></td>
                          <td><strong style={{ color: "var(--success)" }}>{formatRupees(txn.earnings)}</strong></td>
                          <td>
                            {txn.billNo ? (
                              <a className="button button-dark button-small" href={getBillPdfUrl(txn.billNo, "staff")}>
                                <Download size={13} aria-hidden="true" /> PDF
                              </a>
                            ) : (
                              <span className="subtle" style={{ fontSize: "0.8rem" }}>Pending</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {(dashboard?.settlements?.length ?? 0) > 0 && (
                <div style={{ marginTop: "1.4rem" }}>
                  <h4 style={{ marginBottom: "0.5rem" }}>Office Cash Deposits &amp; Payout Settlements</h4>
                  <ul className="setting-list">
                    {dashboard!.settlements!.map((st) => (
                      <li key={st.id}>
                        <div>
                          <strong>{st.type === "payout" ? "Company Payout Received" : "Cash Deposited to Office"} · {formatRupees(st.amount)}</strong>
                          <span>{st.note} · {formatDateTime(st.settledAt)}</span>
                        </div>
                        <span className="status status-completed">{st.id}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
