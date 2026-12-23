import type { Metadata } from "next";
import { LegalDocument, type LegalSection } from "@/components/legal-layout";

export const metadata: Metadata = {
  title: "Cookie Policy | CarWashMan",
  description: "How CarWashMan uses cookies and browser storage for theme preferences and bookings.",
};

const sections: LegalSection[] = [
  {
    heading: "1. What are cookies & browser storage?",
    paragraphs: [
      "Cookies and local browser storage are small pieces of data saved on your device when you visit a website. They help remember your settings and keep interactive features working smoothly.",
    ],
  },
  {
    heading: "2. How CarWashMan uses storage",
    paragraphs: [
      "CarWashMan keeps storage usage minimal and focused on essential site functionality rather than intrusive advertising trackers.",
    ],
    bullets: [
      "Theme preference: remembers whether you selected dark or light mode.",
      "Booking & review state: stores your booking references, submitted reviews, and demo admin changes locally in your browser so updates show immediately.",
      "Session continuity: keeps your selected vehicle type and form inputs smooth while navigating between pages.",
    ],
  },
  {
    heading: "3. Managing or clearing your data",
    paragraphs: [
      "You can clear cookies and local storage at any time through your browser settings. Please note that clearing local storage will reset saved demo bookings, custom reviews, and theme preferences back to their default state.",
    ],
  },
];

export default function CookiePolicyPage() {
  return (
    <LegalDocument
      title="Cookie Policy."
      description="How CarWashMan uses minimal browser storage to remember your theme and booking preferences."
      updated="December 2026"
      sections={sections}
    />
  );
}
