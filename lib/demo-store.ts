"use client";

import { useSyncExternalStore } from "react";
import { initialAreas, initialSlots, nextVisitStatus, packages, sampleReviews, statusNames, type Payment, type Status } from "./catalog";

export interface BookingEvent {
  text: string;
  at: string;
}

export interface AddonItem {
  id: string;
  name: string;
  price: number;
  detail: string;
  categories: string[];
}

export interface SelectedAddon {
  id: string;
  name: string;
  price: number;
}

export interface BillRecord {
  billNo: string;
  billType: "online" | "offline";
  bookingId: string;
  issuedAt: string;
  customer: string;
  phone: string;
  address: string;
  pin: string;
  vehicle: string;
  packageName: string;
  basePrice: number;
  addons: SelectedAddon[];
  addonsTotal: number;
  total: number;
  bookedAt: string;
  visitDate: string;
  visitSlot: string;
  paymentMethod: "upi" | "cash";
  payment: Payment;
  paymentStatus: "paid" | "pending";
  upiId: string;
  upiRef: string;
  collectedBy: string;
  collectedByStaffId?: string;
  collectedAt: string;
}

export interface BookingInput {
  packageId: string;
  packageName: string;
  basePrice: number;
  addons: SelectedAddon[];
  estimate: number;
  vehicle: string;
  date: string;
  slot: string;
  customer: string;
  phone: string;
  pin: string;
  address: string;
  notes: string;
  paymentMethod: "upi" | "cash";
  upiRef?: string;
  preferredStaffId?: string;
  vehicleNumber?: string;
  couponCode?: string;
  subscriptionId?: string;
}

export interface Booking extends BookingInput {
  service: "car-wash";
  id: string;
  billNo?: string;
  billType?: "online" | "offline";
  addonsTotal?: number;
  status: Status;
  payment: Payment;
  paymentStatus?: "paid" | "pending";
  collectedBy?: string;
  collectedByStaffId?: string;
  collectedAt?: string;
  staffId: string;
  staffName?: string;
  staffPhone?: string;
  staffAccepted?: boolean;
  declinedByStaffIds?: string[];
  acceptedAt?: string;
  startOtp?: string;
  otpVerified?: boolean;
  beforePhoto?: string;
  afterPhoto?: string;
  couponCode?: string;
  discount?: number;
  refundStatus?: "" | "requested" | "refunded";
  cancelReason?: string;
  vehicleNumber?: string;
  checklist?: ChecklistItem[];
  pdfSig?: string;
  created: string;
  events: BookingEvent[];
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  detail: string;
  at: string;
}

export interface StaffMember {
  id: string;
  name: string;
  legalName?: string;
  role: string;
  phone?: string;
  email?: string;
  aadhaar?: string;
  pinCode?: string;
  areas?: string[];
  available?: boolean;
  approvalStatus?: "pending" | "approved" | "rejected";
  approvalNote?: string;
  phoneVerified?: boolean;
  emailVerified?: boolean;
  commissionRate?: number;
  photo?: string;
  joinedAt?: string;
  cashCollected?: number;
  cashJobsCount?: number;
  onlineAmount?: number;
  onlineJobsCount?: number;
  totalEarnings?: number;
  unsettledCashInHand?: number;
  netSettlement?: number;
  rating?: number;
  todayWashes?: number;
  completedWashes?: number;
  assignedCount?: number;
  service: "car-wash";
}

export interface StaffSession {
  token: string;
  staff: StaffMember;
}

export interface UserAccount {
  id: string;
  name: string;
  phone: string;
  verified: boolean;
  verifiedAt: string;
  totalServices?: number;
  completedServices?: number;
}

export interface AuthSession {
  token: string;
  user: UserAccount;
}

export interface ReviewItem {
  id: string;
  bookingId?: string;
  phone?: string;
  name: string;
  area: string;
  rating: number;
  quote: string;
  visible: boolean;
  created: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  contact: string;
  topic: string;
  message: string;
  resolved: boolean;
  created: string;
}

export interface BusinessProfile {
  brandName: string;
  email: string;
  phone: string;
  hours: string;
  address: string;
  upiId: string;
  upiName: string;
}


export interface CouponItem {
  code: string;
  type: "flat" | "percent";
  value: number;
  minAmount: number;
  maxDiscount: number;
  active: boolean;
  label: string;
}

export interface WashPlan {
  id: string;
  name: string;
  vehicleCategory: string;
  washesTotal: number;
  price: number;
  validityDays: number;
  detail: string;
}

export interface SubscriptionItem {
  id: string;
  phone: string;
  customer: string;
  planId: string;
  planName: string;
  vehicleCategory: string;
  washesTotal: number;
  washesRemaining: number;
  price: number;
  upiRef: string;
  purchasedAt: string;
  expiresAt: string;
}

export interface SettlementRecord {
  id: string;
  staffId: string;
  staffName: string;
  type: "cash-deposit" | "payout";
  amount: number;
  note: string;
  settledAt: string;
}

export interface RewashTicket {
  id: string;
  bookingId: string;
  customer: string;
  phone: string;
  staffName: string;
  issue: string;
  status: "open" | "resolved";
  createdAt: string;
}

export interface GarageVehicle {
  id: string;
  vehicleId: string;
  label: string;
  regNumber: string;
}

export interface GarageAddress {
  id: string;
  label: string;
  pin: string;
  address: string;
  notes: string;
}

export interface DemoState {
  bookings: Booking[];
  bills: BillRecord[];
  addons: AddonItem[];
  rates: Record<string, number>;
  areas: typeof initialAreas;
  slots: typeof initialSlots;
  staff: StaffMember[];
  coupons: CouponItem[];
  plans: WashPlan[];
  subscriptions: SubscriptionItem[];
  settlements: SettlementRecord[];
  tickets: RewashTicket[];
  auditLogs?: AuditLog[];
  reviews: ReviewItem[];
  messages: ContactMessage[];
  profile: BusinessProfile;
  users: UserAccount[];
}

const seedDate = "2026-12-20";
const seedTime = seedDate + "T04:00:00.000Z";

const defaultProfile: BusinessProfile = {
  brandName: "CarWashMan",
  email: "support@carwashman.example",
  phone: "+91 98000 00000",
  hours: "Daily, 8:00 am – 7:00 pm IST",
  address: "Kolkata Service Hub, West Bengal, India (Sample preview address)",
  upiId: "carwashman@upi",
  upiName: "CarWashMan",
};

const defaultAddons: AddonItem[] = [
  { id: "body-wax-polish", name: "Body Wax Polish", price: 199, detail: "Glossy carnauba spray wax for paint shine and water beading.", categories: ["four-wheeler", "bike", "three-wheeler"] },
  { id: "interior-oil-polish", name: "Interior / Oil Polish", price: 149, detail: "Rich oil-based dressing for dashboard, door trims, plastic panels & bike fairing.", categories: ["four-wheeler", "bike", "three-wheeler"] },
  { id: "tyre-alloy-polish", name: "Tyre & Alloy Polish", price: 99, detail: "Satin black UV tyre dressing and deep rim/spoke shine.", categories: ["four-wheeler", "bike", "three-wheeler"] },
  { id: "underbody-wash", name: "Underbody Pressure Wash", price: 249, detail: "Removes road mud, salt and grime from chassis and wheel arches.", categories: ["four-wheeler", "three-wheeler"] },
  { id: "seat-shampoo", name: "Seat & Fabric Shampoo", price: 299, detail: "Foam lift cleaning for stained seats, mats and carpets.", categories: ["four-wheeler", "three-wheeler"] },
  { id: "headlight-polish", name: "Headlight Restoration", price: 179, detail: "Clears foggy yellow haze for brighter night visibility.", categories: ["four-wheeler", "bike", "three-wheeler"] },
  { id: "chain-lube-polish", name: "Chain Clean & Lube + Tank Polish", price: 129, detail: "Degreases and lubricates bike chain with a mirror tank polish.", categories: ["bike"] },
];

const defaultReviews: ReviewItem[] = sampleReviews.map((item, index) => ({
  id: "rev-" + (index + 1),
  name: item.name,
  area: item.area,
  rating: 5,
  quote: item.quote,
  visible: true,
  created: seedTime,
}));

const defaultState: DemoState = {
  bookings: [],
  bills: [],
  addons: defaultAddons,
  rates: Object.fromEntries(packages.map((item) => [item.id, item.price])),
  areas: initialAreas,
  slots: initialSlots,
  staff: [
    { id: "stf-1", name: "Sudipto Roy", legalName: "Sudipto Roy", role: "Lead wash technician", areas: ["700019", "700020", "700029"], available: true, service: "car-wash" },
    { id: "stf-2", name: "Ritam Das", legalName: "Ritam Das", role: "Interior & bike specialist", areas: ["700064", "700091", "700156"], available: true, service: "car-wash" },
  ],
  coupons: [],
  plans: [],
  subscriptions: [],
  settlements: [],
  tickets: [],
  auditLogs: [],
  reviews: defaultReviews,
  messages: [],
  profile: defaultProfile,
  users: [],
};

const authStorageKey = "carwashman-auth:v1";
const adminStorageKey = "carwashman-admin-token:v1";
const staffStorageKey = "carwashman-staff-auth:v1";

let currentState: DemoState = defaultState;
let currentAuth: AuthSession | null = null;
let currentAdminToken: string | null = null;
let currentStaffSession: StaffSession | null = null;
let hydrated = false;

const listeners = new Set<() => void>();
const authListeners = new Set<() => void>();
const adminListeners = new Set<() => void>();
const staffListeners = new Set<() => void>();

function notify() { listeners.forEach((fn) => fn()); }
function notifyAuth() { authListeners.forEach((fn) => fn()); }
function notifyAdmin() { adminListeners.forEach((fn) => fn()); }
function notifyStaff() { staffListeners.forEach((fn) => fn()); }

function applyServerState(data: Partial<DemoState> | undefined) {
  if (!data) return;
  currentState = {
    bookings: Array.isArray(data.bookings) ? data.bookings : currentState.bookings,
    bills: Array.isArray(data.bills) ? data.bills : currentState.bills,
    addons: Array.isArray(data.addons) ? data.addons : currentState.addons,
    rates: data.rates ? { ...defaultState.rates, ...data.rates } : currentState.rates,
    areas: Array.isArray(data.areas) ? data.areas : currentState.areas,
    slots: Array.isArray(data.slots) ? data.slots : currentState.slots,
    staff: Array.isArray(data.staff) ? data.staff : currentState.staff,
    coupons: Array.isArray(data.coupons) ? data.coupons : currentState.coupons,
    plans: Array.isArray(data.plans) ? data.plans : currentState.plans,
    subscriptions: Array.isArray(data.subscriptions) ? data.subscriptions : currentState.subscriptions,
    settlements: Array.isArray(data.settlements) ? data.settlements : currentState.settlements,
    tickets: Array.isArray(data.tickets) ? data.tickets : currentState.tickets,
    reviews: Array.isArray(data.reviews) ? data.reviews : currentState.reviews,
    messages: Array.isArray(data.messages) ? data.messages : currentState.messages,
    profile: data.profile ? { ...defaultProfile, ...data.profile } : currentState.profile,
    users: Array.isArray(data.users) ? data.users : currentState.users,
  };
  notify();
}

export async function refreshBackendState(useAdmin = false) {
  if (typeof window === "undefined") return;
  try {
    const headers: Record<string, string> = {};
    if (useAdmin && currentAdminToken) headers.Authorization = "Bearer " + currentAdminToken;
    const res = await fetch("/api/state", { cache: "no-store", headers });
    if (res.ok) applyServerState(await res.json());
  } catch {
    // ignore
  }
}

function hydrateClient() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const rawAuth = localStorage.getItem(authStorageKey);
    if (rawAuth) {
      const parsed = JSON.parse(rawAuth) as AuthSession;
      if (parsed?.token && parsed?.user?.phone) {
        currentAuth = parsed;
        notifyAuth();
        void fetch("/api/auth/me", { headers: { Authorization: "Bearer " + parsed.token } }).then((r) => {
          if (r.status === 401) {
            currentAuth = null;
            localStorage.removeItem(authStorageKey);
            notifyAuth();
          } else if (r.ok) {
            void r.json().then((d) => {
              if (d?.user && currentAuth) {
                currentAuth = { ...currentAuth, user: { ...currentAuth.user, ...d.user } };
                try { localStorage.setItem(authStorageKey, JSON.stringify(currentAuth)); } catch {}
                notifyAuth();
              }
            });
          }
        }).catch(() => {});
      }
    }
    const savedAdmin = localStorage.getItem(adminStorageKey);
    if (savedAdmin) {
      currentAdminToken = savedAdmin;
      notifyAdmin();
      void fetch("/api/admin/me", { headers: { Authorization: "Bearer " + savedAdmin } }).then((r) => {
        if (r.status === 401) {
          currentAdminToken = null;
          localStorage.removeItem(adminStorageKey);
          notifyAdmin();
        } else if (r.ok) {
          void r.json().then((d) => applyServerState(d.state));
        }
      }).catch(() => {});
    }
    const rawStaff = localStorage.getItem(staffStorageKey);
    if (rawStaff) {
      const parsedStaff = JSON.parse(rawStaff) as StaffSession;
      if (parsedStaff?.token && parsedStaff?.staff?.id) {
        currentStaffSession = parsedStaff;
        notifyStaff();
      }
    }
  } catch {
    // ignore
  }
  clientReady = true;
  notifyReady();
  void refreshBackendState(Boolean(currentAdminToken));
}

let clientReady = false;
const readyListeners = new Set<() => void>();
function notifyReady() { readyListeners.forEach((l) => l()); }

function subscribe(l: () => void) { listeners.add(l); hydrateClient(); return () => { listeners.delete(l); }; }
function subscribeAuth(l: () => void) { authListeners.add(l); hydrateClient(); return () => { authListeners.delete(l); }; }
function subscribeAdmin(l: () => void) { adminListeners.add(l); hydrateClient(); return () => { adminListeners.delete(l); }; }
function subscribeStaff(l: () => void) { staffListeners.add(l); hydrateClient(); return () => { staffListeners.delete(l); }; }
function subscribeReady(l: () => void) { readyListeners.add(l); hydrateClient(); return () => { readyListeners.delete(l); }; }

export function useDemoStore() { return useSyncExternalStore(subscribe, () => currentState, () => defaultState); }
export function useAuthSession() { return useSyncExternalStore(subscribeAuth, () => currentAuth, () => null); }
export function useAdminToken() { return useSyncExternalStore(subscribeAdmin, () => currentAdminToken, () => null); }
export function useStaffSession() { return useSyncExternalStore(subscribeStaff, () => currentStaffSession, () => null); }
export function useClientReady() { return useSyncExternalStore(subscribeReady, () => clientReady, () => false); }

function userHeaders(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (currentAuth?.token) h.Authorization = "Bearer " + currentAuth.token;
  return h;
}

function adminHeaders(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (currentAdminToken) h.Authorization = "Bearer " + currentAdminToken;
  return h;
}

function staffHeaders(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (currentStaffSession?.token) h.Authorization = "Bearer " + currentStaffSession.token;
  return h;
}

// Admin Auth
export async function loginAdmin(password: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    if (!res.ok || !data.token) return { ok: false, error: data.error || "Invalid password." };
    currentAdminToken = data.token;
    try { localStorage.setItem(adminStorageKey, data.token); } catch {}
    notifyAdmin();
    applyServerState(data.state);
    return { ok: true };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function logoutAdmin() {
  if (currentAdminToken) {
    try { await fetch("/api/admin/logout", { method: "POST", headers: adminHeaders() }); } catch {}
  }
  currentAdminToken = null;
  try { localStorage.removeItem(adminStorageKey); } catch {}
  notifyAdmin();
}

export async function changeAdminPassword(currentPassword: string, newPassword: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/admin/password", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...adminHeaders() },
      body: JSON.stringify({ currentPassword, password: newPassword }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Could not update the password." };
    return { ok: true };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

// Staff Auth & Registration
export async function sendStaffOtp(type: "phone" | "email", target: string): Promise<{ ok: boolean; demoOtp?: string; error?: string }> {
  try {
    const res = await fetch("/api/staff/send-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, target }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Could not send OTP." };
    return { ok: true, demoOtp: data.demoOtp };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function verifyStaffOtp(type: "phone" | "email", target: string, otp: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/staff/verify-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, target, otp }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Invalid OTP." };
    return { ok: true };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function setStaffApproval(staffId: string, approvalStatus: "approved" | "rejected" | "pending", note = "") {
  try {
    const res = await fetch("/api/staff/" + encodeURIComponent(staffId) + "/approval", {
      method: "PATCH",
      headers: adminHeaders(),
      body: JSON.stringify({ approvalStatus, note }),
    });
    if (res.ok) {
      const data = await res.json();
      applyServerState(data.state);
    }
  } catch {}
}

export async function registerStaffAccount(input: {
  legalName: string;
  phone: string;
  email: string;
  aadhaar: string;
  pinCode: string;
  role: string;
  areas: string[];
  photo: string;
}): Promise<{ ok: boolean; session?: StaffSession; error?: string }> {
  try {
    const res = await fetch("/api/staff/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await res.json();
    if (!res.ok || !data.token || !data.staff) return { ok: false, error: data.error || "Registration failed." };
    const session: StaffSession = { token: data.token, staff: data.staff };
    currentStaffSession = session;
    try { localStorage.setItem(staffStorageKey, JSON.stringify(session)); } catch {}
    notifyStaff();
    void refreshBackendState(Boolean(currentAdminToken));
    return { ok: true, session };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function loginStaffAccount(phone: string, pinCode: string): Promise<{ ok: boolean; session?: StaffSession; error?: string }> {
  try {
    const res = await fetch("/api/staff/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, pinCode }),
    });
    const data = await res.json();
    if (!res.ok || !data.token || !data.staff) return { ok: false, error: data.error || "Invalid credentials." };
    const session: StaffSession = { token: data.token, staff: data.staff };
    currentStaffSession = session;
    try { localStorage.setItem(staffStorageKey, JSON.stringify(session)); } catch {}
    notifyStaff();
    return { ok: true, session };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function logoutStaffAccount() {
  if (currentStaffSession?.token) {
    try { await fetch("/api/staff/logout", { method: "POST", headers: staffHeaders() }); } catch {}
  }
  currentStaffSession = null;
  try { localStorage.removeItem(staffStorageKey); } catch {}
  notifyStaff();
}

export async function setStaffAvailability(staffId: string, available: boolean, asAdmin = false) {
  try {
    const res = await fetch("/api/staff/" + encodeURIComponent(staffId) + "/availability", {
      method: "PATCH",
      headers: asAdmin ? adminHeaders() : staffHeaders(),
      body: JSON.stringify({ available }),
    });
    if (res.ok) {
      const data = await res.json();
      applyServerState(data.state);
      if (currentStaffSession?.staff.id === staffId) {
        currentStaffSession = { ...currentStaffSession, staff: { ...currentStaffSession.staff, available } };
        try { localStorage.setItem(staffStorageKey, JSON.stringify(currentStaffSession)); } catch {}
        notifyStaff();
      }
    }
  } catch {}
}

// Customer OTP Auth
export async function sendPhoneOtp(name: string, phone: string): Promise<{ ok: boolean; demoOtp?: string; error?: string }> {
  try {
    const res = await fetch("/api/auth/send-otp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone }) });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Could not send OTP." };
    return { ok: true, demoOtp: data.demoOtp };
  } catch {
    return { ok: false, error: "Backend server not reachable. Start server with node preview.cjs." };
  }
}

export async function verifyPhoneOtp(name: string, phone: string, otp: string): Promise<{ ok: boolean; session?: AuthSession; error?: string }> {
  try {
    const res = await fetch("/api/auth/verify-otp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone, otp }) });
    const data = await res.json();
    if (!res.ok || !data.token || !data.user) return { ok: false, error: data.error || "Invalid OTP." };
    const session: AuthSession = { token: data.token, user: data.user };
    currentAuth = session;
    try { localStorage.setItem(authStorageKey, JSON.stringify(session)); } catch {}
    notifyAuth();
    void refreshBackendState(Boolean(currentAdminToken));
    return { ok: true, session };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function logoutUser() {
  if (currentAuth?.token) {
    try { await fetch("/api/auth/logout", { method: "POST", headers: userHeaders() }); } catch {}
  }
  currentAuth = null;
  try { localStorage.removeItem(authStorageKey); } catch {}
  notifyAuth();
}

export async function addBooking(input: BookingInput): Promise<{ ok: boolean; booking?: Booking; bill?: BillRecord | null; waiting?: boolean; error?: string }> {
  try {
    const res = await fetch("/api/bookings", { method: "POST", headers: userHeaders(), body: JSON.stringify(input) });
    const data = await res.json();
    if (!res.ok || !data.booking) return { ok: false, error: data.error || "Could not save booking." };
    applyServerState(data.state);
    if (currentAuth?.user) {
      currentAuth = {
        ...currentAuth,
        user: { ...currentAuth.user, totalServices: (currentAuth.user.totalServices || 0) + 1 },
      };
      try { localStorage.setItem(authStorageKey, JSON.stringify(currentAuth)); } catch {}
      notifyAuth();
    }
    return { ok: true, booking: data.booking as Booking, bill: data.bill ?? null, waiting: Boolean(data.waiting) };
  } catch {
    return { ok: false, error: "Could not reach backend server." };
  }
}

export async function collectCashPayment(bookingId: string, staffId: string, collectorName: string, asAdmin = false): Promise<{ ok: boolean; bill?: BillRecord; error?: string }> {
  try {
    const res = await fetch("/api/bookings/" + encodeURIComponent(bookingId) + "/collect-cash", {
      method: "POST",
      headers: asAdmin ? adminHeaders() : staffHeaders(),
      body: JSON.stringify({ staffId, collectorName }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Could not mark cash collected." };
    applyServerState(data.state);
    return { ok: true, bill: data.bill };
  } catch {
    return { ok: false, error: "Could not reach backend server." };
  }
}

export async function respondToBookingRequest(
  bookingId: string,
  action: "accept" | "decline",
  reason = ""
): Promise<{ ok: boolean; booking?: Booking; error?: string }> {
  try {
    const res = await fetch("/api/bookings/" + encodeURIComponent(bookingId) + "/staff-response", {
      method: "POST",
      headers: staffHeaders(),
      body: JSON.stringify({ action, reason }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Could not update request." };
    if (data.state) applyServerState(data.state);
    return { ok: true, booking: data.booking };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function setBookingStatus(
  id: string,
  status: Status,
  asAdmin = true,
  startOtp?: string,
  afterPhoto?: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/bookings/" + encodeURIComponent(id), {
      method: "PATCH",
      headers: asAdmin ? adminHeaders() : staffHeaders(),
      body: JSON.stringify({ status, startOtp, ...(afterPhoto ? { afterPhoto } : {}) }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Could not update status." };
    applyServerState(data.state);
    return { ok: true };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function uploadWashPhoto(bookingId: string, kind: "before" | "after", photo: string, asAdmin = false): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/bookings/" + encodeURIComponent(bookingId) + "/photos", {
      method: "POST",
      headers: asAdmin ? adminHeaders() : staffHeaders(),
      body: JSON.stringify({ kind, photo }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Could not upload photo." };
    applyServerState(data.state);
    return { ok: true };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function rescheduleBooking(bookingId: string, date: string, slot: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/bookings/" + encodeURIComponent(bookingId) + "/reschedule", {
      method: "PATCH",
      headers: userHeaders(),
      body: JSON.stringify({ date, slot }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Could not reschedule." };
    applyServerState(data.state);
    return { ok: true };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function cancelBooking(bookingId: string, reason: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/bookings/" + encodeURIComponent(bookingId) + "/cancel", {
      method: "POST",
      headers: userHeaders(),
      body: JSON.stringify({ reason }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Could not cancel booking." };
    applyServerState(data.state);
    return { ok: true };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function approveRefund(bookingId: string) {
  try {
    const res = await fetch("/api/bookings/" + encodeURIComponent(bookingId) + "/refund", {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({}),
    });
    if (res.ok) {
      const data = await res.json();
      applyServerState(data.state);
    }
  } catch {}
}

export async function settleStaffAccount(staffId: string, type: "cash-deposit" | "payout", amount: number, note: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/staff/" + encodeURIComponent(staffId) + "/settle", {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({ type, amount, note }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Could not record settlement." };
    applyServerState(data.state);
    return { ok: true };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function validateCoupon(code: string, subtotal: number): Promise<{ ok: boolean; coupon?: CouponItem; discount?: number; error?: string }> {
  try {
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, subtotal }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Invalid promo code." };
    return { ok: true, coupon: data.coupon, discount: data.discount };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export function createCoupon(input: { code: string; type: "flat" | "percent"; value: number; minAmount: number; maxDiscount: number }) {
  void fetch("/api/coupons", { method: "POST", headers: adminHeaders(), body: JSON.stringify(input) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function toggleCoupon(code: string, active: boolean) {
  void fetch("/api/coupons/" + encodeURIComponent(code), { method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ active }) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function deleteCoupon(code: string) {
  void fetch("/api/coupons/" + encodeURIComponent(code), { method: "DELETE", headers: adminHeaders() })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export async function subscribeToPlan(planId: string, upiRef: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/subscriptions", {
      method: "POST",
      headers: userHeaders(),
      body: JSON.stringify({ planId, upiRef }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Subscription failed." };
    return { ok: true };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function addGarageItem(payload: Record<string, string>): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/my-garage", {
      method: "POST",
      headers: userHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Could not save item." };
    return { ok: true };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export async function deleteGarageItem(id: string) {
  try {
    await fetch("/api/my-garage/" + encodeURIComponent(id), { method: "DELETE", headers: userHeaders() });
  } catch {}
}

export async function submitRewashTicket(bookingId: string, issue: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/tickets", {
      method: "POST",
      headers: userHeaders(),
      body: JSON.stringify({ bookingId, issue }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Could not submit ticket." };
    return { ok: true };
  } catch {
    return { ok: false, error: "Backend server not reachable." };
  }
}

export function resolveRewashTicket(id: string, status: "open" | "resolved") {
  void fetch("/api/tickets/" + encodeURIComponent(id), { method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ status }) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function assignStaff(id: string, staffId: string) {
  void fetch("/api/bookings/" + encodeURIComponent(id), {
    method: "PATCH",
    headers: adminHeaders(),
    body: JSON.stringify({ staffId }),
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => d && applyServerState(d.state))
    .catch(() => {});
}

export function setPayment(id: string, payment: Payment) {
  void fetch("/api/bookings/" + encodeURIComponent(id), {
    method: "PATCH",
    headers: adminHeaders(),
    body: JSON.stringify({ payment }),
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => d && applyServerState(d.state))
    .catch(() => {});
}

export function setRate(id: string, rate: number) {
  void fetch("/api/rates/" + encodeURIComponent(id), { method: "PUT", headers: adminHeaders(), body: JSON.stringify({ rate }) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function addAddon(input: { name: string; price: number; detail: string; categories: string[] }) {
  void fetch("/api/addons", { method: "POST", headers: adminHeaders(), body: JSON.stringify(input) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function removeAddon(id: string) {
  void fetch("/api/addons/" + encodeURIComponent(id), { method: "DELETE", headers: adminHeaders() })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function setArea(pin: string, name: string, active = true) {
  void fetch("/api/areas", { method: "PUT", headers: adminHeaders(), body: JSON.stringify({ pin, name, active }) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function removeArea(pin: string) {
  void fetch("/api/areas/" + encodeURIComponent(pin), { method: "DELETE", headers: adminHeaders() })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function setSlot(id: string, active: boolean) {
  void fetch("/api/slots/" + encodeURIComponent(id), { method: "PUT", headers: adminHeaders(), body: JSON.stringify({ active }) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function addStaff(name: string, role: string, extra?: { phone?: string; email?: string; aadhaar?: string; pinCode?: string }) {
  void fetch("/api/staff", { method: "POST", headers: adminHeaders(), body: JSON.stringify({ name, role, ...extra }) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function removeStaff(id: string) {
  void fetch("/api/staff/" + encodeURIComponent(id), { method: "DELETE", headers: adminHeaders() })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export async function submitCustomerReview(input: { bookingId: string; rating: number; quote: string }): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/reviews", { method: "POST", headers: userHeaders(), body: JSON.stringify(input) });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Could not submit review." };
    applyServerState(data.state);
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach backend server." };
  }
}

export function addReview(input: { name: string; area: string; rating: number; quote: string }): boolean {
  if (input.name.trim().length < 2 || input.quote.trim().length < 6) return false;
  void fetch("/api/reviews", { method: "POST", headers: adminHeaders(), body: JSON.stringify({ ...input, source: "admin" }) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
  return true;
}

export function toggleReviewVisibility(id: string) {
  const target = currentState.reviews.find((r) => r.id === id);
  if (!target) return;
  void fetch("/api/reviews/" + encodeURIComponent(id), { method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ visible: !target.visible }) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function removeReview(id: string) {
  void fetch("/api/reviews/" + encodeURIComponent(id), { method: "DELETE", headers: adminHeaders() })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function addContactMessage(input: { name: string; contact: string; topic: string; message: string }): boolean {
  if (input.name.trim().length < 2 || input.contact.trim().length < 5 || input.message.trim().length < 6) return false;
  void fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
  return true;
}

export function toggleMessageResolved(id: string) {
  const target = currentState.messages.find((m) => m.id === id);
  if (!target) return;
  void fetch("/api/messages/" + encodeURIComponent(id), { method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ resolved: !target.resolved }) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function removeContactMessage(id: string) {
  void fetch("/api/messages/" + encodeURIComponent(id), { method: "DELETE", headers: adminHeaders() })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export function updateBusinessProfile(profile: Partial<BusinessProfile>) {
  void fetch("/api/profile", { method: "PUT", headers: adminHeaders(), body: JSON.stringify({ ...currentState.profile, ...profile }) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => d && applyServerState(d.state)).catch(() => {});
}

export { nextVisitStatus };


export function getBillPdfUrl(billNo: string, role: "customer" | "staff" | "admin" | "track" = "customer", sig?: string): string {
  const base = `/api/bills/${encodeURIComponent(billNo)}/pdf`;
  if (typeof window === "undefined") return base;
  if (sig) return `${base}?sig=${encodeURIComponent(sig)}`;
  let token = "";
  if (role === "admin") token = (currentAdminToken || "");
  else if (role === "staff") token = (currentStaffSession?.token || "");
  else if (role === "customer") token = (currentAuth?.token || "");
  else token = (currentAuth?.token || "") || (currentStaffSession?.token || "") || (currentAdminToken || "");
  return token ? `${base}?token=${encodeURIComponent(token)}` : base;
}

export function getAdminExportCsvUrl(): string {
  const token = (currentAdminToken || "");
  return token ? `/api/admin/export-csv?token=${encodeURIComponent(token)}` : "/api/admin/export-csv";
}

export async function trackBooking(reference: string): Promise<{ ok: boolean; booking?: Booking; error?: string }> {
  const ref = reference.trim().toUpperCase();
  if (!ref) return { ok: false, error: "Enter a booking reference." };
  const token = (currentAuth?.token || "") || (currentStaffSession?.token || "") || (currentAdminToken || "");
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const res = await fetch(`/api/track/${encodeURIComponent(ref)}`, { cache: "no-store", headers });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Visit not found." };
    return { ok: true, booking: data.booking as Booking };
  } catch {
    return { ok: false, error: "Could not reach tracking server." };
  }
}

export async function toggleBookingChecklist(
  bookingId: string,
  itemId: string,
  done: boolean,
  asAdmin = false
): Promise<{ ok: boolean; checklist?: ChecklistItem[]; error?: string }> {
  const token = asAdmin ? (currentAdminToken || "") : (currentStaffSession?.token || "");
  const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/checklist`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ itemId, done }),
  });
  const data = await res.json();
  if (!res.ok) return { ok: false, error: data.error || "Could not update checklist." };
  return { ok: true, checklist: data.checklist as ChecklistItem[] };
}

export async function addOnsiteAddon(
  bookingId: string,
  addonId: string,
  asAdmin = false
): Promise<{ ok: boolean; booking?: Booking; error?: string }> {
  const token = asAdmin ? (currentAdminToken || "") : (currentStaffSession?.token || "");
  const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/add-addon`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ addonId }),
  });
  const data = await res.json();
  if (!res.ok) return { ok: false, error: data.error || "Could not add on-site extra." };
  if (data.state && asAdmin) applyServerState(data.state);
  return { ok: true, booking: data.booking as Booking };
}
