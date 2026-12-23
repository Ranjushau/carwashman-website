const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const port = Number(process.env.PORT) || 3000;
const root = path.join(__dirname, "out");
const dataDir = path.join(__dirname, "data");
const dbFile = path.join(dataDir, "carwashman-db.json");

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
};

const statusNames = {
  waiting: "Waiting for staff",
  requested: "Requested",
  confirmed: "Confirmed",
  "on-the-way": "Team on the way",
  "in-service": "Wash in progress",
  completed: "Completed",
  cancelled: "Cancelled",
};


const DEFAULT_SOP_CHECKLIST = [
  { id: "pre-inspect", label: "Pre-wash inspection & before photo", done: false },
  { id: "foam-rinse", label: "Exterior foam wash & rinse", done: false },
  { id: "tyre-rim", label: "Wheels, tyres & arches cleaned", done: false },
  { id: "interior-wipe", label: "Cabin vacuum / dashboard & glass wipe", done: false },
  { id: "final-shine", label: "Final dry, polish & after photo", done: false },
];

const VEHICLE_PRICING = {
  hatchback: { name: "Hatchback", rateFactor: 1, surcharge: 0 },
  sedan: { name: "Sedan", rateFactor: 1, surcharge: 50 },
  suv: { name: "SUV / MUV", rateFactor: 1, surcharge: 100 },
  bike: { name: "Bike / scooter", rateFactor: 0.55, surcharge: 0 },
  "three-wheeler": { name: "Three-wheeler", rateFactor: 0.8, surcharge: 0 },
};


function todayDateIST() {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function getVehicleCategory(vehicleIdOrName) {
  const vRaw = String(vehicleIdOrName || "hatchback").toLowerCase();
  if (vRaw.includes("bike") || vRaw.includes("scooter")) return "bike";
  if (vRaw.includes("three") || vRaw.includes("auto")) return "three-wheeler";
  return "four-wheeler";
}

function isDuplicateUpiRef(upiRef) {
  const clean = String(upiRef || "").trim().toUpperCase();
  if (!clean || clean === "PLAN-CREDIT") return false;
  const inBookings = (db.bookings || []).some((b) => b.status !== "cancelled" && String(b.upiRef || "").trim().toUpperCase() === clean);
  const inSubs = (db.subscriptions || []).some((s) => String(s.upiRef || "").trim().toUpperCase() === clean);
  return inBookings || inSubs;
}

function computeAuthoritativeBasePrice(rates, packageId, vehicleIdOrName) {
  const pkgRate = Number(rates && rates[packageId]) || 299;
  const vRaw = String(vehicleIdOrName || "hatchback").toLowerCase();
  let vSpec = VEHICLE_PRICING[vRaw];
  if (!vSpec) {
    if (vRaw.includes("suv") || vRaw.includes("muv")) vSpec = VEHICLE_PRICING.suv;
    else if (vRaw.includes("sedan")) vSpec = VEHICLE_PRICING.sedan;
    else if (vRaw.includes("bike") || vRaw.includes("scooter")) vSpec = VEHICLE_PRICING.bike;
    else if (vRaw.includes("three") || vRaw.includes("auto")) vSpec = VEHICLE_PRICING["three-wheeler"];
    else vSpec = VEHICLE_PRICING.hatchback;
  }
  return Math.max(1, Math.round(pkgRate * vSpec.rateFactor) + vSpec.surcharge);
}

function hashSecret(plain) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(plain), salt, 32).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

function verifySecret(plain, stored) {
  if (!stored) return false;
  const str = String(stored);
  if (str.startsWith("scrypt$")) {
    const parts = str.split("$");
    if (parts.length !== 3) return false;
    const derived = crypto.scryptSync(String(plain), parts[1], 32);
    const expected = Buffer.from(parts[2], "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
  const a = Buffer.from(String(plain));
  const b = Buffer.from(str);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const PDF_HMAC_SECRET = process.env.PDF_HMAC_SECRET || crypto.randomBytes(32).toString("hex");
function signBillToken(billNo) {
  return crypto.createHmac("sha256", PDF_HMAC_SECRET).update(String(billNo || "")).digest("hex").slice(0, 24);
}
function verifyBillToken(billNo, sig) {
  if (!sig || !billNo) return false;
  const expected = signBillToken(billNo);
  const a = Buffer.from(String(sig));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const rateBuckets = new Map();
function checkRateLimit(key, maxHits, windowMs) {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxHits) return false;
  entry.count += 1;
  return true;
}

// Only trust the X-Forwarded-For header when a reverse proxy you control is
// actually in front of this server and sets/overwrites it (set TRUST_PROXY=1
// in that case). Otherwise any client can put an arbitrary value in that
// header themselves and trivially defeat every per-IP rate limit above
// (login attempts, OTP sends, booking/review/message spam, etc.) just by
// sending a different fake IP on each request.
const TRUST_PROXY = process.env.TRUST_PROXY === "1";

function clientIp(req) {
  if (TRUST_PROXY) {
    const fwd = req.headers["x-forwarded-for"];
    if (typeof fwd === "string" && fwd.trim()) return fwd.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function maskPhone(phone) {
  const p = String(phone || "").replace(/\D/g, "");
  if (p.length < 6) return "******";
  return p.slice(0, 2) + "*****" + p.slice(-3);
}

function isValidImageDataUrl(str) {
  if (typeof str !== "string") return false;
  if (str.length > 3_500_000) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(str);
}

// No 'unsafe-inline' needed: the pre-hydration theme script is a same-origin
// file (/theme-init.js), not an inline <script> block, so script-src can stay
// locked to 'self'. Images allow data: for small inline SVG/base64 photos
// (before/after wash photos, staff KYC photos) the app itself creates.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  // Only meaningful once the site is served over HTTPS (e.g. behind a reverse
  // proxy / load balancer that terminates TLS) — harmless over plain HTTP.
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
};

function addAudit(actor, action, detail) {
  if (!Array.isArray(db.auditLogs)) db.auditLogs = [];
  db.auditLogs.unshift({
    id: "AUD-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
    actor: String(actor || "system").slice(0, 60),
    action: String(action || "event").slice(0, 60),
    detail: String(detail || "").slice(0, 220),
    at: new Date().toISOString(),
  });
  if (db.auditLogs.length > 250) db.auditLogs.length = 250;
}

function defaultAddons() {
  return [
    {
      id: "body-wax-polish",
      name: "Body Wax Polish",
      price: 199,
      detail: "Glossy carnauba spray wax for paint shine and water beading.",
      categories: ["four-wheeler", "bike", "three-wheeler"],
    },
    {
      id: "interior-oil-polish",
      name: "Interior / Oil Polish",
      price: 149,
      detail: "Rich oil-based dressing for dashboard, door trims, plastic panels & bike fairing.",
      categories: ["four-wheeler", "bike", "three-wheeler"],
    },
    {
      id: "tyre-alloy-polish",
      name: "Tyre & Alloy Polish",
      price: 99,
      detail: "Satin black UV tyre dressing and deep rim/spoke shine.",
      categories: ["four-wheeler", "bike", "three-wheeler"],
    },
    {
      id: "underbody-wash",
      name: "Underbody Pressure Wash",
      price: 249,
      detail: "Removes road mud, salt and grime from chassis and wheel arches.",
      categories: ["four-wheeler", "three-wheeler"],
    },
    {
      id: "seat-shampoo",
      name: "Seat & Fabric Shampoo",
      price: 299,
      detail: "Foam lift cleaning for stained seats, mats and carpets.",
      categories: ["four-wheeler", "three-wheeler"],
    },
    {
      id: "headlight-polish",
      name: "Headlight Restoration",
      price: 179,
      detail: "Clears foggy yellow haze for brighter night visibility.",
      categories: ["four-wheeler", "bike", "three-wheeler"],
    },
    {
      id: "chain-lube-polish",
      name: "Chain Clean & Lube + Tank Polish",
      price: 129,
      detail: "Degreases and lubricates bike chain with a mirror tank polish.",
      categories: ["bike"],
    },
  ];
}

function defaultDb() {
  const seedDate = "2026-12-20";
  const seedTime = seedDate + "T04:00:00.000Z";
  return {
    adminPassword: hashSecret(process.env.ADMIN_PASSWORD || "admin123"),
    auditLogs: [],
    adminSessions: {},
    staffSessions: {},
    users: [
      {
        id: "usr-demo1",
        name: "Ananya Sen",
        phone: "9830012345",
        verified: true,
        verifiedAt: seedTime,
      },
    ],
    sessions: {},
    addons: defaultAddons(),
    bookings: [
      {
        id: "CWM-DEMO1",
        billNo: "",
        billType: "offline",
        service: "car-wash",
        packageId: "inside-out",
        packageName: "Inside & Out",
        basePrice: 549,
        addons: [{ id: "interior-oil-polish", name: "Interior / Oil Polish", price: 149 }],
        addonsTotal: 149,
        vehicle: "Hatchback",
        vehicleNumber: "WB 02 AB 4521",
        startOtp: "4821",
        otpVerified: true,
        beforePhoto: "",
        afterPhoto: "",
        couponCode: "",
        discount: 0,
        refundStatus: "",
        estimate: 698,
        date: "2026-12-22",
        slot: "10:00 am – 12:00 pm",
        customer: "Ananya Sen",
        phone: "9830012345",
        pin: "700019",
        address: "Block B parking bay, Ballygunge",
        notes: "Gate pass at south entrance.",
        status: "on-the-way",
        payment: "unpaid",
        paymentMethod: "cash",
        paymentStatus: "pending",
        upiRef: "",
        collectedBy: "",
        collectedByStaffId: "",
        collectedAt: "",
        staffId: "stf-1",
        staffName: "Sudipto Roy",
        created: seedTime,
        events: [
          { text: "Wash visit requested (Offline Cash on Service)", at: seedTime },
          { text: "Assigned to Sudipto Roy", at: seedTime },
          { text: "Team on the way", at: seedTime },
        ],
      },
      {
        id: "CWM-DEMO2",
        billNo: "INV-ONL-DEMO2",
        billType: "online",
        service: "car-wash",
        packageId: "exterior",
        packageName: "Exterior Wash",
        basePrice: 299,
        addons: [{ id: "body-wax-polish", name: "Body Wax Polish", price: 199 }],
        addonsTotal: 199,
        vehicle: "Hatchback",
        vehicleNumber: "WB 02 AB 4521",
        startOtp: "7392",
        otpVerified: true,
        beforePhoto: "",
        afterPhoto: "",
        couponCode: "",
        discount: 0,
        refundStatus: "",
        estimate: 498,
        date: "2026-12-16",
        slot: "8:00 am – 10:00 am",
        customer: "Ananya Sen",
        phone: "9830012345",
        pin: "700019",
        address: "Block B parking bay, Ballygunge",
        notes: "Basement level 1 slot 14.",
        status: "completed",
        payment: "upi",
        paymentMethod: "upi",
        paymentStatus: "paid",
        upiRef: "UPI435198201122",
        collectedBy: "Online UPI",
        collectedByStaffId: "",
        collectedAt: "2026-12-15T06:02:00.000Z",
        staffId: "stf-2",
        staffName: "Ritam Das",
        created: "2026-12-15T06:00:00.000Z",
        events: [
          { text: "Wash visit requested & paid online via UPI", at: "2026-12-15T06:00:00.000Z" },
          { text: "Assigned to Ritam Das", at: "2026-12-15T08:00:00.000Z" },
          { text: "Completed", at: "2026-12-16T04:10:00.000Z" },
        ],
      },
    ],
    bills: [
      {
        billNo: "INV-ONL-DEMO2",
        billType: "online",
        bookingId: "CWM-DEMO2",
        issuedAt: "2026-12-15T06:00:00.000Z",
        customer: "Ananya Sen",
        phone: "9830012345",
        address: "Block B parking bay, Ballygunge",
        pin: "700019",
        vehicle: "Hatchback",
        packageName: "Exterior Wash",
        basePrice: 299,
        addons: [{ id: "body-wax-polish", name: "Body Wax Polish", price: 199 }],
        addonsTotal: 199,
        total: 498,
        bookedAt: "2026-12-15T06:00:00.000Z",
        visitDate: "2026-12-16",
        visitSlot: "8:00 am – 10:00 am",
        paymentMethod: "upi",
        payment: "upi",
        paymentStatus: "paid",
        upiId: "carwashman@upi",
        upiRef: "UPI435198201122",
        collectedBy: "Online UPI",
        collectedByStaffId: "",
        collectedAt: "2026-12-15T06:02:00.000Z",
      },
    ],
    rates: { exterior: 299, "inside-out": 549, "deep-clean": 999 },
    areas: [
      { pin: "700019", name: "Ballygunge", active: true },
      { pin: "700020", name: "Bhawanipore", active: true },
      { pin: "700029", name: "Lake Gardens", active: true },
      { pin: "700064", name: "Salt Lake", active: true },
      { pin: "700091", name: "Sector V", active: true },
      { pin: "700156", name: "New Town", active: true },
    ],
    slots: [
      { id: "slot-1", label: "8:00 am – 10:00 am", active: true },
      { id: "slot-2", label: "10:00 am – 12:00 pm", active: true },
      { id: "slot-3", label: "1:00 pm – 3:00 pm", active: true },
      { id: "slot-4", label: "3:00 pm – 5:00 pm", active: true },
      { id: "slot-5", label: "5:00 pm – 7:00 pm", active: true },
    ],
    staff: [
      {
        id: "stf-1",
        name: "Sudipto Roy",
        legalName: "Sudipto Roy",
        role: "Lead wash technician",
        phone: "9830100001",
        email: "sudipto@carwashman.example",
        aadhaar: "421988310012",
        pinCode: hashSecret("1111"),
        areas: ["700019", "700020", "700029"],
        available: true,
        approvalStatus: "approved",
        phoneVerified: true,
        emailVerified: true,
        commissionRate: 70,
        photo: "",
        joinedAt: seedTime,
        service: "car-wash",
      },
      {
        id: "stf-2",
        name: "Ritam Das",
        legalName: "Ritam Das",
        role: "Interior & bike specialist",
        phone: "9830100002",
        email: "ritam@carwashman.example",
        aadhaar: "532099420023",
        pinCode: hashSecret("2222"),
        areas: ["700064", "700091", "700156"],
        available: true,
        approvalStatus: "approved",
        phoneVerified: true,
        emailVerified: true,
        commissionRate: 70,
        photo: "",
        joinedAt: seedTime,
        service: "car-wash",
      },
    ],
    reviews: [
      {
        id: "rev-1",
        name: "Rohan M.",
        area: "Salt Lake · Hatchback",
        rating: 5,
        quote: "Arrived right at the 8 am slot with their own portable pressure unit and cleaned the whole car in our apartment basement without leaving puddles.",
        visible: true,
        created: seedTime,
      },
      {
        id: "rev-2",
        name: "Priya S.",
        area: "Ballygunge · SUV",
        rating: 5,
        quote: "Booked Inside & Out before a weekend drive. The dashboard, mats and alloy wheels came out spotless in under an hour.",
        visible: true,
        created: seedTime,
      },
      {
        id: "rev-3",
        name: "Subhajit D.",
        area: "New Town · Bike",
        rating: 5,
        quote: "Super convenient for two-wheelers—foam rinse, chain guard clean and microfiber dry right outside my office parking.",
        visible: true,
        created: seedTime,
      },
    ],
    coupons: [
      { code: "WELCOME100", type: "flat", value: 100, minAmount: 399, maxDiscount: 100, active: true, label: "₹100 OFF on orders above ₹399" },
      { code: "WASH15", type: "percent", value: 15, minAmount: 299, maxDiscount: 200, active: true, label: "15% OFF (up to ₹200)" },
    ],
    plans: [
      { id: "plan-car-4", name: "Monthly Car Saver (4 Washes)", vehicleCategory: "four-wheeler", washesTotal: 4, price: 1199, validityDays: 30, detail: "4 doorstep exterior/cabin washes per month + priority slot." },
      { id: "plan-bike-4", name: "Monthly Bike Shine (4 Washes)", vehicleCategory: "bike", washesTotal: 4, price: 499, validityDays: 30, detail: "4 foam washes + chain & tank polish care per month." },
      { id: "plan-pro-4", name: "Deep Shine Club (4 Inside & Out)", vehicleCategory: "four-wheeler", washesTotal: 4, price: 2199, validityDays: 30, detail: "4 Inside & Out washes + complimentary wax polish." },
    ],
    subscriptions: [],
    settlements: [],
    tickets: [],
    garage: {
      "9830012345": {
        vehicles: [
          { id: "veh-demo1", vehicleId: "hatchback", label: "Hyundai i20 (White)", regNumber: "WB 02 AB 4521" },
        ],
        addresses: [
          { id: "adr-demo1", label: "Home Parking", pin: "700019", address: "Block B parking bay, Ballygunge", notes: "Gate pass at south entrance." },
        ],
      },
    },
    messages: [],
    profile: {
      brandName: "CarWashMan",
      email: "support@carwashman.example",
      phone: "+91 98000 00000",
      hours: "Daily, 8:00 am – 7:00 pm IST",
      address: "Kolkata Service Hub, West Bengal, India (Sample preview address)",
      upiId: "carwashman@upi",
      upiName: "CarWashMan",
    },
  };
}

function loadDb() {
  try {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    if (!fs.existsSync(dbFile)) {
      const seed = defaultDb();
      fs.writeFileSync(dbFile, JSON.stringify(seed, null, 2), "utf8");
      return seed;
    }
    const parsed = JSON.parse(fs.readFileSync(dbFile, "utf8"));
    const seed = defaultDb();
    return {
      adminPassword: (parsed.adminPassword && String(parsed.adminPassword).startsWith("scrypt$")) ? parsed.adminPassword : hashSecret(parsed.adminPassword || (process.env.ADMIN_PASSWORD || "admin123")),
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      adminSessions: parsed.adminSessions && typeof parsed.adminSessions === "object" ? parsed.adminSessions : {},
      staffSessions: parsed.staffSessions && typeof parsed.staffSessions === "object" ? parsed.staffSessions : {},
      users: Array.isArray(parsed.users) ? parsed.users : seed.users,
      sessions: parsed.sessions && typeof parsed.sessions === "object" ? parsed.sessions : {},
      addons: Array.isArray(parsed.addons) ? parsed.addons : seed.addons,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : seed.bookings,
      bills: Array.isArray(parsed.bills) ? parsed.bills : seed.bills,
      rates: { ...seed.rates, ...(parsed.rates || {}) },
      areas: Array.isArray(parsed.areas) ? parsed.areas : seed.areas,
      slots: Array.isArray(parsed.slots) ? parsed.slots : seed.slots,
      staff: (Array.isArray(parsed.staff) ? parsed.staff : seed.staff).map((s) => ({
        ...s,
        pinCode: s.pinCode && String(s.pinCode).startsWith("scrypt$") ? s.pinCode : hashSecret(s.pinCode || "1111"),
      })),
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : seed.reviews,
      coupons: Array.isArray(parsed.coupons) ? parsed.coupons : seed.coupons,
      plans: Array.isArray(parsed.plans) ? parsed.plans : seed.plans,
      subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
      settlements: Array.isArray(parsed.settlements) ? parsed.settlements : [],
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
      garage: parsed.garage && typeof parsed.garage === "object" ? parsed.garage : seed.garage,
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      profile: { ...seed.profile, ...(parsed.profile || {}) },
    };
  } catch (err) {
    console.error("Failed to load DB, using defaults:", err);
    return defaultDb();
  }
}

let db = loadDb();
const otpStore = new Map();
const staffOtpStore = new Map();
const staffVerifiedStore = new Map();

// Session lifetimes. Previously tokens in db.adminSessions / staffSessions /
// db.sessions never expired once issued: a leaked admin or staff bearer token
// stayed valid forever until someone explicitly logged out. Every session now
// carries an expiry and is checked on every lookup.
const ADMIN_SESSION_MS = 12 * 60 * 60 * 1000; // 12h — re-auth required daily for the privileged panel
const STAFF_SESSION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days — field technicians stay signed in
const CUSTOMER_SESSION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function putSession(store, token, value, ttlMs) {
  store[token] = { value, exp: Date.now() + ttlMs };
}

function getSession(store, token) {
  const entry = store[token];
  if (!entry) return undefined;
  // Back-compat with any pre-existing session file written before this
  // change (plain string/object values with no exp): treat as still valid
  // for one grace period, then it will naturally be reissued on next login.
  if (typeof entry === "object" && entry !== null && "exp" in entry) {
    if (entry.exp < Date.now()) {
      delete store[token];
      return undefined;
    }
    return entry.value;
  }
  return entry;
}

function sweepExpiredSessions() {
  const now = Date.now();
  for (const store of [db.adminSessions, db.staffSessions, db.sessions]) {
    if (!store) continue;
    for (const token of Object.keys(store)) {
      const entry = store[token];
      if (entry && typeof entry === "object" && "exp" in entry && entry.exp < now) {
        delete store[token];
      }
    }
  }
}
setInterval(() => { sweepExpiredSessions(); }, 30 * 60 * 1000).unref();

function saveDb() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  const tmp = dbFile + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmp, dbFile);
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 8e6) {
        req.destroy();
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function getBearer(req, urlObj) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  if (urlObj && urlObj.searchParams) {
    const qTok = urlObj.searchParams.get("token");
    if (qTok) return qTok.trim();
  }
  return "";
}

function getAuthUser(req, urlObj) {
  const token = getBearer(req, urlObj);
  if (!token) return null;
  const phone = getSession(db.sessions, token);
  if (!phone) return null;
  const user = db.users.find((u) => u.phone === phone);
  return user ? { token, user } : null;
}

function getAuthStaff(req, urlObj) {
  const token = getBearer(req, urlObj);
  if (!token) return null;
  const staffId = getSession(db.staffSessions, token);
  if (!staffId) return null;
  const staff = db.staff.find((s) => s.id === staffId);
  return staff ? { token, staff } : null;
}

function isAdminAuth(req, urlObj) {
  const token = getBearer(req, urlObj);
  if (!token) return false;
  return Boolean(getSession(db.adminSessions, token));
}

function formatDateTimeIST(iso) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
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

function escapePdfText(str) {
  return String(str || "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function buildInvoicePdf(bill, profile) {
  const isOnline = bill.billType === "online";
  const ops = [];

  const text = (x, y, size, content, font = "F1", r = 0.08, g = 0.12, b = 0.18) => {
    ops.push(`${r} ${g} ${b} rg`);
    ops.push(`BT /${font} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${escapePdfText(content)}) Tj ET`);
  };
  const rect = (x, y, w, h, r, g, b) => {
    ops.push(`${r} ${g} ${b} rg`);
    ops.push(`${x} ${y} ${w} ${h} re f`);
  };
  const line = (x1, y1, x2, y2, r = 0.82, g = 0.86, b = 0.9) => {
    ops.push(`${r} ${g} ${b} RG 0.8 w ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  if (isOnline) {
    rect(0, 725, 595, 117, 0.03, 0.25, 0.56);
    rect(0, 718, 595, 7, 0.22, 0.74, 0.97);
    text(40, 790, 22, profile.brandName || "CarWashMan", "F2", 1, 1, 1);
    text(40, 770, 10, `${profile.email}  |  ${profile.phone}`, "F1", 0.86, 0.94, 1);
    text(40, 750, 9, profile.address, "F1", 0.78, 0.89, 1);
    text(355, 792, 13, "ONLINE PAYMENT INVOICE", "F2", 1, 1, 1);
    text(355, 773, 10, `UPI Invoice # ${bill.billNo}`, "F2", 0.65, 0.89, 1);
    text(355, 754, 10, "STATUS: PAID ONLINE (UPI)", "F2", 0.52, 0.96, 0.78);
  } else {
    rect(0, 725, 595, 117, 0.06, 0.27, 0.22);
    rect(0, 718, 595, 7, 0.16, 0.72, 0.51);
    text(40, 790, 22, profile.brandName || "CarWashMan", "F2", 1, 1, 1);
    text(40, 770, 10, `${profile.email}  |  ${profile.phone}`, "F1", 0.84, 0.96, 0.91);
    text(40, 750, 9, profile.address, "F1", 0.76, 0.91, 0.85);
    text(355, 792, 13, "OFFLINE CASH RECEIPT", "F2", 1, 1, 1);
    text(355, 773, 10, `Cash Bill # ${bill.billNo}`, "F2", 0.67, 0.95, 0.82);
    text(355, 754, 10, "STATUS: CASH COLLECTED (PAID)", "F2", 0.56, 0.96, 0.72);
  }

  rect(40, 560, 250, 132, 0.96, 0.98, 1);
  text(52, 672, 10, "BILLED TO (CUSTOMER)", "F2", 0.25, 0.35, 0.45);
  text(52, 650, 13, bill.customer, "F2", 0.06, 0.12, 0.2);
  text(52, 631, 10, `Mobile: +91 ${bill.phone}`, "F1", 0.15, 0.22, 0.3);
  text(52, 613, 9.5, `Address: ${String(bill.address).slice(0, 42)}`, "F1", 0.15, 0.22, 0.3);
  if (String(bill.address).length > 42) {
    text(52, 599, 9.5, String(bill.address).slice(42, 86), "F1", 0.15, 0.22, 0.3);
  }
  text(52, 581, 10, `PIN Code: ${bill.pin}`, "F1", 0.15, 0.22, 0.3);

  rect(305, 560, 250, 132, 0.96, 0.98, 1);
  text(317, 672, 10, "BOOKING & VISIT TIMING", "F2", 0.25, 0.35, 0.45);
  text(317, 650, 10, `Booking Ref: ${bill.bookingId}`, "F2", 0.06, 0.12, 0.2);
  text(317, 631, 9.5, `Vehicle: ${bill.vehicle}${bill.vehicleNumber ? " (" + bill.vehicleNumber + ")" : ""}`, "F1", 0.15, 0.22, 0.3);
  text(317, 613, 9.5, `Booked On: ${formatDateTimeIST(bill.bookedAt)}`, "F1", 0.15, 0.22, 0.3);
  text(317, 595, 9.5, `Visit Date: ${bill.visitDate}`, "F1", 0.15, 0.22, 0.3);
  text(317, 577, 9.5, `Time Slot: ${bill.visitSlot}`, "F1", 0.15, 0.22, 0.3);

  let y = 520;
  rect(40, y, 515, 26, 0.08, 0.16, 0.26);
  text(52, y + 8, 10, "SERVICE DESCRIPTION", "F2", 1, 1, 1);
  text(355, y + 8, 10, "CATEGORY", "F2", 1, 1, 1);
  text(475, y + 8, 10, "AMOUNT", "F2", 1, 1, 1);

  y -= 28;
  text(52, y + 8, 10.5, `${bill.packageName} (${bill.vehicle})`, "F2", 0.06, 0.12, 0.2);
  text(355, y + 8, 9.5, "Base Wash", "F1", 0.3, 0.38, 0.46);
  text(475, y + 8, 10.5, `Rs. ${bill.basePrice}`, "F2", 0.06, 0.12, 0.2);
  line(40, y, 555, y);

  const addons = Array.isArray(bill.addons) ? bill.addons : [];
  addons.forEach((addon) => {
    y -= 26;
    text(52, y + 8, 10, `+ ${addon.name}`, "F1", 0.1, 0.18, 0.25);
    text(355, y + 8, 9.5, "Extra Polish/Care", "F1", 0.3, 0.38, 0.46);
    text(475, y + 8, 10, `Rs. ${addon.price}`, "F1", 0.1, 0.18, 0.25);
    line(40, y, 555, y);
  });

  if (Number(bill.discount) > 0) {
    y -= 24;
    text(52, y + 7, 10, `Promo / Plan Discount${bill.couponCode ? " (" + bill.couponCode + ")" : ""}`, "F2", 0.06, 0.45, 0.22);
    text(475, y + 7, 10, `-Rs. ${bill.discount}`, "F2", 0.06, 0.45, 0.22);
    line(40, y, 555, y);
  }

  y -= 48;
  rect(330, y, 225, 36, isOnline ? 0.9 : 0.92, isOnline ? 0.95 : 0.98, isOnline ? 1 : 0.94);
  text(344, y + 12, 12, "TOTAL PAID:", "F2", 0.06, 0.12, 0.2);
  text(468, y + 12, 14, `Rs. ${bill.total}`, "F2", isOnline ? 0.03 : 0.06, isOnline ? 0.25 : 0.27, isOnline ? 0.56 : 0.22);

  y -= 130;
  rect(40, y, 515, 108, 0.97, 0.98, 0.99);
  line(40, y + 108, 555, y + 108, isOnline ? 0.03 : 0.06, isOnline ? 0.25 : 0.27, isOnline ? 0.56 : 0.22);

  if (isOnline) {
    text(54, y + 84, 11, "ONLINE PAYMENT VERIFICATION (UPI)", "F2", 0.03, 0.25, 0.56);
    text(54, y + 63, 10, "Payment Mode: Online (UPI Transfer)", "F1", 0.12, 0.2, 0.28);
    text(54, y + 45, 10, `Merchant UPI ID: ${bill.upiId || profile.upiId || "carwashman@upi"}`, "F1", 0.12, 0.2, 0.28);
    text(54, y + 27, 10, `UPI Transaction / UTR Ref: ${bill.upiRef || "Verified Online"}`, "F2", 0.06, 0.12, 0.2);
    text(54, y + 10, 9.5, `Paid At: ${formatDateTimeIST(bill.collectedAt || bill.issuedAt)}`, "F1", 0.3, 0.38, 0.46);
  } else {
    text(54, y + 84, 11, "OFFLINE CASH ON SERVICE COLLECTION", "F2", 0.06, 0.27, 0.22);
    text(54, y + 63, 10, "Payment Mode: Offline Cash on Service", "F1", 0.12, 0.2, 0.28);
    text(54, y + 45, 10, "Payment Status: CASH COLLECTED - PAID", "F2", 0.06, 0.45, 0.2);
    text(54, y + 27, 10, `Cash Collected By (Staff): ${bill.collectedBy || "Service Technician"}`, "F2", 0.06, 0.12, 0.2);
    text(54, y + 10, 9.5, `Collected & Bill Issued At: ${formatDateTimeIST(bill.collectedAt || bill.issuedAt)}`, "F1", 0.3, 0.38, 0.46);
  }

  line(40, 82, 555, 82);
  text(40, 62, 9, `Thank you for choosing ${profile.brandName || "CarWashMan"}! Official ${isOnline ? "Online UPI Invoice" : "Offline Cash Receipt"}.`, "F1", 0.4, 0.46, 0.52);
  text(40, 48, 8.5, `Support: ${profile.email}  |  ${profile.phone}`, "F1", 0.45, 0.5, 0.56);

  const streamContent = ops.join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj",
    `6 0 obj << /Length ${Buffer.byteLength(streamContent, "utf8")} >> stream\n${streamContent}\nendstream endobj`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj + "\n";
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(pdf, "utf8");
}

function todayIST() {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function computeStaffAnalytics(s) {
  const rate = Number(s.commissionRate) || 70;
  const staffBookings = db.bookings.filter((b) => b.staffId === s.id);
  const nonCancelled = staffBookings.filter((b) => b.status !== "cancelled");
  const today = todayIST();

  let onlineJobsCount = 0;
  let onlineAmount = 0;
  let codJobsCount = 0;
  let codPaidCount = 0;
  let codPendingCount = 0;
  let cashCollected = 0;
  let grossRevenue = 0;

  let todayWashes = 0;
  let todayCompleted = 0;
  let todayOnlineCount = 0;
  let todayOnlineAmount = 0;
  let todayCodCount = 0;
  let todayCodCollectedAmount = 0;
  let todayGrossPaid = 0;

  const dayMap = new Map();
  const transactions = [];

  for (const b of nonCancelled) {
    const isOnline = b.paymentMethod === "upi" || b.billType === "online";
    const isPaid = b.payment === "upi" || b.payment === "cash" || b.paymentStatus === "paid";
    const amt = Number(b.estimate || 0);
    const earned = isPaid ? Math.round((amt * rate) / 100) : 0;
    const dKey = String(b.date || (b.created || "").slice(0, 10) || today);

    if (!dayMap.has(dKey)) {
      dayMap.set(dKey, {
        date: dKey,
        totalWashes: 0,
        completedWashes: 0,
        onlineCount: 0,
        onlineAmount: 0,
        codCount: 0,
        codPaidCount: 0,
        cashCollected: 0,
        grossAmount: 0,
        earnings: 0,
      });
    }
    const day = dayMap.get(dKey);
    day.totalWashes += 1;
    if (b.status === "completed") day.completedWashes += 1;

    if (isOnline) {
      onlineJobsCount += 1;
      day.onlineCount += 1;
      if (isPaid) {
        onlineAmount += amt;
        grossRevenue += amt;
        day.onlineAmount += amt;
        day.grossAmount += amt;
        day.earnings += earned;
      }
    } else {
      codJobsCount += 1;
      day.codCount += 1;
      if (isPaid) {
        codPaidCount += 1;
        cashCollected += amt;
        grossRevenue += amt;
        day.codPaidCount += 1;
        day.cashCollected += amt;
        day.grossAmount += amt;
        day.earnings += earned;
      } else {
        codPendingCount += 1;
      }
    }

    if (dKey === today) {
      todayWashes += 1;
      if (b.status === "completed") todayCompleted += 1;
      if (isOnline) {
        todayOnlineCount += 1;
        if (isPaid) {
          todayOnlineAmount += amt;
          todayGrossPaid += amt;
        }
      } else {
        todayCodCount += 1;
        if (isPaid) {
          todayCodCollectedAmount += amt;
          todayGrossPaid += amt;
        }
      }
    }

    transactions.push({
      id: "TXN-" + b.id.replace(/^CWM-/, ""),
      bookingId: b.id,
      billNo: b.billNo || "",
      date: dKey,
      timestamp: b.collectedAt || b.created,
      customer: b.customer,
      phone: b.phone,
      vehicle: b.vehicle,
      packageName: b.packageName,
      addonsCount: Array.isArray(b.addons) ? b.addons.length : 0,
      paymentMethod: isOnline ? "upi" : "cash",
      paymentStatus: isPaid ? "paid" : "pending",
      status: b.status,
      grossAmount: amt,
      earnings: earned,
      collectedBy: b.collectedBy || (isOnline ? "Online UPI" : ""),
    });
  }

  const totalEarnings = Math.round((grossRevenue * rate) / 100);
  const platformShare = grossRevenue - totalEarnings;
  const todayEarnings = Math.round((todayGrossPaid * rate) / 100);
  const staffSettlements = (db.settlements || []).filter((st) => st.staffId === s.id);
  const cashDepositedToCompany = staffSettlements
    .filter((st) => st.type === "cash-deposit")
    .reduce((sum, st) => sum + Number(st.amount || 0), 0);
  const payoutsReceivedFromCompany = staffSettlements
    .filter((st) => st.type === "payout")
    .reduce((sum, st) => sum + Number(st.amount || 0), 0);
  const unsettledCashInHand = Math.max(0, cashCollected - cashDepositedToCompany);
  const netSettlement = (totalEarnings - payoutsReceivedFromCompany) - unsettledCashInHand;

  const dailyBreakdown = Array.from(dayMap.values()).sort((a, b) => b.date.localeCompare(a.date));
  transactions.sort((a, b) => String(b.timestamp || "").localeCompare(String(a.timestamp || "")));

  return {
    summary: {
      todayDate: today,
      todayWashes,
      todayCompleted,
      todayOnlineCount,
      todayOnlineAmount,
      todayCodCount,
      todayCodCollectedAmount,
      todayEarnings,
      totalWashes: nonCancelled.length,
      completedWashes: nonCancelled.filter((b) => b.status === "completed").length,
      activeWashes: nonCancelled.filter((b) => !["completed", "cancelled"].includes(b.status)).length,
      onlineJobsCount,
      onlineAmount,
      codJobsCount,
      codPaidCount,
      codPendingCount,
      cashCollected,
      grossRevenue,
      commissionRate: rate,
      totalEarnings,
      platformShare,
      cashDepositedToCompany,
      payoutsReceivedFromCompany,
      unsettledCashInHand,
      netSettlement,
    },
    settlements: staffSettlements,
    dailyBreakdown,
    transactions,
  };
}

// mode: "public" (default) -> no contact/KYC fields at all.
// "self" -> a staff member's own phone/email (they already know these,
//   reasonable to echo back for their own profile view), but NEVER their own
//   Aadhaar number: the staff portal UI never displays it after the one-time
//   registration submission, so there is no reason for it to be sent back to
//   the browser and sit in localStorage on every login/dashboard load.
// "admin" -> everything, including Aadhaar, for KYC review by Admin only.
function enrichStaff(mode = "public") {
  if (mode === true) mode = "admin"; // back-compat with the old boolean flag
  if (mode === false) mode = "public";
  return db.staff.map((s) => {
    const analytics = computeStaffAnalytics(s);
    const sum = analytics.summary;
    const base = {
      id: s.id,
      name: s.name || s.legalName,
      legalName: s.legalName || s.name,
      role: s.role || "Wash technician",
      areas: Array.isArray(s.areas) ? s.areas : [],
      available: s.available !== false,
      approvalStatus: s.approvalStatus || "approved",
      approvalNote: s.approvalNote || "",
      phoneVerified: s.phoneVerified !== false,
      emailVerified: s.emailVerified !== false,
      commissionRate: sum.commissionRate,
      photo: s.photo || "",
      service: "car-wash",
      cashCollected: sum.cashCollected,
      cashJobsCount: sum.codPaidCount,
      onlineAmount: sum.onlineAmount,
      onlineJobsCount: sum.onlineJobsCount,
      totalEarnings: sum.totalEarnings,
      unsettledCashInHand: sum.unsettledCashInHand,
      netSettlement: sum.netSettlement,
      todayWashes: sum.todayWashes,
      completedWashes: sum.completedWashes,
      assignedCount: sum.totalWashes,
      rating: (() => {
        const staffBIds = new Set(db.bookings.filter((b) => b.staffId === s.id).map((b) => b.id));
        const revs = db.reviews.filter((r) => r.bookingId && staffBIds.has(r.bookingId));
        if (!revs.length) return 4.9;
        return Math.round((revs.reduce((a, r) => a + Number(r.rating || 5), 0) / revs.length) * 10) / 10;
      })(),
    };
    if (mode === "admin") {
      return {
        ...base,
        phone: s.phone || "",
        email: s.email || "",
        aadhaar: s.aadhaar || "",
        joinedAt: s.joinedAt || "",
      };
    }
    if (mode === "self") {
      return {
        ...base,
        phone: s.phone || "",
        email: s.email || "",
        joinedAt: s.joinedAt || "",
      };
    }
    return base;
  });
}

function enrichBookingForCustomer(order, includePrivate) {
  const assignedStaff = order.staffId ? db.staff.find((s) => s.id === order.staffId) : null;
  const accepted = order.staffAccepted === undefined ? Boolean(order.staffId && order.status !== "waiting") : Boolean(order.staffAccepted);
  return {
    ...order,
    phone: includePrivate ? order.phone : maskPhone(order.phone),
    startOtp: includePrivate ? (order.startOtp || "") : "",
    staffAccepted: accepted,
    staffPhone: accepted && assignedStaff ? (assignedStaff.phone || "") : "",
    // Proof photos are strictly Admin + Staff internal — never exposed to customers
    beforePhoto: "",
    afterPhoto: "",
    pdfSig: order.billNo ? signBillToken(order.billNo) : "",
  };
}

function publicState(adminView = false) {
  return {
    bookings: adminView ? db.bookings : [],
    bills: adminView ? db.bills : [],
    addons: db.addons,
    rates: db.rates,
    areas: db.areas,
    slots: db.slots,
    staff: enrichStaff(adminView),
    coupons: adminView ? db.coupons : (db.coupons || []).filter((c) => c.active),
    plans: db.plans,
    subscriptions: adminView ? db.subscriptions : [],
    settlements: adminView ? db.settlements : [],
    tickets: adminView ? db.tickets : [],
    auditLogs: adminView ? (db.auditLogs || []) : [],
    reviews: adminView ? db.reviews : (db.reviews || []).filter((r) => r.visible !== false),
    messages: adminView ? db.messages : [],
    profile: db.profile,
    users: adminView
      ? db.users.map((u) => {
          const userBookings = db.bookings.filter((b) => b.phone === u.phone);
          return {
            ...u,
            totalServices: userBookings.length,
            completedServices: userBookings.filter((b) => b.status === "completed").length,
          };
        })
      : [],
  };
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method || "GET";

  try {
    // Public state (Admin token unlocks sensitive staff KYC fields like Aadhaar/email/phone)
    if (method === "GET" && pathname === "/api/state") {
      return sendJson(res, 200, publicState(isAdminAuth(req)));
    }

    // Secure single-booking lookup for /track/ (masks PII & hides startOtp from anonymous users)
    if (method === "GET" && /^\/api\/track\/[^/]+$/.test(pathname)) {
      const ref = decodeURIComponent(pathname.slice("/api/track/".length)).trim().toUpperCase();
      const order = db.bookings.find((b) => b.id.toUpperCase() === ref);
      if (!order) return sendJson(res, 404, { error: "Booking not found." });
      const authUser = getAuthUser(req);
      const authStaff = getAuthStaff(req);
      const admin = isAdminAuth(req);
      const isOwnerUser = Boolean(authUser && authUser.user.phone === order.phone);
      const isInternal = Boolean(admin || (authStaff && authStaff.staff.id === order.staffId));
      const assignedStaff = order.staffId ? db.staff.find((s) => s.id === order.staffId) : null;
      const accepted = order.staffAccepted === undefined ? Boolean(order.staffId && order.status !== "waiting") : Boolean(order.staffAccepted);
      const safeOrder = isInternal
        ? {
            ...order,
            staffAccepted: accepted,
            staffPhone: assignedStaff ? (assignedStaff.phone || "") : "",
            pdfSig: order.billNo ? signBillToken(order.billNo) : "",
          }
        : enrichBookingForCustomer(order, isOwnerUser);
      return sendJson(res, 200, { ok: true, booking: safeOrder });
    }

    // Available staff for a specific PIN area (used live on /book/)
    if (method === "GET" && pathname === "/api/staff/available") {
      const pin = String(urlObj.searchParams.get("pin") || "").replace(/\D/g, "").slice(0, 6);
      const allAvailable = db.staff.filter((s) => (s.approvalStatus || "approved") === "approved" && s.available !== false);
      const areaAvailable = pin.length === 6
        ? allAvailable.filter((s) => !s.areas?.length || s.areas.includes(pin))
        : allAvailable;
      return sendJson(res, 200, {
        ok: true,
        pin,
        totalAvailable: allAvailable.length,
        areaCount: areaAvailable.length,
        staff: areaAvailable.map((s) => {
          const enr = enrichStaff(false).find((e) => e.id === s.id);
          return {
            id: s.id,
            name: s.legalName || s.name,
            role: s.role,
            photo: s.photo || "",
            areas: s.areas || [],
            rating: enr?.rating ?? 4.9,
            completedWashes: enr?.completedWashes ?? 0,
          };
        }),
      });
    }

    // Admin Auth
    if (method === "POST" && pathname === "/api/admin/login") {
      if (!checkRateLimit("admin-login:" + clientIp(req), 8, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many login attempts. Please wait 10 minutes." });
      }
      const body = await readBody(req);
      if (!verifySecret(String(body.password || ""), db.adminPassword)) {
        addAudit("anonymous", "admin-login-failed", "Failed admin login from " + clientIp(req));
        saveDb();
        return sendJson(res, 401, { error: "Invalid admin password." });
      }
      const token = crypto.randomBytes(24).toString("hex");
      putSession(db.adminSessions, token, { at: new Date().toISOString() }, ADMIN_SESSION_MS);
      addAudit("Admin", "admin-login", "Admin signed in from " + clientIp(req));
      saveDb();
      return sendJson(res, 200, { ok: true, token, state: publicState(true) });
    }

    if (method === "GET" && pathname === "/api/admin/me") {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }

    if (method === "POST" && pathname === "/api/admin/logout") {
      const token = getBearer(req);
      if (token && db.adminSessions[token]) {
        delete db.adminSessions[token];
        saveDb();
      }
      return sendJson(res, 200, { ok: true });
    }

    if (method === "POST" && pathname === "/api/admin/password") {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      if (!checkRateLimit("admin-change-password:" + clientIp(req), 8, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many attempts. Please wait a few minutes." });
      }
      const body = await readBody(req);
      const currentPass = String(body.currentPassword || "");
      const nextPass = String(body.password || "").trim();
      if (!verifySecret(currentPass, db.adminPassword)) {
        addAudit("Admin", "password-change-failed", "Wrong current password from " + clientIp(req));
        saveDb();
        return sendJson(res, 401, { error: "Current password is incorrect." });
      }
      if (nextPass.length < 8) return sendJson(res, 400, { error: "New password must be at least 8 characters." });
      db.adminPassword = hashSecret(nextPass);
      // Sign every other admin session out so a stolen older token stops
      // working the moment the password is changed; keep the session that
      // just made this change signed in.
      const myToken = getBearer(req);
      for (const token of Object.keys(db.adminSessions)) {
        if (token !== myToken) delete db.adminSessions[token];
      }
      addAudit("Admin", "password-changed", "Admin updated panel password from " + clientIp(req));
      saveDb();
      return sendJson(res, 200, { ok: true });
    }

    // Staff Phone & Email OTP Verification
    if (method === "POST" && pathname === "/api/staff/send-otp") {
      if (!checkRateLimit("staff-send-otp:" + clientIp(req), 10, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many OTP requests. Please wait a few minutes." });
      }
      const body = await readBody(req);
      const type = body.type === "email" ? "email" : "phone";
      const target = type === "email"
        ? String(body.target || "").trim().toLowerCase().slice(0, 100)
        : String(body.target || "").replace(/\D/g, "").slice(0, 10);
      if (type === "phone" && !/^[6-9]\d{9}$/.test(target)) {
        return sendJson(res, 400, { error: "Enter a valid 10-digit Indian mobile number." });
      }
      if (type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
        return sendJson(res, 400, { error: "Enter a valid email address." });
      }
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      staffOtpStore.set(`${type}:${target}`, { otp, expiresAt: Date.now() + 10 * 60 * 1000 });
      // Only print the OTP to the server console in local/demo mode (no real
      // SMS/email provider wired up yet). Once SMS_API_KEY is set, an actual
      // provider call should replace this and the code must never be logged.
      if (!process.env.SMS_API_KEY) {
        console.log(`[CarWashMan Staff ${type.toUpperCase()} OTP] ${target} => ${otp}`);
      }
      return sendJson(res, 200, {
        ok: true,
        type,
        target,
        demoOtp: process.env.SMS_API_KEY ? undefined : otp,
      });
    }

    if (method === "POST" && pathname === "/api/staff/verify-otp") {
      const body = await readBody(req);
      const type = body.type === "email" ? "email" : "phone";
      const target = type === "email"
        ? String(body.target || "").trim().toLowerCase().slice(0, 100)
        : String(body.target || "").replace(/\D/g, "").slice(0, 10);
      const otp = String(body.otp || "").replace(/\D/g, "").slice(0, 6);
      const key = `${type}:${target}`;
      if (!checkRateLimit("staff-verify-otp:" + clientIp(req) + ":" + key, 10, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many OTP verification attempts. Please wait." });
      }
      const record = staffOtpStore.get(key);
      if (!record || record.expiresAt < Date.now()) {
        staffOtpStore.delete(key);
        return sendJson(res, 400, { error: `Invalid or expired ${type} OTP. Please request a new code.` });
      }
      if (record.otp !== otp) {
        record.attempts = (record.attempts || 0) + 1;
        if (record.attempts >= 5) staffOtpStore.delete(key);
        return sendJson(res, 400, { error: `Invalid ${type} OTP. Please check and try again.` });
      }
      staffOtpStore.delete(key);
      staffVerifiedStore.set(key, Date.now() + 30 * 60 * 1000);
      return sendJson(res, 200, { ok: true, type, target, verified: true });
    }

    // Staff Onboarding (Requires Phone + Email OTP Verification; enters PENDING ADMIN APPROVAL state)
    if (method === "POST" && pathname === "/api/staff/register") {
      const body = await readBody(req);
      const legalName = String(body.legalName || "").trim().slice(0, 80);
      const phone = String(body.phone || "").replace(/\D/g, "").slice(0, 10);
      const email = String(body.email || "").trim().toLowerCase().slice(0, 100);
      const aadhaar = String(body.aadhaar || "").replace(/\D/g, "").slice(0, 12);
      const pinCode = String(body.pinCode || "").replace(/\D/g, "").slice(0, 6);
      const role = String(body.role || "Doorstep Wash Technician").trim().slice(0, 65);
      const photo = String(body.photo || "");
      const areas = Array.isArray(body.areas) ? body.areas.filter((p) => /^\d{6}$/.test(p)) : [];

      if (legalName.length < 2) return sendJson(res, 400, { error: "Legal full name is required." });
      if (!/^[6-9]\d{9}$/.test(phone)) return sendJson(res, 400, { error: "Valid 10-digit mobile number is required." });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(res, 400, { error: "Valid email address is required." });
      if (aadhaar.length !== 12) return sendJson(res, 400, { error: "Valid 12-digit Aadhaar card number is required." });
      if (pinCode.length < 4) return sendJson(res, 400, { error: "Set a 4 to 6 digit Staff Login PIN." });
      if (!isValidImageDataUrl(photo)) return sendJson(res, 400, { error: "Valid PNG/JPG/WebP live camera photo under 2.5 MB is required to join as staff." });

      const phoneOk = (staffVerifiedStore.get(`phone:${phone}`) || 0) > Date.now();
      const emailOk = (staffVerifiedStore.get(`email:${email}`) || 0) > Date.now();
      if (!phoneOk) return sendJson(res, 400, { error: "Please verify your mobile number via OTP first." });
      if (!emailOk) return sendJson(res, 400, { error: "Please verify your email address via OTP first." });

      if (db.staff.some((s) => s.phone === phone)) {
        return sendJson(res, 409, { error: "A staff account with this mobile number already exists. Please log in." });
      }

      staffVerifiedStore.delete(`phone:${phone}`);
      staffVerifiedStore.delete(`email:${email}`);

      const staffMember = {
        id: "stf-" + crypto.randomBytes(3).toString("hex"),
        name: legalName,
        legalName,
        role,
        phone,
        email,
        aadhaar,
        pinCode: hashSecret(pinCode),
        areas: areas.length ? areas : db.areas.filter((a) => a.active).map((a) => a.pin),
        available: true,
        approvalStatus: "pending",
        approvalNote: "",
        phoneVerified: true,
        emailVerified: true,
        commissionRate: 70,
        photo,
        joinedAt: new Date().toISOString(),
        service: "car-wash",
      };
      db.staff.push(staffMember);
      const token = crypto.randomBytes(24).toString("hex");
      putSession(db.staffSessions, token, staffMember.id, STAFF_SESSION_MS);
      saveDb();
      return sendJson(res, 201, { ok: true, token, staff: enrichStaff("self").find((s) => s.id === staffMember.id) });
    }

    // Staff Login (Mobile + Staff PIN)
    if (method === "POST" && pathname === "/api/staff/login") {
      const body = await readBody(req);
      const phone = String(body.phone || "").replace(/\D/g, "").slice(0, 10);
      if (!checkRateLimit("staff-login:" + clientIp(req) + ":" + phone, 8, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many PIN attempts. Please wait 10 minutes." });
      }
      const pinCode = String(body.pinCode || "").replace(/\D/g, "").slice(0, 6);
      const staffMember = db.staff.find((s) => s.phone === phone && verifySecret(pinCode, s.pinCode));
      if (!staffMember) {
        return sendJson(res, 401, { error: "Invalid mobile number or staff PIN." });
      }
      const token = crypto.randomBytes(24).toString("hex");
      putSession(db.staffSessions, token, staffMember.id, STAFF_SESSION_MS);
      saveDb();
      return sendJson(res, 200, { ok: true, token, staff: enrichStaff("self").find((s) => s.id === staffMember.id) });
    }

    if (method === "POST" && pathname === "/api/staff/logout") {
      const token = getBearer(req);
      if (token && db.staffSessions[token]) {
        delete db.staffSessions[token];
        saveDb();
      }
      return sendJson(res, 200, { ok: true });
    }

    // Staff Dashboard (Strictly isolated to jobs assigned to this staff; includes full analytics, per-day report & transaction ledger)
    if (method === "GET" && pathname === "/api/staff/dashboard") {
      const auth = getAuthStaff(req);
      if (!auth) return sendJson(res, 401, { error: "Please log in to the Staff Portal." });
      const staffInfo = enrichStaff("self").find((s) => s.id === auth.staff.id);
      const approved = (auth.staff.approvalStatus || "approved") === "approved";
      const staffAreas = Array.isArray(auth.staff.areas) ? auth.staff.areas : [];
      const isStaffOnDuty = auth.staff.available !== false;
      const incomingRequests = approved
        ? db.bookings.filter((b) => {
            if (["completed", "cancelled"].includes(b.status)) return false;
            const accepted = b.staffAccepted === undefined ? Boolean(b.staffId && b.status !== "waiting") : Boolean(b.staffAccepted);
            if (accepted) return false;
            const declined = Array.isArray(b.declinedByStaffIds) ? b.declinedByStaffIds : [];
            if (declined.includes(auth.staff.id)) return false;
            if (b.staffId === auth.staff.id) return true;
            if (!b.staffId && isStaffOnDuty && (!staffAreas.length || staffAreas.includes(b.pin))) return true;
            return false;
          })
        : [];
      const bookings = approved
        ? db.bookings.filter((b) => {
            if (b.staffId !== auth.staff.id) return false;
            const accepted = b.staffAccepted === undefined ? Boolean(b.staffId && b.status !== "waiting") : Boolean(b.staffAccepted);
            return accepted || ["completed", "cancelled"].includes(b.status);
          })
        : [];
      const bookingIds = new Set(bookings.map((b) => b.id));
      const bills = approved
        ? db.bills.filter((bill) => bookingIds.has(bill.bookingId) || bill.collectedByStaffId === auth.staff.id)
        : [];
      const analytics = computeStaffAnalytics(auth.staff);
      return sendJson(res, 200, {
        ok: true,
        staff: staffInfo,
        incomingRequests,
        bookings,
        bills,
        cashCollected: analytics.summary.cashCollected,
        cashJobsCount: analytics.summary.codPaidCount,
        summary: analytics.summary,
        settlements: analytics.settlements,
        dailyBreakdown: analytics.dailyBreakdown,
        transactions: analytics.transactions,
      });
    }

    // Admin Approves or Rejects Staff KYC
    if (method === "PATCH" && /^\/api\/staff\/[^/]+\/approval$/.test(pathname)) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const id = decodeURIComponent(pathname.split("/")[3]);
      const staffMember = db.staff.find((s) => s.id === id);
      if (!staffMember) return sendJson(res, 404, { error: "Staff not found" });
      const body = await readBody(req);
      const nextStatus = ["approved", "rejected", "pending"].includes(body.approvalStatus) ? body.approvalStatus : "approved";
      staffMember.approvalStatus = nextStatus;
      staffMember.approvalNote = String(body.note || "").trim().slice(0, 180);
      staffMember.approvedAt = nextStatus === "approved" ? new Date().toISOString() : "";
      addAudit("Admin", "staff-" + nextStatus, `${staffMember.legalName || staffMember.name} marked ${nextStatus}`);
      saveDb();
      return sendJson(res, 200, { ok: true, approvalStatus: nextStatus, state: publicState(true) });
    }

    // Staff Availability Toggle (Staff self or Admin)
    if (method === "PATCH" && /^\/api\/staff\/[^/]+\/availability$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split("/")[3]);
      const authStaff = getAuthStaff(req);
      if (!isAdminAuth(req) && (!authStaff || authStaff.staff.id !== id)) {
        return sendJson(res, 401, { error: "Unauthorized" });
      }
      const staffMember = db.staff.find((s) => s.id === id);
      if (!staffMember) return sendJson(res, 404, { error: "Staff not found" });
      const body = await readBody(req);
      staffMember.available = Boolean(body.available);
      saveDb();
      return sendJson(res, 200, { ok: true, available: staffMember.available, state: publicState(isAdminAuth(req)) });
    }

    // Download Real PDF Bill
    if (method === "GET" && /^\/api\/bills\/[^/]+\/pdf$/.test(pathname)) {
      const billNo = decodeURIComponent(pathname.split("/")[3]);
      const bill = db.bills.find((b) => b.billNo === billNo || b.bookingId === billNo);
      if (!bill) return sendJson(res, 404, { error: "Bill not generated yet." });
      const admin = isAdminAuth(req, urlObj);
      const authUser = getAuthUser(req, urlObj);
      const authStaff = getAuthStaff(req, urlObj);
      const sig = urlObj.searchParams.get("sig") || "";
      const booking = db.bookings.find((b) => b.id === bill.bookingId);
      const allowed = Boolean(
        admin ||
        (authUser && authUser.user.phone === bill.phone) ||
        (authStaff && (bill.collectedByStaffId === authStaff.staff.id || (booking && booking.staffId === authStaff.staff.id))) ||
        verifyBillToken(bill.billNo, sig)
      );
      if (!allowed) {
        return sendJson(res, 401, { error: "Sign in to download this invoice PDF." });
      }
      const safeFile = String(bill.billNo || "invoice").replace(/[^A-Za-z0-9_-]/g, "");
      const pdfBuf = buildInvoicePdf(bill, db.profile);
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFile}.pdf"`,
        "Content-Length": pdfBuf.length,
        "Cache-Control": "no-store",
      });
      res.end(pdfBuf);
      return;
    }

    // Customer OTP Auth
    if (method === "POST" && pathname === "/api/auth/send-otp") {
      if (!checkRateLimit("cust-send-otp:" + clientIp(req), 10, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many OTP requests. Please wait a few minutes." });
      }
      const body = await readBody(req);
      const name = String(body.name || "").trim().slice(0, 80);
      const phone = String(body.phone || "").replace(/\D/g, "").slice(0, 10);
      if (name.length < 2 || !/^[6-9]\d{9}$/.test(phone)) {
        return sendJson(res, 400, { error: "Enter a valid name and 10-digit Indian mobile number." });
      }
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      otpStore.set(phone, { otp, name, expiresAt: Date.now() + 5 * 60 * 1000 });
      if (!process.env.SMS_API_KEY) {
        console.log(`[CarWashMan OTP] +91 ${phone} (${name}) => ${otp}`);
      }
      return sendJson(res, 200, {
        ok: true,
        phone,
        expiresInSeconds: 300,
        demoOtp: process.env.SMS_API_KEY ? undefined : otp,
      });
    }

    if (method === "POST" && pathname === "/api/auth/verify-otp") {
      const body = await readBody(req);
      const phone = String(body.phone || "").replace(/\D/g, "").slice(0, 10);
      if (!checkRateLimit("cust-verify-otp:" + clientIp(req) + ":" + phone, 10, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many OTP verification attempts. Please wait." });
      }
      const otp = String(body.otp || "").replace(/\D/g, "").slice(0, 6);
      const record = otpStore.get(phone);
      if (!record || record.expiresAt < Date.now()) {
        otpStore.delete(phone);
        return sendJson(res, 400, { error: "Invalid or expired OTP. Please request a new code." });
      }
      if (record.otp !== otp) {
        record.attempts = (record.attempts || 0) + 1;
        if (record.attempts >= 5) otpStore.delete(phone);
        return sendJson(res, 400, { error: "Invalid OTP. Please check and try again." });
      }
      otpStore.delete(phone);
      const cleanName = String(body.name || record.name || "").trim().slice(0, 80) || record.name;
      const now = new Date().toISOString();
      let user = db.users.find((u) => u.phone === phone);
      if (user) {
        user.name = cleanName;
        user.verified = true;
        user.verifiedAt = now;
      } else {
        user = { id: "usr-" + crypto.randomBytes(4).toString("hex"), name: cleanName, phone, verified: true, verifiedAt: now };
        db.users.unshift(user);
      }
      const token = crypto.randomBytes(24).toString("hex");
      putSession(db.sessions, token, phone, CUSTOMER_SESSION_MS);
      saveDb();
      const totalServices = db.bookings.filter((b) => b.phone === phone).length;
      return sendJson(res, 200, { ok: true, token, user: { ...user, totalServices } });
    }

    if (method === "GET" && pathname === "/api/auth/me") {
      const auth = getAuthUser(req);
      if (!auth) return sendJson(res, 401, { error: "Not authenticated" });
      const totalServices = db.bookings.filter((b) => b.phone === auth.user.phone).length;
      return sendJson(res, 200, { ok: true, user: { ...auth.user, totalServices } });
    }

    if (method === "POST" && pathname === "/api/auth/logout") {
      const auth = getAuthUser(req);
      if (auth) {
        delete db.sessions[auth.token];
        saveDb();
      }
      return sendJson(res, 200, { ok: true });
    }

    if (method === "GET" && pathname === "/api/my-services") {
      const auth = getAuthUser(req);
      if (!auth) return sendJson(res, 401, { error: "Please verify your phone number to view your services." });
      const userBookings = db.bookings.filter((b) => b.phone === auth.user.phone);
      const userBills = db.bills.filter((b) => b.phone === auth.user.phone);
      const reviewedBookingIds = db.reviews
        .filter((r) => r.bookingId && r.phone === auth.user.phone)
        .map((r) => r.bookingId);
      return sendJson(res, 200, {
        ok: true,
        user: auth.user,
        stats: {
          total: userBookings.length,
          active: userBookings.filter((b) => !["completed", "cancelled"].includes(b.status)).length,
          completed: userBookings.filter((b) => b.status === "completed").length,
          cancelled: userBookings.filter((b) => b.status === "cancelled").length,
        },
        bookings: userBookings.map((b) => enrichBookingForCustomer(b, true)),
        bills: userBills,
        reviewedBookingIds,
        garage: db.garage[auth.user.phone] || { vehicles: [], addresses: [] },
        subscriptions: (db.subscriptions || []).filter((sub) => sub.phone === auth.user.phone),
        tickets: (db.tickets || []).filter((t) => t.phone === auth.user.phone),
        plans: db.plans || [],
      });
    }

    // Create Booking:
    // - Auto-checks area staff availability (if 0 available -> status = "waiting", else assigns an available staff)
    // - Online UPI -> generates INV-ONL-... bill IMMEDIATELY
    // - Offline Cash -> does NOT generate bill yet (bill generates ONLY when staff collects cash!)
    if (method === "POST" && pathname === "/api/bookings") {
      if (!checkRateLimit("create-booking:" + clientIp(req), 20, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many booking attempts. Please wait a few minutes." });
      }
      const auth = getAuthUser(req);
      const body = await readBody(req);
      const phone = String(body.phone || "").replace(/\D/g, "").slice(0, 10);
      const customer = String(body.customer || "").trim().slice(0, 80);
      if (!auth || auth.user.phone !== phone) {
        return sendJson(res, 401, { error: "Phone number must be verified via OTP before booking a wash." });
      }
      const isOnline = body.paymentMethod === "upi";
      const upiRef = isOnline ? String(body.upiRef || "").trim().slice(0, 48) : "";
      if (isOnline && upiRef.length < 4) {
        return sendJson(res, 400, { error: "Enter your UPI Transaction ID / UTR reference to verify online payment." });
      }

      const rawAddons = Array.isArray(body.addons) ? body.addons : [];
      const verifiedAddons = rawAddons
        .map((item) => {
          const found = db.addons.find((a) => a.id === item.id);
          return found ? { id: found.id, name: found.name, price: Number(found.price) } : null;
        })
        .filter(Boolean);
      const addonsTotal = verifiedAddons.reduce((sum, a) => sum + a.price, 0);
      const packageId = ["exterior", "inside-out", "deep-clean"].includes(body.packageId) ? body.packageId : "exterior";
      const basePrice = computeAuthoritativeBasePrice(db.rates, packageId, body.vehicleId || body.vehicle);
      const subtotal = basePrice + addonsTotal;
      let discount = 0;
      let appliedCoupon = "";
      let usedSubscriptionId = "";

      const visitDate = String(body.date || todayDateIST()).trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate) || visitDate < todayDateIST()) {
        return sendJson(res, 400, { error: "Please choose today or a future date for your wash visit." });
      }
      const pinCheck = String(body.pin || "").replace(/\D/g, "").slice(0, 6);
      if (!db.areas.some((a) => a.pin === pinCheck && a.active)) {
        return sendJson(res, 400, { error: "Selected PIN code is outside our active service areas." });
      }
      if (isOnline && isDuplicateUpiRef(upiRef)) {
        return sendJson(res, 409, { error: "This UPI Transaction ID / UTR has already been used for another order." });
      }

      const bookedCategory = getVehicleCategory(body.vehicleId || body.vehicle);
      const subId = String(body.subscriptionId || "").trim();
      if (subId) {
        const sub = (db.subscriptions || []).find((s) => s.id === subId && s.phone === phone && s.washesRemaining > 0);
        if (!sub) {
          return sendJson(res, 400, { error: "Selected Monthly Wash Plan has no remaining washes." });
        }
        if (sub.expiresAt && new Date(sub.expiresAt).getTime() < Date.now()) {
          return sendJson(res, 400, { error: "Selected Monthly Wash Plan has expired." });
        }
        if (sub.vehicleCategory && sub.vehicleCategory !== bookedCategory) {
          return sendJson(res, 400, { error: `This ${sub.planName} is valid only for ${sub.vehicleCategory} vehicles, not ${bookedCategory}.` });
        }
        discount = basePrice;
        appliedCoupon = "PLAN: " + sub.planName;
        usedSubscriptionId = sub.id;
        sub.washesRemaining -= 1;
      } else if (body.couponCode) {
        const codeUp = String(body.couponCode).trim().toUpperCase();
        const coupon = (db.coupons || []).find((c) => c.code === codeUp && c.active);
        if (coupon && subtotal >= Number(coupon.minAmount || 0)) {
          if (coupon.type === "percent") {
            discount = Math.min(Number(coupon.maxDiscount || 9999), Math.round((subtotal * Number(coupon.value || 0)) / 100));
          } else {
            discount = Math.min(subtotal, Number(coupon.value || 0));
          }
          appliedCoupon = coupon.code;
        }
      }
      const total = Math.max(0, subtotal - discount);
      const startOtp = String(Math.floor(1000 + Math.random() * 9000));
      const vehicleNumber = String(body.vehicleNumber || "").trim().toUpperCase().slice(0, 20);

      const pin = String(body.pin || "");
      const preferredStaffId = String(body.preferredStaffId || "").trim();
      const areaStaff = db.staff.filter(
        (s) => (s.approvalStatus || "approved") === "approved" && s.available !== false && (!s.areas?.length || s.areas.includes(pin))
      );
      const preferred = preferredStaffId ? areaStaff.find((s) => s.id === preferredStaffId) : null;
      const assignedStaff = preferred || null;
      const hasAreaStaff = areaStaff.length > 0;
      const initialStatus = hasAreaStaff ? "confirmed" : "waiting";

      const now = new Date().toISOString();
      const code = crypto.randomBytes(3).toString("hex").toUpperCase();
      const bookingId = "CWM-" + code;
      const billNo = isOnline ? "INV-ONL-" + code : "";

      const events = [
        {
          text: isOnline
            ? `Wash visit requested & paid online via UPI (Ref: ${upiRef})`
            : "Wash visit requested (Offline Cash on Service — bill will generate on cash payment)",
          at: now,
        },
      ];
      if (assignedStaff) {
        events.push({ text: `Booking sent to ${assignedStaff.legalName || assignedStaff.name} & Admin — awaiting acceptance`, at: now });
      } else if (hasAreaStaff) {
        events.push({ text: `Booking broadcast to ${areaStaff.length} available area technician(s) & Admin — awaiting acceptance`, at: now });
      } else {
        events.push({ text: "Waiting list — no technician currently free in this area (Admin notified)", at: now });
      }

      const booking = {
        id: bookingId,
        billNo,
        billType: isOnline ? "online" : "offline",
        service: "car-wash",
        packageId: String(body.packageId || "exterior"),
        packageName: String(body.packageName || "Exterior Wash"),
        basePrice,
        addons: verifiedAddons,
        addonsTotal,
        vehicle: String(body.vehicle || "Hatchback"),
        vehicleNumber,
        startOtp,
        otpVerified: false,
        checklist: DEFAULT_SOP_CHECKLIST.map((item) => ({ ...item })),
        beforePhoto: "",
        afterPhoto: "",
        couponCode: appliedCoupon,
        discount,
        subscriptionId: usedSubscriptionId,
        refundStatus: "",
        estimate: total,
        date: String(body.date || now.slice(0, 10)),
        slot: String(body.slot || "10:00 am – 12:00 pm"),
        customer: customer || auth.user.name,
        phone,
        pin,
        address: String(body.address || "").trim(),
        notes: String(body.notes || "").trim(),
        status: initialStatus,
        payment: isOnline ? "upi" : "unpaid",
        paymentMethod: isOnline ? "upi" : "cash",
        paymentStatus: isOnline ? "paid" : "pending",
        upiRef,
        collectedBy: isOnline ? "Online UPI" : "",
        collectedByStaffId: "",
        collectedAt: isOnline ? now : "",
        staffId: assignedStaff ? assignedStaff.id : "",
        staffName: assignedStaff ? (assignedStaff.legalName || assignedStaff.name) : "",
        staffAccepted: false,
        declinedByStaffIds: [],
        acceptedAt: "",
        created: now,
        events,
      };

      let bill = null;
      if (isOnline) {
        bill = {
          billNo,
          billType: "online",
          bookingId,
          issuedAt: now,
          customer: booking.customer,
          phone: booking.phone,
          address: booking.address,
          pin: booking.pin,
          vehicle: booking.vehicle,
          vehicleNumber: booking.vehicleNumber,
          couponCode: booking.couponCode,
          discount: booking.discount,
          packageName: booking.packageName,
          basePrice,
          addons: verifiedAddons,
          addonsTotal,
          total,
          bookedAt: now,
          visitDate: booking.date,
          visitSlot: booking.slot,
          paymentMethod: "upi",
          payment: "upi",
          paymentStatus: "paid",
          upiId: db.profile.upiId || "carwashman@upi",
          upiRef,
          collectedBy: "Online UPI",
          collectedByStaffId: "",
          collectedAt: now,
        };
        db.bills.unshift(bill);
      }

      db.bookings.unshift(booking);
      saveDb();
      return sendJson(res, 201, { ok: true, booking: enrichBookingForCustomer(booking, true), bill, waiting: !hasAreaStaff, state: publicState(isAdminAuth(req)) });
    }

    // Staff accepts or declines/cancels an incoming area booking request
    if (method === "POST" && /^\/api\/bookings\/[^/]+\/staff-response$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split("/")[3]);
      const authStaff = getAuthStaff(req);
      const admin = isAdminAuth(req);
      if (!authStaff && !admin) return sendJson(res, 401, { error: "Staff or Admin login required." });
      if (authStaff && !admin && (authStaff.staff.approvalStatus || "approved") !== "approved") {
        return sendJson(res, 403, { error: "Your staff account is pending Admin approval." });
      }
      const order = db.bookings.find((b) => b.id === id);
      if (!order) return sendJson(res, 404, { error: "Booking not found." });
      if (["completed", "cancelled"].includes(order.status)) {
        return sendJson(res, 400, { error: "This booking is already closed." });
      }
      const body = await readBody(req);
      const action = String(body.action || "").toLowerCase();
      const reason = String(body.reason || "").trim().slice(0, 140);
      const now = new Date().toISOString();

      if (action === "accept") {
        const staffMember = authStaff ? authStaff.staff : db.staff.find((s) => s.id === body.staffId);
        if (!staffMember) return sendJson(res, 400, { error: "Technician not found." });
        if (order.staffAccepted && order.staffId && order.staffId !== staffMember.id && !admin) {
          return sendJson(res, 409, { error: "Another technician has already accepted this booking." });
        }
        const staffAreas = Array.isArray(staffMember.areas) ? staffMember.areas : [];
        if (!admin && order.staffId && order.staffId !== staffMember.id) {
          return sendJson(res, 403, { error: "This booking was specifically requested for another technician." });
        }
        if (!admin && !order.staffId && staffAreas.length && !staffAreas.includes(order.pin)) {
          return sendJson(res, 403, { error: "This booking PIN is outside your assigned service areas." });
        }
        const staffDisplay = staffMember.legalName || staffMember.name;
        order.staffId = staffMember.id;
        order.staffName = staffDisplay;
        order.staffAccepted = true;
        order.acceptedAt = now;
        if (order.status === "waiting" || order.status === "booked") {
          order.status = "confirmed";
        }
        order.events.push({
          text: `Service accepted by ${staffDisplay} — technician phone shared with customer on Track page`,
          at: now,
        });
        addAudit(staffDisplay, "booking-accepted", `Accepted booking ${order.id} (PIN ${order.pin})`);
        saveDb();
        return sendJson(res, 200, { ok: true, booking: order, state: publicState(admin) });
      }

      if (action === "decline") {
        const staffMember = authStaff ? authStaff.staff : null;
        if (!staffMember) return sendJson(res, 400, { error: "Staff session required to decline." });
        const staffDisplay = staffMember.legalName || staffMember.name;
        if (!Array.isArray(order.declinedByStaffIds)) order.declinedByStaffIds = [];
        if (!order.declinedByStaffIds.includes(staffMember.id)) {
          order.declinedByStaffIds.push(staffMember.id);
        }
        if (order.staffId === staffMember.id) {
          order.staffId = "";
          order.staffName = "";
          order.staffAccepted = false;
        }
        order.events.push({
          text: `${staffDisplay} declined this request${reason ? ` (${reason})` : ""} — available for other area staff or Admin`,
          at: now,
        });
        addAudit(staffDisplay, "booking-declined", `Declined booking ${order.id}${reason ? `: ${reason}` : ""}`);
        saveDb();
        return sendJson(res, 200, { ok: true, booking: order, state: publicState(admin) });
      }

      return sendJson(res, 400, { error: "Action must be accept or decline." });
    }

    // Staff / Admin collects cash on service -> GENERATES the Offline Cash Bill (INV-OFF-...) with Staff Name!
    if (method === "POST" && /^\/api\/bookings\/[^/]+\/collect-cash$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split("/")[3]);
      const authStaff = getAuthStaff(req);
      const admin = isAdminAuth(req);
      if (!authStaff && !admin) {
        return sendJson(res, 401, { error: "Staff or Admin login required to collect cash." });
      }
      if (authStaff && !admin && (authStaff.staff.approvalStatus || "approved") !== "approved") {
        return sendJson(res, 403, { error: "Your staff account is pending Admin approval." });
      }
      const order = db.bookings.find((b) => b.id === id);
      if (!order) return sendJson(res, 404, { error: "Booking not found" });
      if (authStaff && !admin && order.staffId && order.staffId !== authStaff.staff.id) {
        return sendJson(res, 403, { error: "Forbidden: this visit is assigned to another technician." });
      }
      if (order.status === "cancelled") return sendJson(res, 400, { error: "Cannot collect cash for a cancelled booking." });
      if (order.paymentStatus === "paid") return sendJson(res, 400, { error: "Payment is already recorded for this booking." });

      const body = await readBody(req);
      const staffMember = authStaff?.staff || db.staff.find((s) => s.id === (body.staffId || order.staffId));
      const collectorName = staffMember ? (staffMember.legalName || staffMember.name) : String(body.collectorName || "Admin / Service Team").trim().slice(0, 70);
      const collectorId = staffMember ? staffMember.id : "";
      const now = new Date().toISOString();

      const billNo = order.billNo || ("INV-OFF-" + order.id.replace(/^CWM-/, ""));
      order.billNo = billNo;
      order.payment = "cash";
      order.paymentStatus = "paid";
      order.collectedBy = collectorName;
      order.collectedByStaffId = collectorId;
      order.collectedAt = now;
      if (staffMember && !order.staffId) {
        order.staffId = staffMember.id;
        order.staffName = collectorName;
      }
      order.events.push({
        text: `Cash collected (₹${order.estimate}) by ${collectorName} — Offline Bill ${billNo} generated`,
        at: now,
      });

      let bill = db.bills.find((b) => b.bookingId === order.id || b.billNo === billNo);
      if (!bill) {
        bill = {
          billNo,
          billType: "offline",
          bookingId: order.id,
          issuedAt: now,
          customer: order.customer,
          phone: order.phone,
          address: order.address,
          pin: order.pin,
          vehicle: order.vehicle,
          vehicleNumber: order.vehicleNumber || "",
          couponCode: order.couponCode || "",
          discount: order.discount || 0,
          packageName: order.packageName,
          basePrice: order.basePrice || order.estimate,
          addons: order.addons || [],
          addonsTotal: order.addonsTotal || 0,
          total: order.estimate,
          bookedAt: order.created,
          visitDate: order.date,
          visitSlot: order.slot,
          paymentMethod: "cash",
          payment: "cash",
          paymentStatus: "paid",
          upiId: "",
          upiRef: "",
          collectedBy: collectorName,
          collectedByStaffId: collectorId,
          collectedAt: now,
        };
        db.bills.unshift(bill);
      } else {
        bill.payment = "cash";
        bill.paymentStatus = "paid";
        bill.collectedBy = collectorName;
        bill.collectedByStaffId = collectorId;
        bill.collectedAt = now;
      }

      addAudit(collectorName, "cash-collected", `Collected ₹${order.estimate} for ${order.id} (${billNo})`);
      saveDb();
      return sendJson(res, 200, { ok: true, booking: order, bill, state: publicState(admin) });
    }

    if (method === "PATCH" && /^\/api\/bookings\/[^/]+$/.test(pathname)) {
      const id = decodeURIComponent(pathname.slice("/api/bookings/".length));
      const authStaff = getAuthStaff(req);
      const admin = isAdminAuth(req);
      if (!authStaff && !admin) return sendJson(res, 401, { error: "Admin or Staff login required." });
      if (authStaff && !admin && (authStaff.staff.approvalStatus || "approved") !== "approved") {
        return sendJson(res, 403, { error: "Your staff account is pending Admin approval." });
      }
      const body = await readBody(req);
      const order = db.bookings.find((b) => b.id === id);
      if (!order) return sendJson(res, 404, { error: "Booking not found" });
      if (authStaff && !admin && order.staffId && order.staffId !== authStaff.staff.id) {
        return sendJson(res, 403, { error: "Forbidden: this visit is assigned to another technician." });
      }
      const now = new Date().toISOString();
      if (body.status && statusNames[body.status] && body.status !== order.status) {
        if ((body.status === "in-service" || body.status === "completed") && authStaff && !admin && order.startOtp && !order.otpVerified) {
          if (!checkRateLimit("start-otp:" + order.id, 6, 10 * 60 * 1000)) {
            return sendJson(res, 429, { error: "Too many wrong Start OTP attempts. Wait 10 minutes or contact Admin." });
          }
          const providedOtp = String(body.startOtp || "").replace(/\D/g, "").slice(0, 4);
          if (providedOtp !== String(order.startOtp)) {
            return sendJson(res, 400, { error: "Enter the customer's 4-digit Wash Start OTP before starting or completing the wash." });
          }
          order.otpVerified = true;
          order.events.push({ text: "Wash Start OTP verified with customer", at: now });
        }
        if (body.status === "completed" && authStaff && !admin) {
          if (body.afterPhoto && isValidImageDataUrl(body.afterPhoto)) {
            order.afterPhoto = body.afterPhoto;
          }
          if (!order.afterPhoto && !order.beforePhoto) {
            return sendJson(res, 400, { error: "Please upload the completed wash proof photo before marking as Done (sent to Admin only)." });
          }
          if (order.paymentMethod === "cash" && order.paymentStatus !== "paid" && order.payment !== "cash") {
            return sendJson(res, 400, { error: "For Cash on Delivery, please click 'Mark as Paid (Cash Collected)' first so the bill is generated before marking Done." });
          }
        }
        order.status = body.status;
        order.events.push({
          text: body.status === "completed"
            ? "Wash marked as Done — completion proof photo sent to Admin"
            : statusNames[body.status],
          at: now,
        });
        if (body.status === "completed") {
          addAudit(
            authStaff ? (authStaff.staff.legalName || authStaff.staff.name) : "Admin",
            "wash-completed",
            `Marked ${order.id} as Done with completion proof photo`
          );
        }
      }
      if (admin && typeof body.staffId === "string") {
        const staffMember = db.staff.find((s) => s.id === body.staffId);
        order.staffId = staffMember ? staffMember.id : "";
        order.staffName = staffMember ? (staffMember.legalName || staffMember.name) : "";
        order.staffAccepted = Boolean(staffMember);
        if (staffMember) order.acceptedAt = now;
        if (staffMember && (order.status === "waiting" || order.status === "booked")) {
          order.status = "confirmed";
        }
        order.events.push({
          text: staffMember ? `${order.staffName} assigned & approved by Admin — phone visible on Track page` : "Technician unassigned by Admin",
          at: now,
        });
        addAudit("Admin", "admin-assign", `${order.id} -> ${staffMember ? order.staffName : "Unassigned"}`);
      }
      if (admin && body.payment && ["unpaid", "cash", "upi"].includes(body.payment)) {
        order.payment = body.payment;
        order.paymentStatus = body.payment === "unpaid" ? "pending" : "paid";
      }
      saveDb();
      return sendJson(res, 200, { ok: true, booking: order, state: publicState(admin) });
    }

    // Admin-only mutations
    if (method === "POST" && pathname === "/api/addons") {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const body = await readBody(req);
      const name = String(body.name || "").trim().slice(0, 70);
      const price = Math.max(1, Math.round(Number(body.price) || 0));
      const detail = String(body.detail || "").trim().slice(0, 180);
      const categories = Array.isArray(body.categories) && body.categories.length ? body.categories : ["four-wheeler", "bike", "three-wheeler"];
      if (!name || !price) return sendJson(res, 400, { error: "Name and price are required." });
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + crypto.randomBytes(2).toString("hex");
      db.addons.push({ id, name, price, detail, categories });
      saveDb();
      return sendJson(res, 201, { ok: true, state: publicState(true) });
    }

    if (method === "DELETE" && pathname.startsWith("/api/addons/")) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const id = decodeURIComponent(pathname.slice("/api/addons/".length));
      db.addons = db.addons.filter((a) => a.id !== id);
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }

    if (method === "POST" && pathname === "/api/reviews") {
      if (!checkRateLimit("create-review:" + clientIp(req), 12, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many review submissions. Please wait a few minutes." });
      }
      const body = await readBody(req);
      const quote = String(body.quote || "").trim().slice(0, 320);
      const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5)));
      if (quote.length < 6) return sendJson(res, 400, { error: "Please write a short review (at least 6 characters)." });
      const now = new Date().toISOString();
      if (body.source === "admin") {
        if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
        const name = String(body.name || "").trim().slice(0, 60);
        if (name.length < 2) return sendJson(res, 400, { error: "Customer name is required." });
        const review = { id: "rev-" + crypto.randomBytes(4).toString("hex"), name, area: String(body.area || "Verified Customer").trim().slice(0, 70), rating, quote, visible: true, created: now };
        db.reviews.unshift(review);
        saveDb();
        return sendJson(res, 201, { ok: true, review, state: publicState(true) });
      }
      const auth = getAuthUser(req);
      if (!auth) return sendJson(res, 401, { error: "Please verify your phone number to rate a completed service." });
      const bookingId = String(body.bookingId || "");
      const booking = db.bookings.find((b) => b.id === bookingId && b.phone === auth.user.phone);
      if (!booking) return sendJson(res, 404, { error: "Matching booking not found." });
      if (booking.status !== "completed") return sendJson(res, 400, { error: "You can rate a wash once completed." });
      if (db.reviews.some((r) => r.bookingId === booking.id)) return sendJson(res, 409, { error: "Already rated." });
      const areaObj = db.areas.find((a) => a.pin === booking.pin);
      const review = {
        id: "rev-" + crypto.randomBytes(4).toString("hex"),
        bookingId: booking.id,
        phone: auth.user.phone,
        name: auth.user.name,
        area: `${areaObj ? areaObj.name : booking.pin} · ${booking.vehicle}`,
        rating,
        quote,
        visible: true,
        created: now,
      };
      db.reviews.unshift(review);
      saveDb();
      return sendJson(res, 201, { ok: true, review, state: publicState(false) });
    }

    if (method === "PATCH" && pathname.startsWith("/api/reviews/")) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const id = decodeURIComponent(pathname.slice("/api/reviews/".length));
      const body = await readBody(req);
      const rev = db.reviews.find((r) => r.id === id);
      if (!rev) return sendJson(res, 404, { error: "Review not found" });
      if (typeof body.visible === "boolean") rev.visible = body.visible;
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }

    if (method === "DELETE" && pathname.startsWith("/api/reviews/")) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const id = decodeURIComponent(pathname.slice("/api/reviews/".length));
      db.reviews = db.reviews.filter((r) => r.id !== id);
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }

    if (method === "POST" && pathname === "/api/messages") {
      if (!checkRateLimit("create-message:" + clientIp(req), 12, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many messages sent. Please wait a few minutes." });
      }
      const body = await readBody(req);
      const name = String(body.name || "").trim().slice(0, 80);
      const contact = String(body.contact || "").trim().slice(0, 100);
      const topic = String(body.topic || "General").trim().slice(0, 80);
      const message = String(body.message || "").trim().slice(0, 500);
      if (name.length < 2 || contact.length < 5 || message.length < 6) return sendJson(res, 400, { error: "Please fill in all fields." });
      const item = { id: "msg-" + crypto.randomBytes(4).toString("hex"), name, contact, topic, message, resolved: false, created: new Date().toISOString() };
      db.messages.unshift(item);
      saveDb();
      return sendJson(res, 201, { ok: true, message: item, state: publicState(false) });
    }

    if (method === "PATCH" && pathname.startsWith("/api/messages/")) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const id = decodeURIComponent(pathname.slice("/api/messages/".length));
      const body = await readBody(req);
      const item = db.messages.find((m) => m.id === id);
      if (!item) return sendJson(res, 404, { error: "Message not found" });
      if (typeof body.resolved === "boolean") item.resolved = body.resolved;
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }

    if (method === "DELETE" && pathname.startsWith("/api/messages/")) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const id = decodeURIComponent(pathname.slice("/api/messages/".length));
      db.messages = db.messages.filter((m) => m.id !== id);
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }

    if (method === "PUT" && pathname.startsWith("/api/rates/")) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const id = decodeURIComponent(pathname.slice("/api/rates/".length));
      const body = await readBody(req);
      const rate = Math.max(1, Math.round(Number(body.rate) || 0));
      if (!rate) return sendJson(res, 400, { error: "Invalid rate" });
      db.rates[id] = rate;
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }

    if (method === "PUT" && pathname === "/api/areas") {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const body = await readBody(req);
      const pin = String(body.pin || "").replace(/\D/g, "").slice(0, 6);
      const name = String(body.name || "").trim().slice(0, 40);
      if (pin.length !== 6 || !name) return sendJson(res, 400, { error: "Invalid PIN or area name" });
      const active = typeof body.active === "boolean" ? body.active : true;
      const existing = db.areas.find((a) => a.pin === pin);
      if (existing) { existing.name = name; existing.active = active; }
      else db.areas.push({ pin, name, active });
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }

    if (method === "DELETE" && pathname.startsWith("/api/areas/")) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const pin = decodeURIComponent(pathname.slice("/api/areas/".length));
      db.areas = db.areas.filter((a) => a.pin !== pin);
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }

    if (method === "PUT" && pathname.startsWith("/api/slots/")) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const id = decodeURIComponent(pathname.slice("/api/slots/".length));
      const body = await readBody(req);
      const slot = db.slots.find((s) => s.id === id);
      if (!slot) return sendJson(res, 404, { error: "Slot not found" });
      slot.active = Boolean(body.active);
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }

    if (method === "POST" && pathname === "/api/staff") {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const body = await readBody(req);
      const name = String(body.name || "").trim().slice(0, 70);
      const role = String(body.role || "Wash technician").trim().slice(0, 65);
      const phone = String(body.phone || "").replace(/\D/g, "").slice(0, 10);
      const email = String(body.email || "").trim().slice(0, 100);
      const aadhaar = String(body.aadhaar || "").replace(/\D/g, "").slice(0, 12);
      const pinCode = String(body.pinCode || "1234").replace(/\D/g, "").slice(0, 6);
      const areas = Array.isArray(body.areas) && body.areas.length ? body.areas : db.areas.filter((a) => a.active).map((a) => a.pin);
      if (!name || !role) return sendJson(res, 400, { error: "Name and role required" });
      db.staff.push({
        id: "stf-" + crypto.randomBytes(3).toString("hex"),
        name,
        legalName: name,
        role,
        phone,
        email,
        aadhaar,
        // Hashed immediately (not left in plain text relying on the loadDb
        // migration step below to fix it on next restart) — self-registered
        // staff via /api/staff/register already did this correctly; this
        // admin-add path previously stored the PIN as plain text.
        pinCode: hashSecret(pinCode),
        areas,
        available: true,
        approvalStatus: "approved",
        approvalNote: "",
        phoneVerified: true,
        emailVerified: true,
        commissionRate: 70,
        photo: "",
        joinedAt: new Date().toISOString(),
        service: "car-wash",
      });
      saveDb();
      return sendJson(res, 201, { ok: true, state: publicState(true) });
    }

    if (method === "DELETE" && pathname.startsWith("/api/staff/")) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const id = decodeURIComponent(pathname.slice("/api/staff/".length));
      db.staff = db.staff.filter((s) => s.id !== id);
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }

    if (method === "PUT" && pathname === "/api/profile") {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const body = await readBody(req);
      db.profile = {
        brandName: String(body.brandName || db.profile.brandName).trim().slice(0, 60),
        email: String(body.email || db.profile.email).trim().slice(0, 80),
        phone: String(body.phone || db.profile.phone).trim().slice(0, 40),
        hours: String(body.hours || db.profile.hours).trim().slice(0, 80),
        address: String(body.address || db.profile.address).trim().slice(0, 120),
        upiId: String(body.upiId ?? db.profile.upiId ?? "carwashman@upi").trim().slice(0, 80),
        upiName: String(body.upiName ?? db.profile.upiName ?? "CarWashMan").trim().slice(0, 60),
      };
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }


    // Before / After Wash Photos (Staff or Admin)
    if (method === "POST" && /^\/api\/bookings\/[^/]+\/photos$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split("/")[3]);
      const authStaff = getAuthStaff(req);
      const admin = isAdminAuth(req);
      if (!authStaff && !admin) return sendJson(res, 401, { error: "Staff or Admin login required." });
      const order = db.bookings.find((b) => b.id === id);
      if (!order) return sendJson(res, 404, { error: "Booking not found" });
      if (authStaff && !admin && order.staffId && order.staffId !== authStaff.staff.id) {
        return sendJson(res, 403, { error: "Forbidden: this visit is assigned to another technician." });
      }
      const body = await readBody(req);
      const kind = body.kind === "after" ? "after" : "before";
      const photo = String(body.photo || "");
      if (!isValidImageDataUrl(photo)) return sendJson(res, 400, { error: "Valid PNG/JPG/WebP image under 2.5 MB required." });
      const now = new Date().toISOString();
      if (kind === "before") {
        order.beforePhoto = photo;
        order.events.push({ text: "Before-wash inspection photo uploaded by technician", at: now });
      } else {
        order.afterPhoto = photo;
        order.events.push({ text: "After-wash completion photo uploaded by technician", at: now });
      }
      saveDb();
      return sendJson(res, 200, { ok: true, booking: order, state: publicState(admin) });
    }

    // Customer Reschedule Booking
    if (method === "PATCH" && /^\/api\/bookings\/[^/]+\/reschedule$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split("/")[3]);
      const auth = getAuthUser(req);
      if (!auth) return sendJson(res, 401, { error: "Customer login required." });
      const order = db.bookings.find((b) => b.id === id && b.phone === auth.user.phone);
      if (!order) return sendJson(res, 404, { error: "Booking not found" });
      if (["completed", "cancelled", "in-service"].includes(order.status)) {
        return sendJson(res, 400, { error: "Cannot reschedule an in-service, completed, or cancelled booking." });
      }
      const body = await readBody(req);
      const nextDate = String(body.date || "").trim().slice(0, 10);
      const nextSlot = String(body.slot || "").trim().slice(0, 40);
      if (!nextDate || !nextSlot) return sendJson(res, 400, { error: "New date and time window are required." });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate) || nextDate < todayDateIST()) return sendJson(res, 400, { error: "Reschedule date cannot be in the past." });
      order.date = nextDate;
      order.slot = nextSlot;
      order.events.push({ text: `Rescheduled by customer to ${nextDate} (${nextSlot})`, at: new Date().toISOString() });
      saveDb();
      return sendJson(res, 200, { ok: true, booking: order, state: publicState(false) });
    }

    // Customer Cancel Booking (Auto-creates Refund Request if paid online via UPI)
    if (method === "POST" && /^\/api\/bookings\/[^/]+\/cancel$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split("/")[3]);
      const auth = getAuthUser(req);
      if (!auth) return sendJson(res, 401, { error: "Customer login required." });
      const order = db.bookings.find((b) => b.id === id && b.phone === auth.user.phone);
      if (!order) return sendJson(res, 404, { error: "Booking not found" });
      if (["completed", "cancelled", "in-service"].includes(order.status)) {
        return sendJson(res, 400, { error: "Cannot cancel a wash that is already in progress, completed, or cancelled." });
      }
      const body = await readBody(req);
      const reason = String(body.reason || "Cancelled by customer").trim().slice(0, 160);
      const now = new Date().toISOString();
      order.status = "cancelled";
      order.cancelReason = reason;
      if (order.subscriptionId) {
        const sub = (db.subscriptions || []).find((s) => s.id === order.subscriptionId);
        if (sub && sub.washesRemaining < sub.washesTotal) {
          sub.washesRemaining += 1;
          order.events.push({ text: `1 Wash Credit automatically restored to ${sub.planName}`, at: now });
        }
      }
      if (order.payment === "upi" || (order.paymentMethod === "upi" && order.paymentStatus === "paid")) {
        order.refundStatus = "requested";
        order.events.push({ text: `Cancelled by customer (${reason}) — Online UPI Refund Requested`, at: now });
      } else {
        order.events.push({ text: `Cancelled by customer (${reason})`, at: now });
      }
      saveDb();
      return sendJson(res, 200, { ok: true, booking: order, state: publicState(false) });
    }

    // Admin Approves / Completes Refund
    if (method === "POST" && /^\/api\/bookings\/[^/]+\/refund$/.test(pathname)) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const id = decodeURIComponent(pathname.split("/")[3]);
      const order = db.bookings.find((b) => b.id === id);
      if (!order) return sendJson(res, 404, { error: "Booking not found" });
      const now = new Date().toISOString();
      order.refundStatus = "refunded";
      order.refundedAt = now;
      order.events.push({ text: `Online UPI Refund of ₹${order.estimate} processed by Admin`, at: now });
      addAudit("Admin", "refund-processed", `Refunded ₹${order.estimate} for ${order.id}`);
      saveDb();
      return sendJson(res, 200, { ok: true, booking: order, state: publicState(true) });
    }

    // Admin Settles Staff Cash Deposit or Payout
    if (method === "POST" && /^\/api\/staff\/[^/]+\/settle$/.test(pathname)) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const id = decodeURIComponent(pathname.split("/")[3]);
      const staffMember = db.staff.find((s) => s.id === id);
      if (!staffMember) return sendJson(res, 404, { error: "Staff not found" });
      const body = await readBody(req);
      const type = body.type === "payout" ? "payout" : "cash-deposit";
      const amount = Math.max(1, Math.round(Number(body.amount) || 0));
      if (!amount) return sendJson(res, 400, { error: "Valid settlement amount required." });
      const record = {
        id: "SET-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
        staffId: staffMember.id,
        staffName: staffMember.legalName || staffMember.name,
        type,
        amount,
        note: String(body.note || (type === "payout" ? "Company earnings payout" : "Cash handed over to office")).trim().slice(0, 140),
        settledAt: new Date().toISOString(),
      };
      db.settlements.unshift(record);
      addAudit("Admin", "staff-settlement", `${type} ₹${amount} for ${record.staffName}`);
      saveDb();
      return sendJson(res, 201, { ok: true, settlement: record, state: publicState(true) });
    }

    // Coupon Validation (Public) & Admin Coupon Management
    if (method === "POST" && pathname === "/api/coupons/validate") {
      const body = await readBody(req);
      const code = String(body.code || "").trim().toUpperCase();
      const subtotal = Math.max(0, Number(body.subtotal) || 0);
      const coupon = (db.coupons || []).find((c) => c.code === code && c.active);
      if (!coupon) return sendJson(res, 404, { error: "Invalid or inactive promo code." });
      if (subtotal < Number(coupon.minAmount || 0)) {
        return sendJson(res, 400, { error: `Minimum order of ₹${coupon.minAmount} required for ${coupon.code}.` });
      }
      const discount = coupon.type === "percent"
        ? Math.min(Number(coupon.maxDiscount || 9999), Math.round((subtotal * Number(coupon.value || 0)) / 100))
        : Math.min(subtotal, Number(coupon.value || 0));
      return sendJson(res, 200, { ok: true, coupon, discount });
    }

    if (method === "POST" && pathname === "/api/coupons") {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const body = await readBody(req);
      const code = String(body.code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
      const type = body.type === "percent" ? "percent" : "flat";
      const value = Math.max(1, Math.round(Number(body.value) || 0));
      const minAmount = Math.max(0, Math.round(Number(body.minAmount) || 0));
      const maxDiscount = Math.max(value, Math.round(Number(body.maxDiscount) || value));
      if (code.length < 3) return sendJson(res, 400, { error: "Coupon code must be at least 3 characters." });
      const existing = db.coupons.find((c) => c.code === code);
      const label = type === "percent" ? `${value}% OFF (up to ₹${maxDiscount})` : `₹${value} OFF on orders above ₹${minAmount}`;
      if (existing) {
        Object.assign(existing, { type, value, minAmount, maxDiscount, active: true, label });
      } else {
        db.coupons.unshift({ code, type, value, minAmount, maxDiscount, active: true, label });
      }
      saveDb();
      return sendJson(res, 201, { ok: true, state: publicState(true) });
    }

    if (method === "PATCH" && pathname.startsWith("/api/coupons/")) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const code = decodeURIComponent(pathname.slice("/api/coupons/".length)).toUpperCase();
      const c = db.coupons.find((item) => item.code === code);
      if (!c) return sendJson(res, 404, { error: "Coupon not found" });
      const body = await readBody(req);
      if (typeof body.active === "boolean") c.active = body.active;
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }

    if (method === "DELETE" && pathname.startsWith("/api/coupons/")) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const code = decodeURIComponent(pathname.slice("/api/coupons/".length)).toUpperCase();
      db.coupons = db.coupons.filter((item) => item.code !== code);
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }

    // Monthly Wash Subscriptions (Customer Subscribe)
    if (method === "POST" && pathname === "/api/subscriptions") {
      const auth = getAuthUser(req);
      if (!auth) return sendJson(res, 401, { error: "Please verify your phone to subscribe to a wash plan." });
      const body = await readBody(req);
      const plan = (db.plans || []).find((p) => p.id === body.planId);
      if (!plan) return sendJson(res, 404, { error: "Plan not found." });
      const subUpi = String(body.upiRef || "").trim().slice(0, 48);
      if (subUpi.length < 4) return sendJson(res, 400, { error: "Valid UPI Transaction ID / UTR is required." });
      if (isDuplicateUpiRef(subUpi)) return sendJson(res, 409, { error: "This UPI Transaction ID / UTR has already been used." });
      const now = new Date();
      const expires = new Date(now.getTime() + (plan.validityDays || 30) * 86400000);
      const sub = {
        id: "SUB-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
        phone: auth.user.phone,
        customer: auth.user.name,
        planId: plan.id,
        planName: plan.name,
        vehicleCategory: plan.vehicleCategory,
        washesTotal: plan.washesTotal,
        washesRemaining: plan.washesTotal,
        price: plan.price,
        upiRef: String(body.upiRef || "SUB-UPI").trim().slice(0, 48),
        purchasedAt: now.toISOString(),
        expiresAt: expires.toISOString(),
      };
      db.subscriptions.unshift(sub);
      saveDb();
      return sendJson(res, 201, { ok: true, subscription: sub });
    }

    // Customer My Garage (Save / Delete Vehicles & Addresses)
    if (method === "POST" && pathname === "/api/my-garage") {
      const auth = getAuthUser(req);
      if (!auth) return sendJson(res, 401, { error: "Customer login required." });
      const body = await readBody(req);
      if (!db.garage[auth.user.phone]) db.garage[auth.user.phone] = { vehicles: [], addresses: [] };
      const g = db.garage[auth.user.phone];
      if (body.kind === "vehicle") {
        const regNumber = String(body.regNumber || "").trim().toUpperCase().slice(0, 20);
        const label = String(body.label || "").trim().slice(0, 60);
        const vehicleId = String(body.vehicleId || "hatchback");
        if (!label) return sendJson(res, 400, { error: "Vehicle model/label is required." });
        g.vehicles.unshift({ id: "veh-" + crypto.randomBytes(3).toString("hex"), vehicleId, label, regNumber });
      } else if (body.kind === "address") {
        const pin = String(body.pin || "").replace(/\D/g, "").slice(0, 6);
        const address = String(body.address || "").trim().slice(0, 220);
        const label = String(body.label || "Saved Spot").trim().slice(0, 40);
        const notes = String(body.notes || "").trim().slice(0, 220);
        if (pin.length !== 6 || address.length < 6) return sendJson(res, 400, { error: "Valid 6-digit PIN and address required." });
        g.addresses.unshift({ id: "adr-" + crypto.randomBytes(3).toString("hex"), label, pin, address, notes });
      }
      saveDb();
      return sendJson(res, 201, { ok: true, garage: g });
    }

    if (method === "DELETE" && pathname.startsWith("/api/my-garage/")) {
      const auth = getAuthUser(req);
      if (!auth) return sendJson(res, 401, { error: "Customer login required." });
      const id = decodeURIComponent(pathname.slice("/api/my-garage/".length));
      const g = db.garage[auth.user.phone];
      if (g) {
        g.vehicles = g.vehicles.filter((v) => v.id !== id);
        g.addresses = g.addresses.filter((a) => a.id !== id);
        saveDb();
      }
      return sendJson(res, 200, { ok: true, garage: g || { vehicles: [], addresses: [] } });
    }

    // Re-Wash / Quality Issue Tickets (Customer submit, Admin resolve)
    if (method === "POST" && pathname === "/api/tickets") {
      if (!checkRateLimit("create-ticket:" + clientIp(req), 12, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many tickets submitted. Please wait a few minutes." });
      }
      const auth = getAuthUser(req);
      if (!auth) return sendJson(res, 401, { error: "Customer login required." });
      const body = await readBody(req);
      const bookingId = String(body.bookingId || "");
      const issue = String(body.issue || "").trim().slice(0, 320);
      if (!bookingId || issue.length < 6) return sendJson(res, 400, { error: "Describe the issue (at least 6 characters)." });
      const booking = db.bookings.find((b) => b.id === bookingId && b.phone === auth.user.phone);
      if (!booking) return sendJson(res, 404, { error: "Booking not found." });
      const ticket = {
        id: "TKT-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
        bookingId,
        customer: auth.user.name,
        phone: auth.user.phone,
        staffName: booking.staffName || "",
        issue,
        status: "open",
        createdAt: new Date().toISOString(),
      };
      db.tickets.unshift(ticket);
      saveDb();
      return sendJson(res, 201, { ok: true, ticket });
    }

    if (method === "PATCH" && pathname.startsWith("/api/tickets/")) {
      if (!isAdminAuth(req)) return sendJson(res, 401, { error: "Admin login required" });
      const id = decodeURIComponent(pathname.slice("/api/tickets/".length));
      const t = db.tickets.find((item) => item.id === id);
      if (!t) return sendJson(res, 404, { error: "Ticket not found" });
      const body = await readBody(req);
      t.status = body.status === "resolved" ? "resolved" : "open";
      saveDb();
      return sendJson(res, 200, { ok: true, state: publicState(true) });
    }


    // Technician 5-Point Quality SOP Checklist
    if (method === "POST" && /^\/api\/bookings\/[^/]+\/checklist$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split("/")[3]);
      const authStaff = getAuthStaff(req);
      const admin = isAdminAuth(req);
      if (!authStaff && !admin) return sendJson(res, 401, { error: "Staff or Admin login required." });
      const order = db.bookings.find((b) => b.id === id);
      if (!order) return sendJson(res, 404, { error: "Booking not found." });
      if (authStaff && !admin && order.staffId && order.staffId !== authStaff.staff.id) {
        return sendJson(res, 403, { error: "Forbidden: this visit is assigned to another technician." });
      }
      const body = await readBody(req);
      if (!Array.isArray(order.checklist) || !order.checklist.length) {
        order.checklist = DEFAULT_SOP_CHECKLIST.map((item) => ({ ...item }));
      }
      const item = order.checklist.find((c) => c.id === body.itemId);
      if (!item) return sendJson(res, 400, { error: "Checklist item not found." });
      item.done = Boolean(body.done);
      saveDb();
      return sendJson(res, 200, { ok: true, booking: order, checklist: order.checklist });
    }

    // On-Site Mid-Service Extra Add-on Upsell (Staff or Admin adds polish/care on customer request)
    if (method === "POST" && /^\/api\/bookings\/[^/]+\/add-addon$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split("/")[3]);
      const authStaff = getAuthStaff(req);
      const admin = isAdminAuth(req);
      if (!authStaff && !admin) return sendJson(res, 401, { error: "Staff or Admin login required." });
      const order = db.bookings.find((b) => b.id === id);
      if (!order) return sendJson(res, 404, { error: "Booking not found." });
      if (authStaff && !admin && order.staffId && order.staffId !== authStaff.staff.id) {
        return sendJson(res, 403, { error: "Forbidden: this visit is assigned to another technician." });
      }
      if (order.status === "cancelled" || order.paymentStatus === "paid") {
        return sendJson(res, 400, { error: "Cannot add on-site extras to a cancelled or already-paid booking." });
      }
      const body = await readBody(req);
      const addon = db.addons.find((a) => a.id === body.addonId);
      if (!addon) return sendJson(res, 404, { error: "Extra service not found." });
      if (!Array.isArray(order.addons)) order.addons = [];
      if (order.addons.some((a) => a.id === addon.id)) {
        return sendJson(res, 400, { error: `${addon.name} is already included in this booking.` });
      }
      order.addons.push({ id: addon.id, name: addon.name, price: Number(addon.price) });
      order.addonsTotal = order.addons.reduce((sum, a) => sum + Number(a.price || 0), 0);
      order.estimate = Math.max(0, Number(order.basePrice || 0) + order.addonsTotal - Number(order.discount || 0));
      const actor = admin ? "Admin" : (authStaff.staff.legalName || authStaff.staff.name);
      order.events.push({ text: `On-site extra added by ${actor}: ${addon.name} (+₹${addon.price})`, at: new Date().toISOString() });
      addAudit(actor, "onsite-addon-added", `Added ${addon.name} (+₹${addon.price}) to ${order.id}`);
      saveDb();
      return sendJson(res, 200, { ok: true, booking: order, state: publicState(admin) });
    }

    // Admin CSV Export for Accounting & Daily Reconciliation
    if (method === "GET" && pathname === "/api/admin/export-csv") {
      if (!isAdminAuth(req, urlObj)) return sendJson(res, 401, { error: "Admin login required." });
      // Prevent CSV/formula injection: Excel/Sheets execute a cell starting with
      // =, +, -, @ (or tab/CR) as a formula when the file is opened. Any of
      // these fields (customer name, vehicle reg no., add-on names, staff
      // name...) can contain attacker-controlled text from a public booking
      // form, so neutralise it before quoting.
      const esc = (v) => {
        let s = String(v ?? "");
        if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
        return '"' + s.replace(/"/g, '""') + '"';
      };
      const header = ["Booking ID", "Bill No", "Date", "Slot", "Customer", "Phone", "PIN", "Vehicle", "Reg No", "Package", "Add-ons", "Discount", "Total (INR)", "Status", "Payment Method", "Payment Status", "Staff", "Collected By"];
      const rows = db.bookings.map((b) => [
        b.id, b.billNo || "", b.date, b.slot, b.customer, b.phone, b.pin, b.vehicle, b.vehicleNumber || "",
        b.packageName, (b.addons || []).map((a) => a.name).join(" + "), b.discount || 0, b.estimate,
        b.status, b.paymentMethod || "", b.paymentStatus || "", b.staffName || "", b.collectedBy || "",
      ].map(esc).join(","));
      const csv = [header.map(esc).join(","), ...rows].join("\n");
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="CarWashMan-Ledger.csv"',
        "Cache-Control": "no-store",
      });
      res.end(csv);
      return;
    }

    return sendJson(res, 404, { error: "API route not found" });
  } catch (err) {
    return sendJson(res, 400, { error: err.message || "Bad request" });
  }
}

// Last-resort safety net: every request path above already has its own
// try/catch, but if something unexpected still throws outside of that (a bug
// we haven't seen yet), log it instead of letting Node's default behaviour
// kill the whole process — without a process manager in front (pm2,
// systemd, etc.) that would take the entire site, booking and admin panel
// down until someone notices and restarts it by hand.
process.on("uncaughtException", (err) => {
  console.error("[CarWashMan] Uncaught exception (server kept running):", err);
});
process.on("unhandledRejection", (err) => {
  console.error("[CarWashMan] Unhandled promise rejection (server kept running):", err);
});

http.createServer((req, res) => {
  const urlObj = new URL(req.url || "/", `http://localhost:${port}`);
  if (urlObj.pathname.startsWith("/api/")) {
    void handleApi(req, res, urlObj);
    return;
  }
  let urlPath = "/";
  try {
    urlPath = decodeURIComponent(urlObj.pathname);
  } catch {
    res.writeHead(400, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad request");
    return;
  }
  if (urlPath.includes("\0")) {
    res.writeHead(400, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad request");
    return;
  }
  const safeRoot = path.resolve(root);
  let filePath = path.resolve(safeRoot, "." + (urlPath.endsWith("/") ? urlPath + "index.html" : urlPath));
  if (filePath !== safeRoot && !filePath.startsWith(safeRoot + path.sep)) {
    res.writeHead(403, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }
  if (!fs.existsSync(filePath) && fs.existsSync(path.join(filePath, "index.html"))) {
    filePath = path.join(filePath, "index.html");
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      // Serve the site's own branded 404 page (generated by `next build`)
      // instead of a bare "Not found" string, with the correct 404 status.
      const notFoundPath = path.join(safeRoot, "404.html");
      fs.readFile(notFoundPath, (nfErr, nfData) => {
        if (nfErr) {
          res.writeHead(404, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
          res.end("Not found");
          return;
        }
        const nonce = crypto.randomBytes(16).toString("base64");
        const html = nfData.toString("utf8").split("<script>").join(`<script nonce="${nonce}">`);
        res.writeHead(404, {
          ...SECURITY_HEADERS,
          "Content-Security-Policy": CONTENT_SECURITY_POLICY.replace(
            "script-src 'self'",
            `script-src 'self' 'nonce-${nonce}'`
          ),
          "Content-Type": "text/html; charset=utf-8",
        });
        res.end(html);
      });
      return;
    }
    const contentType = mime[path.extname(filePath)] || "application/octet-stream";
    if (contentType.startsWith("text/html")) {
      // Next.js's static export embeds a handful of inline, attribute-less
      // <script> tags per page (its own RSC/hydration bootstrap payload, not
      // user content) — a plain script-src 'self' CSP would silently block
      // those and break the whole app. Give each inline script a fresh
      // per-request nonce instead of weakening the policy with
      // 'unsafe-inline'. (Scripts that already have a src= are untouched;
      // they're already same-origin and covered by 'self'.)
      const nonce = crypto.randomBytes(16).toString("base64");
      const html = data.toString("utf8").split("<script>").join(`<script nonce="${nonce}">`);
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        "Content-Security-Policy": CONTENT_SECURITY_POLICY.replace(
          "script-src 'self'",
          `script-src 'self' 'nonce-${nonce}'`
        ),
        "Content-Type": "text/html; charset=utf-8",
      });
      res.end(html);
      return;
    }
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      "Content-Type": contentType,
    });
    res.end(data);
  });
}).listen(port, () => {
  console.log(`CarWashMan full-stack server running at http://localhost:${port}`);
  console.log(`Backend database file: ${dbFile}`);
});
