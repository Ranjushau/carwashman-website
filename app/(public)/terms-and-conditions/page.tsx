import type { Metadata } from "next";
import { LegalDocument, type LegalSection } from "@/components/legal-layout";

export const metadata: Metadata = {
  title: "Terms & Conditions | CarWashMan",
  description: "Terms of service governing doorstep vehicle wash bookings with CarWashMan.",
};

const sections: LegalSection[] = [
  {
    heading: "1. Acceptance of terms",
    paragraphs: [
      "By accessing the CarWashMan website or booking a doorstep car, bike, or three-wheeler wash, you agree to these Terms & Conditions. Please review them carefully before confirming a visit.",
    ],
  },
  {
    heading: "2. Booking & parking access",
    paragraphs: [
      "Appointments are subject to PIN code coverage and technician availability. Customers are responsible for ensuring safe, legal parking access for the technician at the scheduled time.",
    ],
    bullets: [
      "Provide accurate gate pass, society entry, or parking bay instructions when booking.",
      "Ensure adequate clearance around the vehicle so equipment can be operated safely.",
      "Remove personal valuables, cash, and loose items from seats and compartments prior to interior cleaning.",
    ],
  },
  {
    heading: "3. Pricing & payments",
    paragraphs: [
      "Displayed wash prices vary by vehicle category (bike, three-wheeler, hatchback, sedan, or SUV) and selected package. Any optional add-ons requested on-site are confirmed with you before work begins. Payment may be settled via UPI or cash upon completion of the wash.",
    ],
  },
  {
    heading: "4. Vehicle condition & inspection",
    paragraphs: [
      "Before starting the wash, our technician may note pre-existing scratches, loose trim, cracked glass, or paint damage. CarWashMan uses pH-neutral shampoos and microfiber towels designed to be gentle on factory finishes, but cannot be held liable for pre-existing wear, aftermarket wraps, or loose accessories.",
    ],
  },
  {
    heading: "5. Rescheduling & weather delays",
    paragraphs: [
      "In the event of heavy rain, severe weather, or restricted society access, CarWashMan reserves the right to reschedule your visit to the next mutually convenient slot at no extra charge.",
    ],
  },
  {
    heading: "6. User reviews & conduct",
    paragraphs: [
      "Reviews submitted on CarWashMan must reflect genuine experiences and must not contain abusive, defamatory, or misleading content. We reserve the right to hide or remove reviews that violate these standards.",
    ],
  },
];

export default function TermsConditionsPage() {
  return (
    <LegalDocument
      title="Terms & Conditions."
      description="Service guidelines, booking rules, and customer responsibilities for CarWashMan visits."
      updated="December 2026"
      sections={sections}
    />
  );
}
