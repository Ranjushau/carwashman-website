export type Status = "waiting" | "requested" | "confirmed" | "on-the-way" | "in-service" | "completed" | "cancelled";
export type Payment = "unpaid" | "cash" | "upi";
export type PackageId = "exterior" | "inside-out" | "deep-clean";

export interface WashPackage {
  id: PackageId;
  name: string;
  description: string;
  price: number;
  includes: string[];
}

export const packages: WashPackage[] = [
  { id: "exterior", name: "Exterior Wash", price: 299, description: "Refresh dusty paint, wheels and glass in your parking space.", includes: ["Exterior hand wash", "Wheel and tyre clean", "Exterior glass wipe and dry"] },
  { id: "inside-out", name: "Inside & Out", price: 549, description: "An exterior wash with a cabin refresh for your daily drive.", includes: ["Everything in Exterior Wash", "Cabin and mat vacuum", "Dashboard and door-panel wipe"] },
  { id: "deep-clean", name: "Deep Clean", price: 999, description: "A closer clean for built-up dirt in seats, carpets and crevices.", includes: ["Everything in Inside & Out", "Seat and carpet detailing", "Detail brush for crevices"] },
];

export const vehicleTypes = [
  { id: "hatchback", name: "Hatchback", category: "four-wheeler", rateFactor: 1, surcharge: 0 },
  { id: "sedan", name: "Sedan", category: "four-wheeler", rateFactor: 1, surcharge: 50 },
  { id: "suv", name: "SUV / MUV", category: "four-wheeler", rateFactor: 1, surcharge: 100 },
  { id: "bike", name: "Bike / scooter", category: "bike", rateFactor: 0.55, surcharge: 0 },
  { id: "three-wheeler", name: "Three-wheeler", category: "three-wheeler", rateFactor: 0.8, surcharge: 0 },
] as const;

export type VehicleType = (typeof vehicleTypes)[number];
export type VehicleId = VehicleType["id"];

export function findVehicle(id?: string | null) {
  return vehicleTypes.find((vehicle) => vehicle.id === id) ?? vehicleTypes[0];
}

export function findPackage(id?: string | null) {
  return packages.find((item) => item.id === id) ?? packages[0];
}

export function estimateVehicleWash(baseRate: number, vehicle: VehicleType) {
  return Math.max(1, Math.round(baseRate * vehicle.rateFactor) + vehicle.surcharge);
}

type WashCopy = Pick<WashPackage, "name" | "description" | "includes">;

const vehicleWashCopy: Record<"bike" | "three-wheeler", Record<PackageId, WashCopy>> = {
  bike: {
    exterior: { name: "Exterior Wash", description: "Rinse away daily road dust from your bike or scooter.", includes: ["Body, tank and fairing wash", "Wheel and tyre clean", "Wipe and dry"] },
    "inside-out": { name: "Wash & Finish", description: "An exterior wash with a wipe-down of the parts you touch on every ride.", includes: ["Everything in Exterior Wash", "Seat and controls wipe", "Mirrors and lamp lenses"] },
    "deep-clean": { name: "Deep Clean", description: "Spend more time on built-up dirt around exposed panels and tight gaps.", includes: ["Everything in Wash & Finish", "Trim and mudguard detailing", "Detail brush for crevices"] },
  },
  "three-wheeler": {
    exterior: { name: "Exterior Wash", description: "Clean the outside of an auto that spends the day on the road.", includes: ["Exterior body and mudguards", "Wheel and tyre clean", "Windscreen wipe and dry"] },
    "inside-out": { name: "Inside & Out", description: "Clean the outside and refresh the driver and passenger areas.", includes: ["Everything in Exterior Wash", "Passenger bench and floor mat", "Passenger rails and dashboard wipe"] },
    "deep-clean": { name: "Deep Clean", description: "A closer clean for well-used seats, footwells and entry areas.", includes: ["Everything in Inside & Out", "Seat and footwell detailing", "Detail brush for corners"] },
  },
};

export function getVehicleWashCopy(item: WashPackage, vehicle: VehicleType): WashCopy {
  return vehicle.category === "four-wheeler" ? item : vehicleWashCopy[vehicle.category][item.id];
}

export const initialAreas = [
  { pin: "700019", name: "Ballygunge", active: true },
  { pin: "700026", name: "Kalighat", active: true },
  { pin: "700068", name: "Jodhpur Park", active: true },
  { pin: "700064", name: "Salt Lake", active: true },
  { pin: "700156", name: "New Town", active: true },
];

export const initialSlots = [
  { id: "morning", label: "9:00 am – 11:00 am", active: true },
  { id: "midday", label: "11:00 am – 1:00 pm", active: true },
  { id: "afternoon", label: "2:00 pm – 4:00 pm", active: true },
  { id: "evening", label: "4:00 pm – 6:00 pm", active: true },
];

export const statusNames: Record<Status, string> = {
  waiting: "Waiting for staff",
  requested: "Requested",
  confirmed: "Visit confirmed",
  "on-the-way": "Team on the way",
  "in-service": "Washing on site",
  completed: "Wash complete",
  cancelled: "Cancelled",
};

export const visitStages: Status[] = ["requested", "confirmed", "on-the-way", "in-service", "completed"];

export function nextVisitStatus(status: Status): Status | undefined {
  if (status === "waiting") return "confirmed";
  const current = visitStages.indexOf(status);
  return current < 0 ? undefined : visitStages[current + 1];
}

export const visitSteps = [
  { title: "Choose your wash", body: "Select your vehicle and a wash that fits. See the estimated rate before you request a time window." },
  { title: "Share where it’s parked", body: "Enter the parking address and PIN code, then add any gate, basement or society instructions." },
  { title: "Meet the team at your spot", body: "Follow your visit status. The technician arrives at the confirmed address and washes the vehicle there." },
  { title: "Check the finish", body: "Review the completed wash with the technician and settle the bill on site." },
];

export const studioHighlights = [
  { value: "70%", label: "Less water used", detail: "Controlled fan-jet spray uses far less water than open bucket or hose washing." },
  { value: "pH 7", label: "Paint-safe snow foam", detail: "Neutral foam lifts road grime without stripping wax or dulling clear coats." },
  { value: "35 min", label: "Typical on-site visit", detail: "Fast setup in residential parking bays, driveways and society basements." },
  { value: "3-in-1", label: "Cars, bikes & autos", detail: "Dedicated tools and wash steps matched to each vehicle type." },
];

export const washMachines = [
  {
    id: "pressure-washer",
    name: "Portable Pressure Washer",
    spec: "110–120 bar controlled fan jet",
    summary: "Loosens dried mud from wheel arches, mudguards and under-rims without flooding the parking bay.",
    usedFor: "Exterior pre-rinse & wheel arches",
  },
  {
    id: "foam-cannon",
    name: "Snow Foam Cannon",
    spec: "pH-neutral thick foam lance",
    summary: "Coats paint, tank and glass in lubricating foam so grit glides off before any mitt touches the surface.",
    usedFor: "Scratch-free body & fairing wash",
  },
  {
    id: "wet-dry-vacuum",
    name: "Wet & Dry Cabin Vacuum",
    spec: "High-suction compact drum",
    summary: "Pulls sand, crumbs and dust out of floor mats, seat seams, boot carpets and auto footwells.",
    usedFor: "Car cabins & three-wheeler floors",
  },
  {
    id: "detail-kit",
    name: "Microfiber & Soft Brush Kit",
    spec: "Color-coded mitts & crevice brushes",
    summary: "Separate plush cloths for paint, glass and trims plus soft brushes for emblems, vents and spokes.",
    usedFor: "Zero-swirl drying & tight corners",
  },
];

export const careAddons = [
  { name: "Tyre & Trim Dressing", price: 99, detail: "Satin UV protectant for faded black tyres, mudguards and bumper plastics." },
  { name: "Glass Rain-Clear Coat", price: 149, detail: "Hydrophobic windscreen wipe that improves visibility during heavy monsoon showers." },
  { name: "Cabin Odour Refresh", price: 129, detail: "Mild anti-odour mist for seats, carpets and AC vents after a vacuum clean." },
  { name: "Quick Spray Wax Seal", price: 199, detail: "Adds slick water beading and extra shine to car panels or bike tanks." },
];

export const sampleReviews = [
  {
    name: "Anirban D.",
    area: "Ballygunge · Sedan",
    quote: "The technician arrived with the compact pressure washer and vacuum right to our basement slot. Zero mess left on the floor.",
  },
  {
    name: "Sohini M.",
    area: "Salt Lake · Bike / scooter",
    quote: "Loved that they used separate brushes for the rims and microfiber on the tank. Finished in under 30 minutes.",
  },
  {
    name: "Rakesh S.",
    area: "New Town · SUV / MUV",
    quote: "Booked Inside & Out before a family trip. The dashboard, mats and boot looked fresh without having to drive to a wash centre.",
  },
];

export const faqs = [
  { question: "Where does the wash happen?", answer: "The wash team travels to the address you book. Your vehicle is cleaned in an accessible parking space at that location." },
  { question: "What should I prepare before the visit?", answer: "Leave enough space around the vehicle, remove loose belongings for a cabin clean and share any gate or building rules. Mention water or power restrictions in the booking notes so the team can confirm what the selected wash needs." },
  { question: "How is the wash estimate calculated?", answer: "The estimate is based on your vehicle type and selected package. Compare prices and inclusions before requesting a visit." },
  { question: "Can I book a bike or three-wheeler wash?", answer: "Choose Bike or Three-wheeler on the home page for the right inclusions and estimate. The selected vehicle carries into your booking." },
  { question: "Is my parking address in range?", answer: "Use the PIN code checker to see if your parking location is in the listed preview service area." },
  { question: "How do I see when the team will arrive?", answer: "Open Track visit and enter your booking reference to see confirmation, when the team is on the way and when the on-site wash is complete." },
];

export function formatRupees(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function localDay(offset = 0) {
  const date = new Date(Date.now() + offset * 86_400_000);
  return new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Asia/Kolkata" }).format(date);
}

export function dayLabel(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date || "—";
  const parsed = new Date(date + "T12:00:00+05:30");
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", weekday: "short", timeZone: "Asia/Kolkata" })
    .format(parsed);
}
