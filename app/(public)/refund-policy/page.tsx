import type { Metadata } from "next";
import { LegalDocument, type LegalSection } from "@/components/legal-layout";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy | CarWashMan",
  description: "Cancellation windows, rescheduling rules, and refund eligibility for CarWashMan bookings.",
};

const sections: LegalSection[] = [
  {
    heading: "1. Free cancellation window",
    paragraphs: [
      "You can cancel or reschedule your CarWashMan appointment free of charge at any time up to 2 hours before your scheduled arrival window.",
    ],
  },
  {
    heading: "2. Late cancellations & no-access visits",
    paragraphs: [
      "If a cancellation is requested less than 2 hours before the slot—or if the technician arrives at the address and cannot access the vehicle or parking bay after 20 minutes of waiting—a nominal visit fee may apply on prepaid bookings, or the slot may be marked as cancelled.",
    ],
  },
  {
    heading: "3. Service quality guarantee & re-wash",
    paragraphs: [
      "If any exterior panel, wheel, or interior area included in your booked package was missed, please inform the technician during the post-wash inspection or contact CarWashMan within 12 hours of service completion.",
    ],
    bullets: [
      "We will first offer a complimentary touch-up or re-wash at a convenient time.",
      "If a confirmed service defect cannot be resolved through a re-wash, a partial or full refund may be issued at our review team's discretion.",
    ],
  },
  {
    heading: "4. Refund processing timeline",
    paragraphs: [
      "Approved refunds for prepaid UPI or digital payments are initiated back to the original payment method within 5 to 7 business days. Cash payments are not charged until service completion, so cancelled cash bookings require no refund.",
    ],
  },
  {
    heading: "5. How to request a cancellation or refund",
    paragraphs: [
      "Share your booking reference (e.g. CWM-...) via our Contact us page or support phone/email. Our team reviews all refund requests within 24 hours.",
    ],
  },
];

export default function RefundPolicyPage() {
  return (
    <LegalDocument
      title="Refund & Cancellation Policy."
      description="Clear rules for free rescheduling, cancellations, quality touch-ups, and refund timelines."
      updated="December 2026"
      sections={sections}
    />
  );
}
