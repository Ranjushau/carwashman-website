import type { Metadata } from "next";
import { LegalDocument, type LegalSection } from "@/components/legal-layout";

export const metadata: Metadata = {
  title: "Privacy Policy | CarWashMan",
  description: "How CarWashMan collects, uses, and protects your personal and booking information.",
};

const sections: LegalSection[] = [
  {
    heading: "1. Information we collect",
    paragraphs: [
      "When you book a doorstep wash, submit a customer review, or contact CarWashMan, we collect only the details needed to deliver and support your service.",
    ],
    bullets: [
      "Contact details: your name, mobile number, email address, and parking location or PIN code.",
      "Booking details: vehicle type, selected wash package, appointment slot, and gate or parking instructions.",
      "Feedback & inquiries: reviews, ratings, and messages you voluntarily share through our forms.",
    ],
  },
  {
    heading: "2. How we use your information",
    paragraphs: [
      "CarWashMan uses your information strictly to schedule wash visits, dispatch technicians to your parking spot, provide visit status updates, respond to inquiries, and display customer reviews you choose to publish.",
    ],
    bullets: [
      "Confirming appointments, assigning technicians, and sending arrival updates.",
      "Responding to customer support requests and service feedback.",
      "Improving service coverage, equipment readiness, and wash quality.",
    ],
  },
  {
    heading: "3. Data storage and security",
    paragraphs: [
      "We apply reasonable administrative and technical safeguards to protect your contact and booking details from unauthorized access, loss, or misuse. In this local preview build, bookings, reviews, and messages are stored directly in your browser's local storage.",
    ],
  },
  {
    heading: "4. Information sharing",
    paragraphs: [
      "CarWashMan does not sell or rent your personal information to third-party marketers. Relevant visit details (such as parking bay and contact number) are shared only with the assigned technician needed to complete your scheduled wash, or when required by applicable law.",
    ],
  },
  {
    heading: "5. Your rights and choices",
    paragraphs: [
      "You may request access to, correction of, or deletion of your personal contact details or published reviews at any time by reaching out to CarWashMan support.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalDocument
      title="Privacy Policy."
      description="How CarWashMan handles your booking details, contact information, and customer reviews."
      updated="December 2026"
      sections={sections}
    />
  );
}
